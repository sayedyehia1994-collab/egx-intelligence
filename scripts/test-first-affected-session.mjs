import assert from "node:assert/strict";
import { resolveFirstAffectedSession } from "./resolve-first-affected-session.mjs";

const sessions = ["2026-12-20", "2026-12-21", "2026-12-23", "2026-12-24"];
assert.equal(resolveFirstAffectedSession("2026-12-20", "before_open", sessions).date, "2026-12-20");
assert.equal(resolveFirstAffectedSession("2026-12-20", "during_session", sessions).date, "2026-12-20");
assert.equal(resolveFirstAffectedSession("2026-12-20", "after_close", sessions).date, "2026-12-21");
const unknown = resolveFirstAffectedSession("2026-12-20", "unknown", sessions);
assert.equal(unknown.date, "2026-12-21");
assert.equal(unknown.timingConfidence, "low");
assert.equal(unknown.rule, "next_exchange_session");
assert.equal(resolveFirstAffectedSession("2026-12-22", "before_open", sessions).date, "2026-12-23");
assert.equal(resolveFirstAffectedSession("2026-11-01", "before_open", sessions).status, "unavailable", "calendar coverage must include the announcement date or later sessions cannot be established");
assert.equal(resolveFirstAffectedSession("2026-12-25", "after_close", sessions).status, "unavailable");
assert.equal(resolveFirstAffectedSession("2026-02-31", "before_open", sessions).status, "unavailable");
assert.equal(resolveFirstAffectedSession("2026-12-20", "unknown", ["2026-12-21", "2026-12-20"]).status, "unavailable");
console.log("First affected session resolver PASS: explicit exchange calendar, announcement timing, holidays, and conservative unknown-timing handling.");
