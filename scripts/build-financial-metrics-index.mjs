#!/usr/bin/env node
import fs from "node:fs";
import { buildFinancialMetrics } from "./build-financial-metrics.mjs";
const round = value => Number.isFinite(value) ? Number(value.toFixed(6)) : null;
export function buildFinancialMetricsIndex(documentSets) {
 const records={};
 for(const documents of documentSets){
  const auditGroups=new Map();
  for(const [index,doc] of documents.entries()){
   const status=doc.publication?.audit_status;
   if(!["audited","reviewed"].includes(status))throw new Error("unaudited_statement_not_admitted:"+doc.instrument?.canonical_id+":"+status);
   const key=[doc.instrument?.canonical_id,doc.period?.start,doc.period?.end,doc.period?.kind,doc.reporting_basis,doc.currency,doc.unit_scale].join("|");
   if(!auditGroups.has(key))auditGroups.set(key,new Set());
   auditGroups.get(key).add(status);
  }
  for(const [key,statuses] of auditGroups)if(statuses.size!==1)throw new Error("inconsistent_statement_audit_status:"+key+":"+[...statuses].sort().join(","));
  const result=buildFinancialMetrics(documents);
  if(!result.valid)throw new Error("financial_metrics_build_failed:"+result.errors.join(","));
  for(const group of result.groups){
   const sourceDoc=documents.find(doc=>doc.instrument?.canonical_id===group.canonical_id);
   if(!sourceDoc)throw new Error("source_document_missing:"+group.canonical_id);
   if(!["audited","reviewed"].includes(sourceDoc.publication?.audit_status))throw new Error("unaudited_statement_not_admitted:"+group.canonical_id);
   const ticker=sourceDoc.instrument.source_ticker.replace(/\.CA$/i,"");
   if(records[ticker])throw new Error("duplicate_financial_metrics_ticker:"+ticker);
   records[ticker]={ticker,canonical_id:group.canonical_id,issuer:group.issuer,period:group.period,reporting_basis:group.reporting_basis,currency:group.currency,unit_scale:group.unit_scale,audit_status:sourceDoc.publication.audit_status,source_urls:[...new Set(documents.map(doc=>doc.source.url))],quality_flags:[...group.quality_flags].sort(),comparability_warning:group.comparability_warning,metrics:group.metrics.map(item=>({code:item.code,value:round(item.value),status:item.status,warnings:[...item.warnings].sort(),comparability_warning:item.comparability_warning,comparability_flags:[...item.comparability_flags].sort()}))};
  }
 }
 return {schema_version:1,asof:"2025-12-31",records};
}
function parseArgs(argv){const args={};for(let i=2;i<argv.length;i++)if(argv[i].startsWith("--")&&argv[i+1])args[argv[i].slice(2)]=argv[++i];return args;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
 const args=parseArgs(process.argv);
 if(!args.inputs||!args.out){console.error("Usage: node scripts/build-financial-metrics-index.mjs --inputs file1.json,file2.json --out metrics-index.json");process.exit(2);}
 const sets=args.inputs.split(",").map(file=>JSON.parse(fs.readFileSync(file,"utf8")));
 fs.writeFileSync(args.out,JSON.stringify(buildFinancialMetricsIndex(sets),null,2)+"\n");
}
