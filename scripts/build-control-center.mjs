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
  sessionCoverage = null,
  priceDiscontinuity = null,
  financialMetrics = null,
  earningsQualityReview = null,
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

  const coverageCountsValid = sessionCoverage?.status === "PROVISIONAL_NOT_ADMITTED"
    && Number.isSafeInteger(sessionCoverage.universeCount) && sessionCoverage.universeCount > 0
    && Number.isSafeInteger(sessionCoverage.eligibleInstrumentCount) && sessionCoverage.eligibleInstrumentCount >= 0
    && Number.isSafeInteger(sessionCoverage.excludedInstrumentCount) && sessionCoverage.excludedInstrumentCount >= 0
    && Number.isSafeInteger(sessionCoverage.validBarCount) && sessionCoverage.validBarCount >= 0
    && Number.isSafeInteger(sessionCoverage.evidencedNoTradeOrHaltCount) && sessionCoverage.evidencedNoTradeOrHaltCount >= 0
    && Number.isSafeInteger(sessionCoverage.providerMissingCount) && sessionCoverage.providerMissingCount >= 0
    && sessionCoverage.eligibleInstrumentCount + sessionCoverage.excludedInstrumentCount === sessionCoverage.universeCount
    && sessionCoverage.validBarCount + sessionCoverage.evidencedNoTradeOrHaltCount + sessionCoverage.providerMissingCount === sessionCoverage.eligibleInstrumentCount
    && finite(sessionCoverage.barCoverageOfActiveUniverse) && sessionCoverage.barCoverageOfActiveUniverse >= 0 && sessionCoverage.barCoverageOfActiveUniverse <= 1
    && finite(sessionCoverage.sessionClassificationCoverageOfActiveUniverse) && sessionCoverage.sessionClassificationCoverageOfActiveUniverse >= 0 && sessionCoverage.sessionClassificationCoverageOfActiveUniverse <= 1;
  const sessionCoverageStatus = !sessionCoverage || !coverageCountsValid ? "unknown" : "review_required";
  gates.push(gate(
    "session_coverage",
    sessionCoverageStatus,
    !sessionCoverage ? "Per-session full-universe price coverage report is unavailable."
      : !coverageCountsValid ? "Session coverage report is malformed or is not an explicitly provisional reconciler output."
      : "Coverage is diagnostic only and remains PROVISIONAL_NOT_ADMITTED; synthetic or externally asserted evidence cannot authorize price-history use.",
    {
      status: sessionCoverage?.status ?? null,
      sessionDate: sessionCoverage?.sessionDate ?? null,
      universeCount: Number.isSafeInteger(sessionCoverage?.universeCount) ? sessionCoverage.universeCount : null,
      eligibleInstrumentCount: Number.isSafeInteger(sessionCoverage?.eligibleInstrumentCount) ? sessionCoverage.eligibleInstrumentCount : null,
      validBarCount: Number.isSafeInteger(sessionCoverage?.validBarCount) ? sessionCoverage.validBarCount : null,
      evidencedNoTradeOrHaltCount: Number.isSafeInteger(sessionCoverage?.evidencedNoTradeOrHaltCount) ? sessionCoverage.evidencedNoTradeOrHaltCount : null,
      providerMissingCount: Number.isSafeInteger(sessionCoverage?.providerMissingCount) ? sessionCoverage.providerMissingCount : null,
      barCoverageOfActiveUniverse: finite(sessionCoverage?.barCoverageOfActiveUniverse) ? sessionCoverage.barCoverageOfActiveUniverse : null,
      sessionClassificationCoverageOfActiveUniverse: finite(sessionCoverage?.sessionClassificationCoverageOfActiveUniverse) ? sessionCoverage.sessionClassificationCoverageOfActiveUniverse : null
    }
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

  gates.push(gate(
    "earnings_quality_review",
    !earningsQualityReview ? "unknown"
      : earningsQualityReview.status === "research_only" && Array.isArray(earningsQualityReview.issuers) ? "research_only" : "blocked",
    !earningsQualityReview ? "Descriptive earnings-quality review artifact is unavailable."
      : "Descriptive issuer observations are available for the indexed sample only; no score, ranking, fraud finding or full-EGX coverage is implied.",
    { status: earningsQualityReview?.status ?? null, issuerCount: finite(earningsQualityReview?.issuerCount) ? earningsQualityReview.issuerCount : null, asOf: earningsQualityReview?.asOf ?? null, scoring: earningsQualityReview?.scoring ?? null, ranking: earningsQualityReview?.ranking ?? null }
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
  gates.push(gate("source_freshness", "unknown", "No source-level retrieval/effective-date freshness report is supplied to this run."));
  gates.push(gate("source_rights", "unknown", "No machine-readable source-rights decision is supplied to this run; public accessibility alone is not permission."));
  gates.push(gate("liquidity_tradability", "unknown", "No validated liquidity/tradability report is supplied; position capacity and market impact are not inferred."));
  gates.push(gate("market_microstructure", "unknown", "No permitted intraday/order-book/auction evidence is supplied to this run."));
  gates.push(gate("model_health", "unknown", "No approved model registry, calibration or drift-health report is supplied."));
  gates.push(gate("valuation_inputs", "unknown", "No independently validated valuation-input and sensitivity report is supplied."));
  gates.push(gate("macro_ownership_governance", "unknown", "No effective-dated macro, ownership and governance evidence report is supplied."));
  gates.push(gate("decision_ledger", "unknown", "No immutable point-in-time research decision ledger is supplied."));
  gates.push(gate("personal_workspace", "not_started", "Personal watchlists, notes and user-defined alert persistence are not implemented by this CI health report."));

  const gateById = Object.fromEntries(gates.map(item => [item.id, item]));
  const dependencyGraph = {
    price_history: ["market_data_quality", "session_coverage", "price_integrity", "source_freshness", "source_rights"],
    total_return: ["price_integrity", "corporate_action_basis", "source_rights"],
    technical_research: ["price_history", "corporate_action_basis"],
    earnings_quality: ["earnings_quality_review", "source_rights"],
    valuation: ["financial_metrics", "price_integrity", "valuation_inputs", "source_freshness"],
    event_studies: ["price_integrity", "corporate_action_basis", "source_freshness"],
    forecasting: ["technical_research", "model_health", "forecast_release", "source_freshness"],
    portfolio_risk: ["price_history", "liquidity_tradability", "corporate_action_basis"],
    news_publication: ["news_ingestion", "source_rights"],
    macro_ownership: ["macro_ownership_governance", "source_rights"],
    research_decisions: ["decision_ledger", "source_freshness"],
    personal_research_workspace: ["personal_workspace"],
    control_center: ["research_bundle", "market_data_quality", "session_coverage", "corporate_action_basis", "price_integrity", "source_freshness", "source_rights"]
  };
  const capabilityCache = new Map();
  function resolveCapability(id, stack = []) {
    if (capabilityCache.has(id)) return capabilityCache.get(id);
    if (stack.includes(id)) throw new Error(`Control Center dependency cycle: ${[...stack, id].join(" -> ")}`);
    const dependencies = dependencyGraph[id] ?? [];
    const upstream = dependencies.map(dependency => gateById[dependency] ?? resolveCapability(dependency, [...stack, id]));
    const statuses = upstream.map(item => item.status);
    const status = statuses.includes("blocked") ? "blocked"
      : statuses.includes("unavailable") ? "unavailable"
      : statuses.includes("unknown") ? "unknown"
      : statuses.includes("not_started") ? "not_started"
      : statuses.includes("review_required") ? "review_required"
      : statuses.includes("research_only") ? "research_only" : "pass";
    const capability = {
      id, status, dependencies,
      blockedBy: upstream.filter(item => ["blocked", "unavailable", "unknown", "not_started", "review_required"].includes(item.status)).map(item => ({ id: item.id, status: item.status }))
    };
    capabilityCache.set(id, capability);
    return capability;
  }
  const capabilities = Object.keys(dependencyGraph).map(id => resolveCapability(id));

  const critical = gates.filter(item => ["blocked", "review_required", "unknown", "unavailable", "not_started"].includes(item.status));
  const counts = Object.fromEntries(["pass", "research_only", "review_required", "blocked", "unavailable", "unknown", "not_started"].map(status => [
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
    dependencyGraph,
    capabilities,
    blockers: critical.map(item => ({ id: item.id, status: item.status, reason: item.reason })),
    inputEvidence: {
      researchBundle: summarizeInput(bundle, "central research bundle"),
      corporateActions: summarizeInput(ca, "corporate-action audit"),
      marketDataQuality: summarizeInput(quality, "market-data quality audit"),
      sessionCoverage: summarizeInput(sessionCoverage, "per-session instrument coverage report"),
      priceDiscontinuity: summarizeInput(discontinuity, "price-discontinuity ledger"),
      financialMetrics: summarizeInput(metrics, "financial metrics index"),
      earningsQualityReview: summarizeInput(earningsQualityReview, "earnings-quality review"),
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
    sessionCoverage: await readJson(args["session-coverage"]),
    priceDiscontinuity: await readJson(args["price-discontinuity"]),
    financialMetrics: await readJson(args["financial-metrics"]),
    earningsQualityReview: await readJson(args["earnings-quality"]),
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
