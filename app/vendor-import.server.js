import prisma from "./db.server.js";
import { clearCategoryFacetsCache } from "./data/diamonds.js";
import {
  DEFAULT_STONE_TYPES,
  detectCsvColumnMapping,
  normalizeStoneRowWithConfig,
  resolveStoneKeyFromVendor,
  resolveStoneType,
} from "./lib/stone-types.js";
import { getStoneTypes } from "./stone-types.server.js";

const BATCH_SIZE = 1000;
const MAX_WARNINGS = 50;

function detectCsvDelimiter(firstLine) {
  const sample = String(firstLine || "");
  if (!sample) return ",";
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;
  for (let i = 0; i < sample.length; i++) {
    const ch = sample[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ",") commas++;
      else if (ch === ";") semicolons++;
      else if (ch === "\t") tabs++;
    }
  }
  if (tabs > commas && tabs >= semicolons) return "\t";
  if (semicolons > commas && semicolons > 0) return ";";
  return ",";
}

/**
 * RFC-4180 compliant CSV/TSV/semicolon parser with BOM removal and quoted field handling.
 */
export function parseCsv(text) {
  const input = String(text || "").replace(/^\uFEFF/, "");
  if (!input.trim()) return [];
  const firstNewline = input.search(/\r?\n|\r/);
  const firstLine = firstNewline === -1 ? input : input.slice(0, firstNewline);
  const delimiter = detectCsvDelimiter(firstLine);

  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (inQuotes) {
      if (c === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === delimiter) {
      row.push(cell);
      cell = "";
    } else if (c === "\r" || c === "\n") {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }

  row.push(cell);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, "").trim());
  return rows.slice(1).map((cols) => {
    const obj = {};
    for (let i = 0; i < headers.length; i++) {
      const key = headers[i];
      if (!key) continue;
      obj[key] = (cols[i] ?? "").trim();
    }
    return obj;
  });
}

/**
 * Extract header array directly so empty-data CSVs still return detected column diagnostics.
 */
export function parseCsvHeaders(text) {
  const input = String(text || "").replace(/^\uFEFF/, "");
  if (!input.trim()) return [];
  const firstNewline = input.search(/\r?\n|\r/);
  const firstLine = firstNewline === -1 ? input : input.slice(0, firstNewline);
  const delimiter = detectCsvDelimiter(firstLine);
  const headers = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const c = firstLine[i];
    if (inQuotes) {
      if (c === '"' && firstLine[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cell += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === delimiter) {
      headers.push(cell.trim());
      cell = "";
    } else {
      cell += c;
    }
  }
  headers.push(cell.trim());
  return headers.filter(Boolean);
}

async function fetchWithRetry(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response;
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

/**
 * Streams a remote CSV/TSV response row-by-row with RFC-4180 quote handling
 * so multi-hundred-MB supplier feeds never exhaust Node heap memory.
 */
async function streamCsvRowsFromUrl(url, onHeader, onRow) {
  const response = await fetchWithRetry(url);
  if (!response.body || typeof response.body.getReader !== "function") {
    const text = await response.text();
    const headers = parseCsvHeaders(text);
    await onHeader(headers);
    const rows = parseCsv(text);
    for (let i = 0; i < rows.length; i++) {
      await onRow(rows[i], i + 2);
    }
    return rows.length;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let headers = null;
  let delimiter = ",";
  let row = [];
  let cell = "";
  let inQuotes = false;
  let pendingCR = false;
  let isFirstChar = true;
  let dataRowCount = 0;

  async function finalizeRow() {
    row.push(cell);
    cell = "";
    const hasContent = row.some((v) => v.trim() !== "");
    const completed = row;
    row = [];
    if (!hasContent) return;

    if (!headers) {
      headers = completed.map((h) => h.replace(/^\uFEFF/, "").trim());
      await onHeader(headers.filter(Boolean));
      return;
    }
    dataRowCount++;
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      const key = headers[j];
      if (!key) continue;
      obj[key] = (completed[j] ?? "").trim();
    }
    await onRow(obj, dataRowCount + 1);
  }

  let sampleForDelim = "";
  let delimDetected = false;
  let quoteSkipNext = false;

  let reading = true;
  while (reading) {
    const { value, done } = await reader.read();
    const chunk = done ? "" : decoder.decode(value, { stream: true });
    const text = chunk + (done ? decoder.decode() : "");

    if (!delimDetected && text) {
      sampleForDelim += text;
      const nl = sampleForDelim.search(/\r?\n|\r/);
      if (nl !== -1 || done) {
        const firstLine = nl === -1 ? sampleForDelim : sampleForDelim.slice(0, nl);
        delimiter = detectCsvDelimiter(firstLine);
        delimDetected = true;
        sampleForDelim = "";
      }
    }

    for (let i = 0; i < text.length; i++) {
      let c = text[i];
      if (isFirstChar) {
        isFirstChar = false;
        if (c === "\uFEFF") continue;
      }
      if (pendingCR) {
        pendingCR = false;
        if (c === "\n") continue;
      }
      if (quoteSkipNext) {
        quoteSkipNext = false;
        if (c === '"') {
          cell += '"';
          continue;
        }
        inQuotes = false;
      }
      if (inQuotes) {
        if (c === '"') {
          if (i + 1 < text.length) {
            if (text[i + 1] === '"') {
              cell += '"';
              i++;
            } else {
              inQuotes = false;
            }
          } else {
            quoteSkipNext = true;
          }
        } else {
          cell += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === delimiter) {
        row.push(cell);
        cell = "";
      } else if (c === "\r") {
        pendingCR = true;
        await finalizeRow();
      } else if (c === "\n") {
        await finalizeRow();
      } else {
        cell += c;
      }
    }

    if (done) {
      if (quoteSkipNext) {
        inQuotes = false;
        quoteSkipNext = false;
      }
      if (cell.length > 0 || row.length > 0) {
        await finalizeRow();
      }
      reading = false;
    }
  }

  return dataRowCount;
}

async function flushNormalizedBatch({
  vendorId,
  batch,
  mode,
  jobId,
  warnings,
  stats,
  syncedStockIds,
}) {
  if (!batch.length) return;
  const batchStockIds = batch.map((e) => e.partialData.stockId);
  const existingRows = await prisma.diamond.findMany({
    where: { vendorId, stockId: { in: batchStockIds } },
    select: { id: true, stockId: true },
  });
  const existingMap = new Map(existingRows.map((r) => [r.stockId, r.id]));

  const rawUpdates = [];
  const creates = [];

  for (const entry of batch) {
    const sid = entry.partialData.stockId;
    syncedStockIds.add(sid);
    const existingId = existingMap.get(sid);

    if (existingId) {
      const updateData =
        mode === "merge_update"
          ? { ...entry.partialData, status: 1.0 }
          : { ...(entry.fullData || entry.partialData), status: 1.0 };
      delete updateData.vendorId;
      delete updateData.id;
      rawUpdates.push({
        q: { _id: { $oid: existingId } },
        u: { $set: updateData, $currentDate: { updatedAt: true } },
      });
      stats.updatedCount++;
    } else if (entry.okForInsert && entry.fullData) {
      creates.push(entry.fullData);
    } else {
      stats.skippedCount++;
      if (warnings.length < MAX_WARNINGS && entry.insertError) {
        warnings.push(`${entry.insertError} (new row skipped in merge mode)`);
      }
    }
  }

  if (rawUpdates.length > 0) {
    await prisma.$runCommandRaw({
      update: "Diamond",
      updates: rawUpdates,
      ordered: false,
    });
  }
  if (creates.length > 0) {
    await prisma.diamond.createMany({ data: creates });
    stats.insertedCount += creates.length;
  }

  const processed = stats.insertedCount + stats.updatedCount;
  await prisma.diamondImport.update({
    where: { id: jobId },
    data: {
      imported: processed,
      insertedCount: stats.insertedCount,
      updatedCount: stats.updatedCount,
      skippedCount: stats.skippedCount,
    },
  });
}

function mergeColumnMaps(vendorMap, overrideMap) {
  const merged = {};
  if (vendorMap && typeof vendorMap === "object" && !Array.isArray(vendorMap)) {
    Object.assign(merged, vendorMap);
  }
  if (overrideMap && typeof overrideMap === "object" && !Array.isArray(overrideMap)) {
    Object.assign(merged, overrideMap);
  }
  return Object.keys(merged).length > 0 ? merged : null;
}

/**
 * Normalize rows using StoneTypeConfig + Vendor column map, supporting both full_sync and partial merge_update.
 */
export function analyzeAndNormalizeCsv({
  csvText,
  vendor,
  stoneConfig = DEFAULT_STONE_TYPES[0],
  stoneTypes = DEFAULT_STONE_TYPES,
  columnMapOverride = null,
  mode = "full_sync",
  maxPreviewRows = 15,
}) {
  const headers = parseCsvHeaders(csvText);
  const rows = parseCsv(csvText);
  const combinedMap = mergeColumnMaps(vendor?.columnMap, columnMapOverride);
  const mapping = detectCsvColumnMapping(headers, stoneConfig, combinedMap);
  const mappedCanonicalFields = new Set(Object.values(mapping.headerToCanonical));

  const warnings = [];
  const normalizedByStockId = new Map();
  let skippedCount = 0;

  // Determine which canonical fields were actually supplied in CSV headers (crucial for merge_update)
  const suppliedFields = new Set(mappedCanonicalFields);
  if (suppliedFields.has("length") || suppliedFields.has("width") || suppliedFields.has("height") || suppliedFields.has("measurement")) {
    suppliedFields.add("length");
    suppliedFields.add("width");
    suppliedFields.add("height");
    suppliedFields.add("measurement");
    suppliedFields.add("lwRatio");
  }
  if (suppliedFields.has("color")) {
    suppliedFields.add("intensity");
    suppliedFields.add("colorShade");
  }
  if (suppliedFields.has("price") || suppliedFields.has("pricePerCarat")) {
    suppliedFields.add("price");
    suppliedFields.add("pricePerCarat");
  }

  for (let i = 0; i < rows.length; i++) {
    const rawRow = rows[i];
    const result = normalizeStoneRowWithConfig(rawRow, {
      stoneConfig,
      stoneTypes,
      headerToCanonical: mapping.headerToCanonical,
      vendorId: vendor?.id,
      sample: Boolean(vendor?.sample),
    });

    if (mode === "merge_update" && result.data.stockId) {
      // Partial updates only require stockId + at least 1 mapped updatable field when matching existing docs
      const partialData = { stockId: result.data.stockId, stoneKey: result.data.stoneKey };
      for (const field of suppliedFields) {
        if (field !== "stockId" && field in result.data) {
          partialData[field] = result.data[field];
        }
      }
      if (Array.isArray(stoneConfig.clearOnImport)) {
        for (const f of stoneConfig.clearOnImport) {
          partialData[f] = null;
        }
      }
      const hadPrev = normalizedByStockId.has(result.data.stockId);
      if (hadPrev && warnings.length < MAX_WARNINGS) {
        warnings.push(`Row ${i + 2}: duplicate stockId "${result.data.stockId}" (kept latest row)`);
      }
      normalizedByStockId.set(result.data.stockId, {
        fullData: result.ok ? result.data : null,
        partialData,
        okForInsert: result.ok,
        insertError: result.ok ? null : result.reason,
      });
      continue;
    }

    if (!result.ok) {
      skippedCount++;
      if (warnings.length < MAX_WARNINGS) {
        warnings.push(`Row ${i + 2}: ${result.reason}`);
      }
      continue;
    }

    if (result.warnings.length > 0 && warnings.length < MAX_WARNINGS) {
      warnings.push(`Row ${i + 2} (${result.data.stockId}): ${result.warnings.join("; ")}`);
    }

    if (normalizedByStockId.has(result.data.stockId) && warnings.length < MAX_WARNINGS) {
      warnings.push(`Row ${i + 2}: duplicate stockId "${result.data.stockId}" (kept latest row)`);
    }
    normalizedByStockId.set(result.data.stockId, {
      fullData: result.data,
      partialData: result.data,
      okForInsert: true,
      insertError: null,
    });
  }

  const missingRequiredHeaders = (stoneConfig.requiredOnImport || []).filter(
    (reqKey) => !mappedCanonicalFields.has(reqKey) && !(reqKey === "price" && mappedCanonicalFields.has("pricePerCarat")),
  );

  const uniqueEntries = Array.from(normalizedByStockId.values());
  const sampleNormalized = uniqueEntries
    .slice(0, maxPreviewRows)
    .map((entry) => entry.fullData || entry.partialData);

  return {
    stoneKey: stoneConfig.stoneKey,
    stoneDisplayName: stoneConfig.displayName,
    headers,
    mappedHeaders: mapping.mappedHeaders,
    unmappedHeaders: mapping.unmappedHeaders,
    headerToCanonical: mapping.headerToCanonical,
    missingRequiredHeaders,
    totalRows: rows.length,
    uniqueStockIds: uniqueEntries.length,
    skippedCount,
    warnings,
    entries: uniqueEntries,
    sampleNormalized,
  };
}

/**
 * Dry-run CSV analysis for Super Admin upload/preview modal (does not write DB).
 */
export async function previewVendorCsvImport({
  vendorId = null,
  stoneKey = null,
  csvText,
  columnMapOverride = null,
  mode = "full_sync",
}) {
  const stoneTypes = await getStoneTypes({ includeInactive: true });
  const vendor = vendorId
    ? await prisma.vendor.findUnique({ where: { id: vendorId } })
    : null;
  const resolvedKey = stoneKey
    ? resolveStoneType(stoneKey, stoneTypes).stoneKey
    : vendor
      ? resolveStoneKeyFromVendor(vendor, stoneTypes)
      : stoneTypes[0].stoneKey;
  const stoneConfig = resolveStoneType(resolvedKey, stoneTypes);

  const analysis = analyzeAndNormalizeCsv({
    csvText,
    vendor,
    stoneConfig,
    stoneTypes,
    columnMapOverride,
    mode,
    maxPreviewRows: 12,
  });

  const validForSync =
    mode === "merge_update"
      ? analysis.entries.length
      : analysis.entries.filter((e) => e.okForInsert).length;

  return {
    ok: true,
    mode,
    stoneKey: analysis.stoneKey,
    stoneDisplayName: analysis.stoneDisplayName,
    headers: analysis.headers,
    mappedHeaders: analysis.mappedHeaders,
    unmappedHeaders: analysis.unmappedHeaders,
    missingRequiredHeaders: analysis.missingRequiredHeaders,
    totalRows: analysis.totalRows,
    validRows: validForSync,
    skippedRows: analysis.skippedCount,
    warnings: analysis.warnings,
    sampleNormalized: analysis.sampleNormalized,
  };
}

/**
 * Run synchronous/awaited CSV import (from uploaded CSV text or vendor feedUrl) with
 * batched (vendorId, stockId) in-place upserts preserving MongoDB _id references.
 */
export async function executeVendorImport({
  vendorId,
  mode = "full_sync",
  source = "url",
  csvText = null,
  fileName = null,
  columnMapOverride = null,
  saveColumnMap = false,
  existingImportJobId = null,
  skipFinalize = false,
}) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) throw new Error(`Vendor ${vendorId} not found`);

  const stoneTypes = await getStoneTypes({ includeInactive: true });
  const stoneKey = resolveStoneKeyFromVendor(vendor, stoneTypes);
  const stoneConfig = resolveStoneType(stoneKey, stoneTypes);
  const effectiveColumnMap = mergeColumnMaps(vendor.columnMap, columnMapOverride);

  if (saveColumnMap && columnMapOverride) {
    await prisma.vendor.update({
      where: { id: vendor.id },
      data: { columnMap: effectiveColumnMap || {}, stoneKey },
    });
  } else if (vendor.stoneKey !== stoneKey) {
    await prisma.vendor.update({
      where: { id: vendor.id },
      data: { stoneKey },
    });
  }

  let job = existingImportJobId
    ? await prisma.diamondImport.update({
        where: { id: existingImportJobId },
        data: { status: "RUNNING", mode, stoneKey, source, fileName },
      })
    : await prisma.diamondImport.create({
        data: {
          vendorId,
          status: "RUNNING",
          mode,
          stoneKey,
          source,
          fileName,
        },
      });

  await prisma.vendor.update({
    where: { id: vendorId },
    data: { currentImportJobId: job.id },
  });

  try {
    let warnings = [];
    const stats = { insertedCount: 0, updatedCount: 0, skippedCount: 0 };
    let archivedCount = 0;
    let totalRows = 0;
    let mappedHeaders = {};
    let unmappedHeaders = [];
    const syncedStockIds = new Set();

    if (csvText == null) {
      if (!vendor.feedUrl) throw new Error("Vendor feed URL is empty.");
      let mapping = null;
      let suppliedFields = new Set();
      let pendingBatch = new Map();

      totalRows = await streamCsvRowsFromUrl(
        vendor.feedUrl,
        async (headers) => {
          mapping = detectCsvColumnMapping(headers, stoneConfig, effectiveColumnMap);
          mappedHeaders = mapping.mappedHeaders;
          unmappedHeaders = mapping.unmappedHeaders;
          suppliedFields = new Set(Object.values(mapping.headerToCanonical));
          if (
            suppliedFields.has("length") ||
            suppliedFields.has("width") ||
            suppliedFields.has("height") ||
            suppliedFields.has("measurement")
          ) {
            suppliedFields.add("length");
            suppliedFields.add("width");
            suppliedFields.add("height");
            suppliedFields.add("measurement");
            suppliedFields.add("lwRatio");
          }
          if (suppliedFields.has("color")) {
            suppliedFields.add("intensity");
            suppliedFields.add("colorShade");
          }
          if (suppliedFields.has("price") || suppliedFields.has("pricePerCarat")) {
            suppliedFields.add("price");
            suppliedFields.add("pricePerCarat");
          }
        },
        async (rawRow, rowNumber) => {
          const result = normalizeStoneRowWithConfig(rawRow, {
            stoneConfig,
            stoneTypes,
            headerToCanonical: mapping.headerToCanonical,
            vendorId: vendor.id,
            sample: Boolean(vendor.sample),
          });

          if (mode === "merge_update" && result.data.stockId) {
            const partialData = { stockId: result.data.stockId, stoneKey: result.data.stoneKey };
            for (const field of suppliedFields) {
              if (field !== "stockId" && field in result.data) {
                partialData[field] = result.data[field];
              }
            }
            if (Array.isArray(stoneConfig.clearOnImport)) {
              for (const f of stoneConfig.clearOnImport) partialData[f] = null;
            }
            pendingBatch.set(result.data.stockId, {
              fullData: result.ok ? result.data : null,
              partialData,
              okForInsert: result.ok,
              insertError: result.ok ? null : result.reason,
            });
          } else if (!result.ok) {
            stats.skippedCount++;
            if (warnings.length < MAX_WARNINGS) {
              warnings.push(`Row ${rowNumber}: ${result.reason}`);
            }
            return;
          } else {
            if (result.warnings.length > 0 && warnings.length < MAX_WARNINGS) {
              warnings.push(`Row ${rowNumber} (${result.data.stockId}): ${result.warnings.join("; ")}`);
            }
            pendingBatch.set(result.data.stockId, {
              fullData: result.data,
              partialData: result.data,
              okForInsert: true,
              insertError: null,
            });
          }

          if (pendingBatch.size >= BATCH_SIZE) {
            const batch = Array.from(pendingBatch.values());
            pendingBatch = new Map();
            await flushNormalizedBatch({
              vendorId,
              batch,
              mode,
              jobId: job.id,
              warnings,
              stats,
              syncedStockIds,
            });
          }
        },
      );

      if (pendingBatch.size > 0) {
        const batch = Array.from(pendingBatch.values());
        pendingBatch = new Map();
        await flushNormalizedBatch({
          vendorId,
          batch,
          mode,
          jobId: job.id,
          warnings,
          stats,
          syncedStockIds,
        });
      }

      if (totalRows > 0 && stats.insertedCount + stats.updatedCount === 0) {
        throw new Error(
          warnings[0] || "No valid diamond rows matched the required fields in this CSV.",
        );
      }
    } else {
      const analysis = analyzeAndNormalizeCsv({
        csvText,
        vendor: { ...vendor, columnMap: effectiveColumnMap },
        stoneConfig,
        stoneTypes,
        mode,
      });

      if (analysis.totalRows > 0 && analysis.entries.length === 0) {
        throw new Error(
          analysis.warnings[0] || "No valid diamond rows matched the required fields in this CSV.",
        );
      }

      totalRows = analysis.totalRows;
      mappedHeaders = analysis.mappedHeaders;
      unmappedHeaders = analysis.unmappedHeaders;
      warnings = [...analysis.warnings];
      stats.skippedCount = analysis.skippedCount;

      for (let i = 0; i < analysis.entries.length; i += BATCH_SIZE) {
        const batch = analysis.entries.slice(i, i + BATCH_SIZE);
        await flushNormalizedBatch({
          vendorId,
          batch,
          mode,
          jobId: job.id,
          warnings,
          stats,
          syncedStockIds,
        });
      }
    }

    const { insertedCount, updatedCount, skippedCount } = stats;

    // In full_sync mode, softly archive active stones omitted from the new snapshot (preserve _ids)
    if (mode === "full_sync" && syncedStockIds.size > 0) {
      const currentActive = await prisma.diamond.findMany({
        where: { vendorId, status: 1 },
        select: { id: true, stockId: true },
      });
      const staleIds = currentActive
        .filter((row) => !syncedStockIds.has(row.stockId))
        .map((row) => row.id);

      for (let i = 0; i < staleIds.length; i += 500) {
        const chunk = staleIds.slice(i, i + 500);
        const res = await prisma.diamond.updateMany({
          where: { id: { in: chunk } },
          data: { status: 2.0 },
        });
        archivedCount += res.count || 0;
      }
    }

    if (skipFinalize) {
      const importedTotal = insertedCount + updatedCount;
      return {
        ok: true,
        jobId: job.id,
        vendorId,
        stoneKey,
        totalRows,
        imported: importedTotal,
        insertedCount,
        updatedCount,
        skippedCount,
        archivedCount: 0,
        warnings: warnings.slice(0, MAX_WARNINGS),
      };
    }

    const activeDiamondCount = await prisma.diamond.count({
      where: { vendorId, status: 1 },
    });
    const importedTotal = insertedCount + updatedCount;
    const now = new Date();

    await prisma.$transaction([
      prisma.vendor.update({
        where: { id: vendorId },
        data: {
          stoneKey,
          diamondCount: activeDiamondCount,
          lastImportAt: now,
          currentImportJobId: null,
        },
      }),
      prisma.diamondImport.update({
        where: { id: job.id },
        data: {
          status: "SUCCESS",
          totalRows,
          imported: importedTotal,
          insertedCount,
          updatedCount,
          skippedCount,
          archivedCount,
          columnMapUsed: mappedHeaders,
          warnings: warnings.slice(0, MAX_WARNINGS),
          completedAt: now,
        },
      }),
    ]);

    clearCategoryFacetsCache();

    return {
      ok: true,
      jobId: job.id,
      stoneKey,
      mode,
      totalRows,
      imported: importedTotal,
      insertedCount,
      updatedCount,
      skippedCount,
      archivedCount,
      diamondCount: activeDiamondCount,
      mappedHeaders,
      unmappedHeaders,
      warnings: warnings.slice(0, MAX_WARNINGS),
    };
  } catch (error) {
    await prisma.$transaction([
      prisma.diamondImport.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          error: error instanceof Error ? error.message : String(error),
          completedAt: new Date(),
        },
      }),
      prisma.vendor.update({
        where: { id: vendorId },
        data: { currentImportJobId: null },
      }),
    ]);
    throw error;
  }
}

/**
 * Legacy background feed-URL trigger for Super Admin vendor list actions.
 */
export async function importVendorCsv(vendorId, { mode = "full_sync" } = {}) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) throw new Error(`Vendor ${vendorId} not found`);

  const stoneTypes = await getStoneTypes({ includeInactive: true });
  const stoneKey = resolveStoneKeyFromVendor(vendor, stoneTypes);

  const job = await prisma.diamondImport.create({
    data: { vendorId, status: "PENDING", mode, stoneKey, source: "url" },
  });
  await prisma.vendor.update({
    where: { id: vendorId },
    data: { currentImportJobId: job.id },
  });

  executeVendorImport({
    vendorId,
    mode,
    source: "url",
    existingImportJobId: job.id,
  }).catch((error) => {
    console.error(`[vendor-import] Background import failed for ${vendorId}:`, error?.message);
  });

  return job.id;
}
