import { readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIssuerEventFalsification } from "./issuer-event-study.mjs";

async function main() {
  const args = process.argv.slice(2);
  const value = name => {
    const position = args.indexOf(name);
    return position >= 0 ? args[position + 1] : null;
  };
  const inputDir = resolve(value("--input-dir") || "legacy-data");
  const registerPath = resolve(value("--events") || "data/reference/corporate-actions-register.json");
  const exclusionsPath = resolve(value("--exclusions") || "data/reference/research-exclusion-events.json");
  const additionalEventsPath = value("--additional-events") ? resolve(value("--additional-events")) : null;
  const benchmarkPath = resolve(value("--benchmark") || join(inputDir, "index_series.json"));
  const outPath = resolve(value("--out") || "/tmp/issuer-event-falsification.json");
  const [index, register, exclusions, benchmark, additionalEvents] = await Promise.all([
    readFile(join(inputDir, "chart-data-index.json"), "utf8").then(JSON.parse),
    readFile(registerPath, "utf8").then(JSON.parse),
    readFile(exclusionsPath, "utf8").then(JSON.parse),
    readFile(benchmarkPath, "utf8").then(JSON.parse),
    additionalEventsPath ? readFile(additionalEventsPath, "utf8").then(JSON.parse) : Promise.resolve({ events: [] })
  ]);
  const combinedRegister = {
    ...register,
    events: [...(register.events || []), ...(additionalEvents.events || [])]
  };
  const documents = {};
  for (const event of combinedRegister.events) {
    const ticker = event?.ticker || event?.instrument?.ticker;
    if (!ticker || documents[ticker]) continue;
    try {
      documents[ticker] = JSON.parse(await readFile(join(inputDir, "chart-data", ticker + ".json"), "utf8"));
    } catch {}
  }
  const report = buildIssuerEventFalsification(index, benchmark, documents, combinedRegister, exclusions);
  await writeFile(outPath, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify({
    status: report.status,
    audit: report.audit,
    output: outPath
  }, null, 2) + "\n");
}

const isDirectExecution = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectExecution) main().catch(error => {
  process.stderr.write(String(error.stack || error) + "\n");
  process.exitCode = 1;
});
