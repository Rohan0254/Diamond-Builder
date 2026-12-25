import assert from "node:assert/strict";
import test from "node:test";
import { getSetupStatus } from "./setup-status.js";

const on = { checked: true, enabled: true, themeName: "Dawn" };
const off = { checked: true, enabled: false, themeName: "Dawn" };

test("only a finished setup is live", () => {
  assert.equal(getSetupStatus({ embedStatus: on, hasCollection: true, builderEnabled: true }).live, true);
  for (const input of [
    { embedStatus: off, hasCollection: true, builderEnabled: true },
    { embedStatus: on, hasCollection: false, builderEnabled: true },
    { embedStatus: on, hasCollection: true, builderEnabled: false },
    { embedStatus: { checked: false }, hasCollection: true, builderEnabled: true },
  ]) {
    const status = getSetupStatus(input);
    assert.ok(!status.live && status.heading && status.message);
  }
});

test("a failed check is not reported as a disabled app embed", () => {
  assert.equal(getSetupStatus({ embedStatus: { checked: false }, hasCollection: true }).label, "Status unknown");
});

test("an embed that is off names the theme", () => {
  assert.match(getSetupStatus({ embedStatus: off, hasCollection: true }).message, /"Dawn"/);
});
