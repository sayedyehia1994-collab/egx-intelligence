import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const REQUIRED_ARTIFACTS = [
  ["technicalEngineAudit", "technical-engine-audit", "/tmp/egx-technical-engine-audit.json"],
  ["technicalFactors", "technical-factor-lab", "/tmp/egx-technical-factor-lab.json"],
  ["technicalParity", "technical-parity-audit", "/tmp/egx-technical-parity-audit.json"],
  ["overlappingMarketData", "overlapping-market-data-audit", "/tmp/overlap-data-audit.json"],
  ["corporateActions", "corporate-actions-audit", "/tmp/egx-corporate-actions-audit.json"],
  ["corporateActionPriceWindows", "corporate-action-price-windows", "/tmp/corporate-action-price-windows.json"],
  ["priceDiscontinuity", "price-discontinuity-audit", "/tmp/price-discontinuity-audit.json"],
  ["issuerEventStudy", "issuer-event-study", "/tmp/issuer-event-study.json"],
  ["factorDiscovery", "factor-discovery", "/tmp/egx-factor-discovery.json"],
  ["multiFactorRobustness", "multifactor-robustness", "/tmp/egx-multifactor-robustness.json"],
  ["factorInteraction", "factor-interaction", "/tmp/egx-factor-interactions.json"],
  ["experimentTrialRegistry", "experiment-trial-registry", "/tmp/egx-experiment-trial-registry-audit.json"],
  ["trialReturnMatrixAudit", "trial-return-matrix-audit", "/tmp/egx-trial-return-matrix-audit.json"],
  ["trialFamilyCpcv", "trial-family-cpcv", "/tmp/egx-trial-family-cpcv.json"],
  ["portfolioSimulation", "portfolio-simulation", "/tmp/egx-portfolio-simulation.json"],
  ["strategyCandidates", "strategy-candidates", "/tmp/strategy-candidate-lab.json"],
  ["strategyExcursions", "strategy-excursions", "/tmp/strategy-excursion-diagnostics.json"],
  ["tickerBehavior", "per-ticker-behavior", "/tmp/egx-per-ticker-behavior.json"],
  ["marketDataQuality", "market-data-quality", "/tmp/market-data-quality.json"]
];

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const pick = (obj, keys) => Object.fromEntries(keys.filter(key => obj?.[key] !== undefined).map(key => [key, obj[key]]));
const finite = value => typeof value === "number" && Number.isFinite(value);

function summarizeArtifact(id, label, path, report) {
  const summary = {
    id, label, sourcePath: path,
    status: report.status ?? "status_not_reported",
    dataset: pick(report.dataset, ["asof", "source", "tickers", "loadedTickers", "usableTickers", "observations", "totalValidBars", "validBars", "rawBars", "usableBars"]),
    audit: pick(report.audit, ["expectedTickers", "loadedTickers", "missingFiles", "invalidBars", "invalidIndices", "shortHistory", "usableTickers", "totalValidBars"]),
    keySections: Object.keys(report).filter(key => [
      "baseline", "ranking", "validationRanking", "rankingByHorizon", "scenarios",
      "strategies", "crossTickerSummary", "dataQualityAudit", "exclusions",
      "limitations", "decision", "economicRobustnessAudit", "integrity", "trialCounts", "biasAssessment", "matrix", "estimableForPbo", "warnings", "validationResearchRanking"
    ].includes(key))
  };
  if (Array.isArray(report.rankingByHorizon)) {
    summary.inference = report.rankingByHorizon.map(item => ({
      horizon: item.horizon ?? item.horizonBars ?? null,
      primaryFdrPassCount: item.primaryFdrPassCount ?? item.primaryFdrPasses ?? null
    }));
  }
  if (report.decision !== undefined) summary.decision = report.decision;
  if (report.asof !== undefined) summary.asof = report.asof;
  if (report.asOf !== undefined) summary.asOf = report.asOf;
  if (report.schema_version !== undefined) summary.schemaVersion = report.schema_version;
  if (report.global !== undefined) summary.global = report.global;
  if (report.policy !== undefined) summary.policy = report.policy;
  if (report.periodPolicy !== undefined) summary.periodPolicy = report.periodPolicy;
  if (report.metricTickerCoverage !== undefined) summary.metricTickerCoverage = report.metricTickerCoverage;
  if (report.metricStats !== undefined) summary.metricStats = report.metricStats;
  if (report.coverage !== undefined) summary.coverage = report.coverage;
  if (report.comparisonPolicy !== undefined) summary.comparisonPolicy = report.comparisonPolicy;
  if (report.fieldParity !== undefined) summary.fieldParity = report.fieldParity;
  if (report.openFieldDiagnostics !== undefined) summary.openFieldDiagnostics = report.openFieldDiagnostics;
  if (report.parityPass !== undefined) summary.parityPass = report.parityPass;
  if (report.longHistoryCohort !== undefined) {
    summary.longHistoryCohort = {
      policy: report.longHistoryCohort.policy,
      counts: report.longHistoryCohort.counts,
      metricStats: report.longHistoryCohort.metricStats
    };
  }
  if (report.totals !== undefined) summary.totals = report.totals;
  if (report.thresholds !== undefined) summary.thresholds = report.thresholds;
  if (report.source !== undefined) summary.source = report.source;
  if (report.audit !== undefined) summary.audit = report.audit;
  if (report.crossHorizonStability !== undefined) summary.crossHorizonStability = report.crossHorizonStability;
  if (report.rankingByHorizon !== undefined) {
    summary.rankingByHorizon = Object.fromEntries(Object.entries(report.rankingByHorizon).map(([horizon, rows]) => [
      horizon, Array.isArray(rows) ? rows.map(row => pick(row, [
        "trainingRank", "feature", "trainingSpreadPct", "validationSpreadPct",
        "holdoutSpreadPct", "holdoutNonOverlappingSpreadPct", "holdoutEventQuarantinedSpreadPct",
        "twoWayPValue", "twoWayBHqValue", "twoWayCiLowerPct", "twoWayCiUpperPct",
        "eventQuarantinedTwoWayPValue", "eventQuarantinedTwoWayBHqValue"
      ])) : rows
    ]));
  }
  if (report.model !== undefined) summary.model = report.model;
  if (report.portfolioRules !== undefined) summary.portfolioRules = report.portfolioRules;
  if (report.signalAudit !== undefined) summary.signalAudit = report.signalAudit;
  if (report.benchmarkStatus !== undefined) summary.benchmarkStatus = report.benchmarkStatus;
  if (report.limitations !== undefined) summary.limitations = report.limitations;
  if (report.dataQualityAudit !== undefined) {
    summary.dataQualityAudit = {
      thresholds: report.dataQualityAudit.thresholds,
      flaggedCounts: report.dataQualityAudit.flaggedCounts,
      lookbackFreshness: report.dataQualityAudit.lookbackFreshness,
      diagnosticBreakdown: report.dataQualityAudit.diagnosticBreakdown
    };
  }
  if (report.listingStatusAudit !== undefined) summary.listingStatusAudit = pick(report.listingStatusAudit, ["events", "excludedBars", "excludedSignals", "status"]);
  if (report.flaggedEventWindowSensitivity !== undefined) summary.flaggedEventWindowSensitivity = pick(report.flaggedEventWindowSensitivity, ["events", "excludedSignals", "status"]);
  if (report.crossTickerSummary !== undefined) summary.crossTickerSummary = report.crossTickerSummary;
  if (report.eventsByType !== undefined) summary.eventsByType = report.eventsByType;
  if (id === "corporateActions") {
    Object.assign(summary, pick(report, [
      "totalEvents", "unmappedEvents", "adjustmentReadyEvents", "automaticAdjustmentEnabled"
    ]));
  }
  if (report.errors !== undefined) summary.errors = report.errors;
  if (report.aggregates !== undefined) summary.aggregates = report.aggregates;
  if (Array.isArray(report.events) && id === "corporateActions") {
    summary.events = report.events.map(event => pick(event, [
      "id", "name", "ticker", "isin", "reportedDate", "type", "adjustmentStatus",
      "mappingStatus", "primaryEvidenceQuality", "primarySourceVerified"
    ]));
  }
  if (Array.isArray(report.events) && id === "corporateActionPriceWindows") {
    summary.events = report.events.map(event => ({
      ...pick(event, ["eventId", "ticker", "company", "eventType", "reportedDate", "mappingStatus", "seriesAvailable", "barCount"]),
      anchors: (event.anchors ?? []).map(anchor => pick(anchor, [
        "anchor", "anchorDate", "priorClose", "firstCloseOnOrAfter", "observedCloseRatio",
        "eligibleAdjustmentAnchor", "mechanicalComparison", "observationStatus"
      ]))
    }));
  }
  if (Array.isArray(report.events) && id === "priceDiscontinuity") {
    summary.largestDiscontinuities = [...report.events]
      .sort((a, b) => (b.absoluteCloseMovePct ?? 0) - (a.absoluteCloseMovePct ?? 0))
      .slice(0, 12)
      .map(event => pick(event, [
        "id", "ticker", "previousDate", "date", "previousClose", "close",
        "absoluteCloseMovePct", "intradayRangePct", "missingSessions", "flags",
        "corporateActionStatus", "disposition"
      ]));
  }
  if (Array.isArray(report.diagnostics) && id === "technicalParity") {
    summary.diagnosticCounts = report.diagnostics.reduce((counts, item) => {
      counts[item.status] = (counts[item.status] ?? 0) + 1;
      return counts;
    }, {});
  }
  if (report.audit !== undefined && id === "issuerEventStudy") summary.audit = report.audit;
  if (report.dataQualityAudit !== undefined) summary.dataQualityAudit = report.dataQualityAudit;
  if (report.economicRobustnessAudit !== undefined) summary.economicRobustnessAudit = report.economicRobustnessAudit;
  if (report.integrity !== undefined) summary.integrity = report.integrity;
  if (report.trialCounts !== undefined) summary.trialCounts = report.trialCounts;
  if (report.biasAssessment !== undefined) summary.biasAssessment = report.biasAssessment;
  if (report.trialFamily !== undefined) summary.trialFamily = report.trialFamily;
  if (report.configuration !== undefined) summary.configuration = report.configuration;
  if (Array.isArray(report.splits)) summary.splitCount = report.splits.length;
  if (report.matrix !== undefined) summary.matrix = report.matrix;
  if (report.estimableForPbo !== undefined) summary.estimableForPbo = report.estimableForPbo;
  if (report.warnings !== undefined) summary.warnings = report.warnings;
  if (report.baseline !== undefined) summary.baseline = report.baseline;
  if (report.validationRanking !== undefined) summary.validationRanking = report.validationRanking;
  if (id === "factorInteraction") {
    summary.periodPolicy = report.periodPolicy;
    summary.protocol = pick(report.protocol, ["developmentYears", "validationYear", "previouslyViewedDiagnosticYears", "horizonTickerBars", "minimumValidationCellSample", "selection"]);
    summary.partitionIntegrity = report.partitionIntegrity;
    summary.baseline = report.baseline;
    summary.validationResearchRanking = report.validationResearchRanking ?? [];
    summary.freshnessSensitivity = (report.freshnessSensitivity ?? []).map(item => ({
      gate: item.gate,
      sampleCounts: item.sampleCounts,
      validationPairs: (item.pairs ?? []).map(pair => pick(pair, ["factors", "validationEligible", "validationSpreadForResearchOnly"]))
    }));
  }
  if (report.ranking !== undefined) summary.ranking = report.ranking;
  if (report.strategies !== undefined) summary.strategies = report.strategies;
  if (report.scenarios !== undefined) {
    summary.scenarios = report.scenarios.map(scenario => ({
      costBpsPerSide: scenario.costBpsPerSide ?? null,
      signalCounts: Object.fromEntries(Object.entries(scenario).filter(([key, value]) => key !== "costBpsPerSide" && key !== "freshnessSensitivity" && isObject(value)).map(([key, value]) => [key, value.eligibleSignals ?? null])),
      freshnessSensitivity: (scenario.freshnessSensitivity ?? []).map(item => ({
        gate: item.gate,
        eligibleSignals: item.eligibleSignals,
        retentionPct: item.retentionPct,
        validation2023: pick(item.validation2023, [
          "startingCapital", "endingEquity", "totalReturnPct", "cagrPct", "maxDrawdownPct",
          "tradeCount", "openPositionsAtEnd", "winRatePct", "averageNetTradeReturnPct",
          "medianNetTradeReturnPct", "profitFactor", "totalEntryAndExitCosts", "timeInMarketPct"
        ]),
        previouslyViewedDiagnostic2024to2026: pick(item.previouslyViewedDiagnostic2024to2026, [
          "startingCapital", "endingEquity", "totalReturnPct", "cagrPct", "maxDrawdownPct",
          "tradeCount", "openPositionsAtEnd", "winRatePct", "averageNetTradeReturnPct",
          "medianNetTradeReturnPct", "profitFactor", "totalEntryAndExitCosts", "timeInMarketPct"
        ]),
        robustnessVariants: (item.robustnessVariants ?? []).map(variant => ({
          id: variant.id, eligibleSignals: variant.eligibleSignals, retentionOfFreshPct: variant.retentionOfFreshPct,
          validation2023: pick(variant.validation2023, ["totalReturnPct", "maxDrawdownPct", "tradeCount", "winRatePct", "averageNetTradeReturnPct", "medianNetTradeReturnPct", "profitFactor", "totalEntryAndExitCosts", "timeInMarketPct"]),
          previouslyViewedDiagnostic2024to2026: pick(variant.previouslyViewedDiagnostic2024to2026, ["totalReturnPct", "maxDrawdownPct", "tradeCount", "winRatePct", "averageNetTradeReturnPct", "medianNetTradeReturnPct", "profitFactor", "totalEntryAndExitCosts", "timeInMarketPct"])
        }))
      }))
    }));
  }
  return summary;
}

export function buildResearchBundle(reports, { generatedAt = new Date().toISOString() } = {}) {
  const artifacts = REQUIRED_ARTIFACTS.map(([id, label, path]) => {
    const report = reports[id];
    return report ? summarizeArtifact(id, label, path, report) : { id, label, sourcePath: path, status: "missing" };
  });
  const missing = artifacts.filter(item => item.status === "missing").map(item => item.id);
  const observedStatuses = artifacts.filter(item => item.status !== "missing").map(item => item.status);
  const qualityWarnings = [];
  if (missing.length) qualityWarnings.push("One or more required research reports are missing; this bundle is incomplete.");
  qualityWarnings.push("2024-2026 is previously viewed diagnostic data, not an untouched holdout.");
  qualityWarnings.push("Legacy close-price basis and corporate-action adjustments are not fully verified.");
  qualityWarnings.push("Current surviving-ticker universe has survivorship bias; point-in-time membership is unavailable.");
  qualityWarnings.push("Price-only returns do not establish executable net performance or total returns.");
  qualityWarnings.push("No strategy or factor is promoted to a production signal by this orchestrator.");
  const corporateActions = reports.corporateActions;
  const marketDataAsOf = reports.marketDataQuality?.asof ?? reports.priceDiscontinuity?.asof ?? reports.technicalParity?.source?.chartArchiveAsOf;
  if (/^\d{4}-\d{2}-\d{2}$/.test(corporateActions?.asOf ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(marketDataAsOf ?? "") && corporateActions.asOf < marketDataAsOf) {
    qualityWarnings.push(`Corporate-action register is stale relative to the market-data archive: register ${corporateActions.asOf}, archive ${marketDataAsOf}; new actions may be missing and must be reconciled before any adjustment or trade decision.`);
  }
  if (corporateActions && corporateActions.adjustmentReadyEvents === 0) {
    qualityWarnings.push("The corporate-action register has zero adjustment-ready events; automatic price adjustment remains disabled.");
  }
  const parity = reports.technicalParity;
  if (parity && (parity.totals?.priceMatched ?? 0) === 0) {
    qualityWarnings.push("Technical scanner parity has no same-session comparable histories; formula parity is not certified by this run.");
  }
  const discontinuities = reports.priceDiscontinuity;
  if (discontinuities && (discontinuities.totals?.flaggedTransitions ?? 0) > 0) {
    qualityWarnings.push("Historical price discontinuities remain flagged for primary-source reconciliation; flags do not prove bad prints or corporate actions.");
  }
  const portfolioRobustness = reports.portfolioSimulation?.economicRobustnessAudit;
  if (portfolioRobustness?.status === "incomplete_evidence") {
    qualityWarnings.push("Portfolio economic robustness audit is incomplete; missing required evidence blocks any robustness conclusion.");
  } else if (portfolioRobustness?.status === "fragile_to_cost_or_data_screening") {
    qualityWarnings.push("Portfolio economic robustness audit is fragile to transaction costs or data screening; the portfolio simulation remains exploratory and is not production eligible.");
  }
  const experimentRegistry = reports.experimentTrialRegistry;
  if (!experimentRegistry?.integrity?.valid) {
    qualityWarnings.push("Experiment trial registry integrity is invalid; no trial-selection-bias assessment is permitted.");
  } else if (experimentRegistry.biasAssessment?.status !== "estimable") {
    qualityWarnings.push("Prospective experiment trial registry does not yet support PBO/DSR estimation; trial-selection bias remains unquantified.");
  }
  const matrixAudit = reports.trialReturnMatrixAudit;
  if (!matrixAudit || matrixAudit.status !== "complete_common_sample_matrix_ready_for_split_research") {
    qualityWarnings.push("Prospective trial-return matrix is not ready for split research; PBO/DSR remain unavailable and no holdout access is authorized.");
  }
  const trialFamilyCpcv = reports.trialFamilyCpcv;
  if (!trialFamilyCpcv || trialFamilyCpcv.status !== "trial_family_purged_combinatorial_split_plan_research_only") {
    qualityWarnings.push("Prospective trial-family CPCV splits are unavailable; no split-wise performance matrix or PBO/DSR estimate exists.");
  }
  const factorInteraction = reports.factorInteraction;
  if (factorInteraction && factorInteraction.periodPolicy?.untouchedHoldoutAvailable === false) {
    qualityWarnings.push("Factor-interaction results are exploratory gross-return diagnostics; 2024-2026 is previously viewed and never selects factor pairs.");
    if ((factorInteraction.validationResearchRanking ?? []).length > 0) qualityWarnings.push("Factor-interaction validation ranking is not multiple-testing corrected and must not be promoted as a trading signal.");
  }
  const issuerEvents = reports.issuerEventStudy;
  if (issuerEvents && (issuerEvents.audit?.quarantinedEvents ?? 0) > 0) {
    qualityWarnings.push("Issuer-event aggregates exclude confounded windows and remain descriptive; quarantined event counts are surfaced separately.");
  }
  return {
    schemaVersion: 1,
    generatedAt,
    status: missing.length ? "incomplete_required_artifacts_missing" : "complete_research_bundle_not_strategy_approval",
    coverage: { requiredArtifacts: REQUIRED_ARTIFACTS.length, loadedArtifacts: artifacts.length - missing.length, missingArtifacts: missing },
    decision: {
      productionEligible: false,
      buySignalsAuthorized: false,
      shortSellingAuthorized: false,
      leverageAuthorized: false,
      automationAuthorized: false,
      classification: "research_only",
      reason: "The bundle consolidates diagnostics; it does not replace each lab's statistical, data-quality, cost, and independent out-of-sample gates."
    },
    periodPolicy: {
      development: "2019-2022",
      validation: "2023",
      previouslyViewedDiagnostic: "2024-2026",
      untouchedHoldoutAvailable: false
    },
    artifacts,
    observedStatuses,
    qualityWarnings
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (key, fallback) => { const index = args.indexOf(key); return index >= 0 ? args[index + 1] : fallback; };
  const output = resolve(value("--out", "/tmp/egx-central-research-bundle.json"));
  const reports = {};
  for (const [id, , defaultPath] of REQUIRED_ARTIFACTS) {
    const path = resolve(value(`--${id}`, defaultPath));
    try { reports[id] = JSON.parse(await readFile(path, "utf8")); }
    catch (error) {
      if (error.code !== "ENOENT") throw new Error(`Unable to parse ${id} at ${path}: ${error.message}`);
    }
  }
  const bundle = buildResearchBundle(reports);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(bundle, null, 2) + "\n");
  console.log(JSON.stringify({ output, status: bundle.status, coverage: bundle.coverage, decision: bundle.decision, artifacts: bundle.artifacts.map(({id,status}) => ({id,status})) }, null, 2));
  if (bundle.coverage.missingArtifacts.length) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
