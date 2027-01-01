const DEFAULT_MAX_CHUNK_BYTES = 1_500_000;

function byteLength(str) {
  return new TextEncoder().encode(str).length;
}

/**
 * Splits CSV text into complete logical rows while respecting RFC 4180
 * double-quoted fields that may contain embedded newlines.
 */
function splitCsvLogicalRows(text) {
  const input = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '"') {
      if (inQuotes && input[i + 1] === '"') {
        current += '""';
        i += 1;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
      continue;
    }
    if (!inQuotes && (ch === "\n" || ch === "\r")) {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      if (current.trim().length > 0) rows.push(current);
      current = "";
      continue;
    }
    current += ch;
  }

  if (current.trim().length > 0) rows.push(current);
  return rows;
}

/**
 * Splits a CSV string into byte-bounded chunks, prepending the original header
 * row to every chunk so each chunk can be parsed independently on the server.
 */
export function splitCsvIntoChunks(csvText, maxChunkBytes = DEFAULT_MAX_CHUNK_BYTES) {
  const limit = Math.max(1024, Number(maxChunkBytes) || DEFAULT_MAX_CHUNK_BYTES);
  const rows = splitCsvLogicalRows(csvText);
  if (rows.length <= 1) {
    return { header: rows[0] || "", totalRows: 0, chunks: [] };
  }

  const header = rows[0];
  const headerBytes = byteLength(`${header}\n`);
  const chunks = [];
  let bucket = [];
  let bucketBytes = headerBytes;

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const rowBytes = byteLength(`${row}\n`);

    if (bucket.length > 0 && bucketBytes + rowBytes > limit) {
      chunks.push({
        csvText: `${header}\n${bucket.join("\n")}`,
        rowCount: bucket.length,
      });
      bucket = [];
      bucketBytes = headerBytes;
    }

    bucket.push(row);
    bucketBytes += rowBytes;
  }

  if (bucket.length > 0) {
    chunks.push({
      csvText: `${header}\n${bucket.join("\n")}`,
      rowCount: bucket.length,
    });
  }

  return {
    header,
    totalRows: rows.length - 1,
    chunks,
  };
}
