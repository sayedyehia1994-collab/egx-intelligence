import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const audit = JSON.parse(await readFile("data/reference/egx-microstructure-source-audit.json", "utf8"));
assert.equal(audit.status, "partial_public_top_of_book_and_aggregate_market_statistics_full_depth_and_history_unavailable");
assert.equal(audit.sources.length, 4);
assert.equal(audit.findings.top_of_book.status, "public_delayed_snapshot_documented");
assert.deepEqual(audit.findings.top_of_book.fields, [
  "best_bid_price", "best_bid_quantity", "best_ask_price", "best_ask_quantity",
  "last_trade_price", "last_trade_quantity", "volume", "turnover", "VWAP"
]);
assert.equal(audit.findings.top_of_book.historical_depth_verified, false);
assert.equal(audit.findings.top_of_book.redistribution_rights_verified, false);
assert.equal(audit.findings.aggregate_market.status, "public_exchange_market_totals");
assert.equal(audit.findings.aggregate_market.order_level_data, false);
assert.equal(audit.findings.full_order_book.status, "not_available_free_publicly_verified");
assert.equal(audit.findings.full_order_book.delayed_feed_excludes_order_book, true);
assert.equal(audit.findings.full_order_book.public_free_level2_access_verified, false);
assert.equal(audit.findings.institutional_level2.status, "commercial_vendor_catalog_only");
assert.equal(audit.findings.institutional_level2.free_access_verified, false);
assert.ok(audit.engine_controls.some(x => x.includes("best bid/ask as full order-book depth")));
assert.ok(audit.engine_controls.some(x => x.includes("historical spread")));
assert.ok(audit.engine_controls.some(x => x.includes("No production signal")));
console.log("EGX microstructure source audit tests passed");
