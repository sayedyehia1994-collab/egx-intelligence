import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const SOURCES = [
  {
    id: "cbe_tbill_auctions",
    url: "https://www.cbe.org.eg/en/auctions/egp-t-bills",
    category: "sovereign_primary_auctions",
  },
  {
    id: "cbe_tbill_secondary_market",
    url: "https://www.cbe.org.eg/en/EconomicResearch/Statistics/Pages/EGPTBills.aspx",
    category: "sovereign_secondary_market_aggregates",
  },
];
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 25_000;

function decodeEntities(value) {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

export function normalizeCellText(html) {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(?:p|div|li)>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  ).trim();
}

export function parseHtmlTables(html) {
  const tables = [];
  for (const tableMatch of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
    const rows = [];
    for (const rowMatch of tableMatch[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...rowMatch[1].matchAll(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)]
        .map((cell) => normalizeCellText(cell[1]));
      if (cells.length && cells.some(Boolean)) rows.push(cells);
    }
    if (rows.length) tables.push(rows);
  }
  return tables;
}

export function extractLastUpdated(html) {
  const text = normalizeCellText(html);
  const match = text.match(/(?:this page was last updated|last updated)\s*(?:on)?\s*([\w,./ -]{6,40})/i);
  return match?.[1]?.trim() ?? null;
}

function cairoDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

async function fetchSource(source) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(source.url, {
      method: "GET",
      redirect: "error",
      signal: controller.signal,
      headers: { "user-agent": "EGX-Intelligence-Research/1.0 (source-attributed personal research)" },
    });
    if (!response.ok) throw new Error(`${source.id}: HTTP ${response.status}`);
    const contentType = response.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      throw new Error(`${source.id}: unexpected content-type ${contentType || "missing"}`);
    }
    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_BYTES) throw new Error(`${source.id}: response exceeds 5 MiB`);
    if (!response.body) throw new Error(`${source.id}: empty response body`);
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel("response exceeds 5 MiB");
        throw new Error(`${source.id}: response exceeds 5 MiB`);
      }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
    const html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const tables = parseHtmlTables(html);
    if (!tables.length) throw new Error(`${source.id}: no HTML data tables found; refusing empty admission`);
    return {
      sourceId: source.id,
      category: source.category,
      url: source.url,
      httpStatus: response.status,
      contentType,
      retrievedAt: new Date().toISOString(),
      sourceLastUpdated: extractLastUpdated(html),
      sourcePayloadSha256: createHash("sha256").update(bytes).digest("hex"),
      tableCount: tables.length,
      tables,
      admission: "source_attributed_public_information_research_snapshot",
      limitations: [
        "Tables are preserved as source-ordered text cells; no unsupported financial interpretation is inferred.",
        "Source publication/update date is distinct from retrieval timestamp.",
        "This snapshot is not a complete sovereign-debt security master or individual-ISIN trade tape.",
      ],
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const approvalsPath = join(process.cwd(), "data", "reference", "source-automation-approvals.json");
  const approvalsDocument = JSON.parse(await readFile(approvalsPath, "utf8"));
  const approval = approvalsDocument.approvals?.find((item) =>
    item.sourceId === "cbe_official_sovereign_debt" &&
    item.status === "approved" &&
    item.automatedRetrievalEvidenceUrl &&
    item.storageEvidenceUrl &&
    item.displayRightsEvidenceUrl &&
    item.privateStorageTarget
  );
  if (!approval || process.env.CBE_CAPTURE_ENABLED !== "true") {
    process.stdout.write(`${JSON.stringify({
      status: "blocked_pending_written_automation_storage_and_display_permission",
      sourceId: "cbe_official_sovereign_debt",
      networkRequestsMade: 0,
      reason: "No evidence-backed source approval and private storage target are configured.",
    }, null, 2)}\\n`);
    return;
  }
  const capturedAt = new Date().toISOString();
  const results = [];
  const failures = [];
  for (const source of SOURCES) {
    try {
      results.push(await fetchSource(source));
    } catch (error) {
      failures.push({ sourceId: source.id, url: source.url, error: String(error) });
    }
  }
  const report = {
    schemaVersion: "1.0.0",
    dataset: "egx-intelligence-daily-sovereign-debt-source-snapshot",
    capturedAt,
    exchangeTimezone: "Africa/Cairo",
    sessionDate: cairoDate(),
    sourcePolicy: {
      owner: "Central Bank of Egypt",
      attributionRequired: true,
      transformationDisclosureRequired: true,
      termsReference: "https://www.cbe.org.eg/en/disclaimer",
      permittedUse: "Personal research extracts and accurate attributed reproduction; transformed information must be identified as transformed.",
    },
    results,
    failures,
    deferredSources: [
      { sourceId: "egx_official", status: "blocked_pending_automation_storage_and_display_rights_review" },
      { sourceId: "fra_official", status: "blocked_pending_automation_storage_and_display_rights_review" },
      { sourceId: "mcdr_official", status: "blocked_pending_automation_storage_and_display_rights_review" },
      { sourceId: "issuer_ir", status: "blocked_pending_per_issuer_hostname_and_terms_review" },
      { sourceId: "datacedar_free", status: "bounded_internal_research_only_no_platform_display_or_bulk_replication" },
      { sourceId: "egx_mcp_unofficial", status: "bounded_discovery_only_no_bulk_copy_or_redistribution" },
      { sourceId: "egx0_eod", status: "blocked_by_published_automation_and_republication_terms" },
    ],
    status: failures.length === SOURCES.length ? "failed" : failures.length ? "partial" : "source_capture_success_research_only",
    safety: {
      noTradingSignals: true,
      noOrderExecution: true,
      noAutomaticPriceAdjustment: true,
      noShortSellingOrLeverage: true,
      productionMarketFeed: false,
    },
  };
  const outputDir = join(process.cwd(), "data", "market-intelligence", "sovereign-debt");
  await mkdir(join(outputDir, "snapshots"), { recursive: true });
  const contentHash = createHash("sha256")
    .update(results.map((item) => item.sourcePayloadSha256).sort().join(":"))
    .digest("hex");
  const snapshotName = `${report.sessionDate}-${contentHash.slice(0, 16)}.json`;
  const snapshotPath = join(outputDir, "snapshots", snapshotName);
  await writeFile(snapshotPath, `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(join(outputDir, "latest.json"), `${JSON.stringify({
    schemaVersion: report.schemaVersion,
    dataset: report.dataset,
    capturedAt,
    sessionDate: report.sessionDate,
    snapshot: `snapshots/${snapshotName}`,
    status: report.status,
    sourceCount: SOURCES.length,
    successfulSources: results.length,
    failedSources: failures.length,
    deferredSources: report.deferredSources,
  }, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ status: report.status, snapshot: snapshotName, successfulSources: results.length, failures }, null, 2)}\n`);
  if (!results.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error}\n`);
    process.exitCode = 1;
  });
}
