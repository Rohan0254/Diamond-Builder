import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";

global.prismaGlobal = {};
const { analyzeAndNormalizeCsv } = await import("./vendor-import.server.js");

test("CSV columns the app doesn't know are ignored, not sent to the database", () => {
  const { entries, unmappedHeaders } = analyzeAndNormalizeCsv({
    csvText:
      "stockId,shape,carats,col,clar,lab,price,markupPrice,my note\n" +
      "S1,OVAL,1.01,H,VS1,GIA,3339.92,9352,hello\n",
    vendor: { id: "a".repeat(24) },
  });
  assert.deepEqual(unmappedHeaders, ["markupPrice", "my note"]);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].fullData.price, 3339.92);

  const columns = Prisma.dmmf.datamodel.models
    .find((model) => model.name === "Diamond")
    .fields.map((field) => field.name);
  const unknown = Object.keys(entries[0].fullData).filter((key) => !columns.includes(key));
  assert.deepEqual(unknown, []);
});
