// Explicitly opt in to a small live smoke test. No response content is logged.
// Use the same endpoint parameters as the content scripts and public bot data.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";

let listener;
const chrome = { runtime: {
  id: "smoke-test",
  onMessage: { addListener(fn) { listener = fn; } },
  sendMessage: message => new Promise(resolve => listener(message, {}, resolve)),
} };
const window = {};
runInNewContext(readFileSync("src/background.js", "utf8"),
  { chrome, fetch, URL, AbortController, setTimeout, clearTimeout });
runInNewContext(readFileSync("src/arctic-shift.js", "utf8"), { chrome, window });
const api = window.RU_ArcticShift;
for (const type of ["Posts", "Comments"]) {
  try {
    const [item] = await api["search" + type + "ByAuthor"]("AutoModerator", { limit: 1 });
    assert.ok(item?.id && item.created_utc, "Expected an archived item with a date");
    const [copy] = await api["get" + type + "ByIds"]([item.id], {fields:"id"});
    assert.equal(copy?.id, item.id);
    console.log(type, "search and ID lookup passed");
  } catch (error) {
    console.error(type, error.message);
    process.exitCode = 1;
  }
}
