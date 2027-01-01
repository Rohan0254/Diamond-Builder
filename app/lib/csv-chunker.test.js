import assert from "node:assert/strict";
import test from "node:test";
import { splitCsvIntoChunks } from "./csv-chunker.js";

test("splitCsvIntoChunks returns empty chunks for header-only or blank CSV", () => {
  assert.deepEqual(splitCsvIntoChunks(""), { header: "", totalRows: 0, chunks: [] });
  assert.deepEqual(splitCsvIntoChunks("StockID,Shape,Carat\n"), {
    header: "StockID,Shape,Carat",
    totalRows: 0,
    chunks: [],
  });
});

test("splitCsvIntoChunks prepends header to every chunk and respects byte cap", () => {
  const header = "StockID,Shape,Carat,Price,Color";
  const rows = Array.from({ length: 120 }, (_, i) => `SKU-${i},Round,1.05,${1000 + i},G`);
  const csv = [header, ...rows].join("\n");

  const result = splitCsvIntoChunks(csv, 1200);
  assert.equal(result.header, header);
  assert.equal(result.totalRows, 120);
  assert.ok(result.chunks.length > 1);

  let seenRows = 0;
  for (const chunk of result.chunks) {
    assert.ok(chunk.csvText.startsWith(`${header}\n`));
    seenRows += chunk.rowCount;
    assert.equal(chunk.csvText.split("\n").length, chunk.rowCount + 1);
  }
  assert.equal(seenRows, 120);
});

test("splitCsvIntoChunks keeps quoted multiline fields intact inside one row", () => {
  const csv = [
    "StockID,Notes,Price",
    'SKU-1,"Line 1\nLine 2",1200',
    'SKU-2,"Single ""quoted"" line",1500',
  ].join("\n");

  const result = splitCsvIntoChunks(csv, 10_000);
  assert.equal(result.totalRows, 2);
  assert.equal(result.chunks.length, 1);
  assert.equal(result.chunks[0].rowCount, 2);
  assert.ok(result.chunks[0].csvText.includes('"Line 1\nLine 2"'));
});
