import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const finite = value => typeof value === "number" && Number.isFinite(value);

function summarizeInput(value, sourcePath) {
  if (!isObject(value)) return { sourcePath, availability: "unknown", reason: "Input missing or not an object." };
  return {
    sourcePath,
    availability: "present",
    reportedStatus: typeof value.status === "string" ? value.status : "status_not_reported",
    asOf: value.asOf ?? value.asof ?? value.as_of ?? null
  };
}

function gate(id, status, reason, evidence = {}) {
  return { id, status, reason, evidence };
}

export function buildControlCenter({
  bundle = null,
  corporateActions = null,
  marketDataQuality = null,
  priceDiscontinuity = null,
  financialMetrics = null,
  newsFeed = null,
  run = {},
  generatedAt = new Date().toISOString()
} = {}) {
  const gates = [];
  const bundleCoverage = bundle?.coverage;
  const bundleComplete = bundle?.status === "complete_research_bundle_not_strategy_approval"
    && bundleCoverage?.requiredArtifacts > 0
    && bundleCoverage?.loadedArtifacts === bundleCoverage?.requiredArtifacts
    && Array.isArray(bundleCoverage?.missingArtifacts)
    && bundleCoverage.missingArtifacts.length === 0;

  gates.push(gate(
    "research_bundle",
    !bundle ? "unknown" : bundleComplete ? "pass" : "blocked",
    !bundle ? "Central research bundle is unavailable." : bundleComplete
      ? "All required research artifacts are present; this is not strategy approval."
      : "Central research bundle is incomplete or has an unexpected status.",
    { status: bundle?.status ?? null, coverage: bundleCoverage ?? null }
  ));

  const ca = corporateActions ?? bundle?.artifacts?.find(item => item.id === "corporateActions");
  const adjustmentReady = ca?.adjustmentReadyEvents;
  const automaticAdjustmentEnabled = ca?.automaticAdjustmentEnabled;
  const caStatus = !ca ? "unknown"
    : finite(adjustmentReady) && adjustmentReady > 0 && automaticAdjustmentEnabled === true ? "pass"
    : "blocked";
  gates.push(gate(
    "corporate_action_basis",
    caStatus,
    !ca ? "Corporate-action audit is unavailable."
      : caStatus === "pass" ? "Verified adjustment-ready events are explicitly reported."
      : "Corporate-action adjustment is not certified; adjusted prices and total-return outputs must remain blocked or incomplete.",
    { adjustmentReadyEvents: finite(adjustmentReady) ? adjustmentReady : null, automaticAdjustmentEnabled: automaticAdjustmentEnabled ?? null, asOf: ca?.asOf ?? ca?.asof ?? null }
  ));

  const quality = marketDataQuality ?? bundle?.artifacts?.find(item => item.id === "marketDataQuality");
  const qualityTotals = quality?.totals ?? {};
  const blockedTickers = finite(qualityTotals.blocked) ? qualityTotals.blocked : null;
  const reviewTickers = finite(qualityTotals.review) ? qualityTotals.review : null;
  const passTickers = finite(qualityTotals.pass) ? qualityTotals.pass : null;
  const qualityStatus = !quality ? "unknown"
    : blockedTickers === null || reviewTickers === null || passTickers === null ? "unknown"
    : blockedTickers > 0 || reviewTickers > 0 ? "review_required" : "pass";
  gates.push(gate(
    "market_data_quality",
    qualityStatus,
    !quality ? "Full-universe market-data quality report is unavailable."
      : qualityStatus === "unknown" ? "Quality report lacks the required pass/review/blocked counts."
      : qualityStatus === "pass" ? "No blocked or review-required instruments were reported."
      : "One or more instruments require review or are blocked; dependent calculations must honor per-instrument gates.",
    { passTickers, reviewTickers, blockedTickers, asOf: quality?.asOf ?? quality?.asof ?? null, reportedStatus: quality?.status ?? null }
  ));

  const discontinuity = priceDiscontinuity ?? bundle?.artifacts?.find(item => item.id === "priceDiscontinuity");
  const flaggedTransitions = discontinuity?.totals?.flaggedTransitions;
  const discontinuityStatus = !discontinuity ? "unknown"
    : !finite(flaggedTransitions) ? "unknown"
    : flaggedTransitions > 0 ? "review_required" : "pass";
  gates.push(gate(
    "price_integrity",
    discontinuityStatus,
    !discontinuity ? "Price-discontinuity ledger is unavailable."
      : discontinuityStatus === "unknown" ? "Discontinuity count is not available."
      : discontinuityStatus === "pass" ? "No flagged price transitions were reported."
      : "Flagged price transitions remain unresolved; affected price histories require reconciliation before dependent use.",
    { flaggedTransitions: finite(flaggedTransitions) ? flaggedTransitions : null, asOf: discontinuity?.asOf ?? discontinuity?.asof ?? null }
  ));

  const metrics = financialMetrics;
  const metricCoverage = metrics?.coverage ?? metrics?.totals ?? null;
  gates.push(gate(
    "financial_metrics",
    !metrics ? "unknown" : "research_only",
    !metrics ? "Financial metrics index is unavailable; no coverage is inferred."
      : "Financial metrics index is present, but each metric still requires period, unit, reconciliation and source checks.",
    { reportedStatus: metrics?.status ?? "status_not_reported", coverage: metricCoverage }
  ));

  const feedStatus = newsFeed?.status;
  const newsGateStatus = !newsFeed ? "unknown"
    : feedStatus === "empty_unconnected" ? "unavailable"
    : Array.isArray(newsFeed.items) && newsFeed.items.length > 0 ? "review_required"
    : "unknown";
  gates.push(gate(
    "news_ingestion",
    newsGateStatus,
    !newsFeed ? "News-feed contract is unavailable."
      : feedStatus === "empty_unconnected" ? "No external news feed is connected. Empty means no verified items ingested, not that no news occurred."
      : newsGateStatus === "review_required" ? "News items exist; claim-level source verification and ticker mapping are still required before publication."
      : "News-feed state is not sufficiently described to determine coverage.",
    { status: feedStatus ?? "status_not_reported", itemCount: Array.isArray(newsFeed?.items) ? newsFeed.items.length : null, updatedAt: newsFeed?.updated_at ?? null }
  ));

  const holdoutAvailable = bundle?.periodPolicy?.untouchedHoldoutAvailable === true;
  const productionEligible = bundle?.decision?.productionEligible === true;
  const forecastStatus = holdoutAvailable && productionEligible ? "review_required" : "blocked";
  gates.push(gate(
    "forecast_release",
    forecastStatus,
    forecastStatus === "blocked"
      ? "Forecast release is blocked: an untouched chronological holdout and explicit production eligibility are not both evidenced."
      : "Forecast release requires the remaining model-specific calibration and robustness approvals.",
    { untouchedHoldoutAvailable: bundle?.periodPolicy?.untouchedHoldoutAvailable ?? null, productionEligible: bundle?.decision?.productionEligible ?? null }
  ));

  gates.push(gate(
    "portfolio_and_execution",
    "blocked",
    "Production trading, short selling, leverage and autonomous broker execution are not authorized by this research platform.",
    { longOnlyResearch: true, shortSellingAuthorized: false, leverageAuthorized: false, automationAuthorized: false }
  ));

  const critical = gates.filter(item => ["blocked", "review_required", "unknown", "unavailable"].includes(item.status));
  const counts = Object.fromEntries(["pass", "research_only", "review_required", "blocked", "unavailable", "unknown"].map(status => [
    status, gates.filter(item => item.status === status).length
  ]));

  return {
    schemaVersion: 1,
    generatedAt,
    run: {
      id: run.id ?? null,
      attempt: run.attempt ?? null,
      commit: run.commit ?? null,
      ref: run.ref ?? null
    },
    status: critical.length === 0 ? "all_observed_gates_pass_research_only" : "attention_required",
    productionEligible: false,
    buySignalsAuthorized: false,
    shortSellingAuthorized: false,
    leverageAuthorized: false,
    autonomousExecutionAuthorized: false,
    sourceFreshness: {
      status: "unknown",
      reason: "A report generation timestamp is not evidence of source/session freshness; source-level retrieval and effective timestamps must be evaluated independently."
    },
    gateCounts: counts,
    gates,
    blockers: critical.map(item => ({ id: item.id, status: item.status, reason: item.reason })),
    inputEvidence: {
      researchBundle: summarizeInput(bundle, "central research bundle"),
      corporateActions: summarizeInput(ca, "corporate-action audit"),
      marketDataQuality: summarizeInput(quality, "market-data quality audit"),
      priceDiscontinuity: summarizeInput(discontinuity, "price-discontinuity ledger"),
      financialMetrics: summarizeInput(metrics, "financial metrics index"),
      newsFeed: summarizeInput(newsFeed, "data/news-feed.json")
    },
    policy: {
      freePublicSourcesOnly: true,
      paidDataOrSubscriptionsAllowed: false,
      rawSourceDataMustRemainImmutable: true,
      syntheticFixturesAreNotMarketEvidence: true,
      researchOnly: true,
      longOnly: true
    }
  };
}

function parseArgs(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (!key.startsWith("--")) continue;
    parsed[key.slice(2)] = args[index + 1];
    index += 1;
  }
  return parsed;
}

async function readJson(path, required = false) {
  if (!path) {
    if (required) throw new Error("Missing required --bundle input.");
    return null;
  }
  try {
    return JSON.parse(await readFile(resolve(path), "utf8"));
  } catch (error) {
    if (required) throw new Error(`Unable to read required JSON input ${path}: ${error.message}`);
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = buildControlCenter({
    bundle: await readJson(args.bundle, true),
    corporateActions: await readJson(args["corporate-actions"]),
    marketDataQuality: await readJson(args["market-data-quality"]),
    priceDiscontinuity: await readJson(args["price-discontinuity"]),
    financialMetrics: await readJson(args["financial-metrics"]),
    newsFeed: await readJson(args["news-feed"]),
    run: { id: args["run-id"], attempt: args.attempt, commit: args.commit, ref: args.ref }
  });
  const output = resolve(args.out ?? "/tmp/egx-control-center.json");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`EGX Control Center: ${report.status}; gates=${report.gates.length}; blockers=${report.blockers.length}; output=${output}\n`);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
