(function(root) {
  "use strict";

  function evaluate(status, now = Date.now()) {
    if (!status || typeof status !== "object") return { fresh: false, reason: "missing_status" };
    if (!Number.isFinite(now)) return { fresh: false, reason: "invalid_clock" };
    const freshness = status.freshness;
    if (!freshness || freshness.ok !== true || status.last_attempt_status !== "success") {
      return { fresh: false, reason: "check_not_successful" };
    }
    const checkedAt = Date.parse(freshness.checked_at);
    if (!Number.isFinite(checkedAt) || checkedAt > now) {
      return { fresh: false, reason: "invalid_check_time" };
    }
    const expiresAt = Date.parse(freshness.red_after);
    if (!Number.isFinite(expiresAt)) return { fresh: false, reason: "missing_expiry" };
    if (now >= expiresAt) return { fresh: false, reason: "expired" };
    return { fresh: true, reason: "within_validity_window", checkedAt, expiresAt };
  }

  root.EGXSnapshotFreshness = Object.freeze({ evaluate });
})(typeof window !== "undefined" ? window : globalThis);
