#!/usr/bin/env node
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";

const TYPES=["income_statement","balance_sheet","cash_flow"];
const validDate=value=>{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const parsed=new Date(value+"T00:00:00Z");
 return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
};
const tickerOf=doc=>String(doc.instrument.source_ticker||"").replace(/\.CA$/i,"");
const keyOf=doc=>[
 doc.instrument.canonical_id,doc.period.start,doc.period.end,doc.period.kind,
 doc.reporting_basis,doc.currency,doc.unit_scale
].join("|");

export function buildFundamentalAssessmentRegistry(documentSets,metricsIndex){
 const errors=[];
 if(!Array.isArray(documentSets)||documentSets.length===0)return {valid:false,errors:["document_sets_required"],records:{}};
 if(!metricsIndex||typeof metricsIndex.records!=="object")return {valid:false,errors:["metrics_index_required"],records:{}};
 const groups=new Map();
 for(const [setIndex,documents] of documentSets.entries()){
  if(!Array.isArray(documents)||documents.length===0){errors.push("document_set_"+setIndex+":empty");continue;}
  for(const [docIndex,doc] of documents.entries()){
   const admission=validateStatement(doc);
   if(!admission.valid){errors.push(...admission.errors.map(e=>"document_"+setIndex+"_"+docIndex+":"+e));continue;}
   if(!TYPES.includes(doc.statement_type)){errors.push("unsupported_statement_type:"+doc.statement_type);continue;}
   if(!["audited","reviewed"].includes(doc.publication?.audit_status)){errors.push("unaudited_statement_not_admitted:"+doc.instrument.canonical_id);continue;}
   if(!validDate(doc.publication?.published_at)||!validDate(doc.period?.end)||!validDate(doc.period?.start)){
    errors.push("invalid_fundamental_period_or_publication_date:"+doc.instrument.canonical_id);continue;
   }
   if(doc.period.end>doc.publication.published_at){errors.push("publication_precedes_reporting_period:"+doc.instrument.canonical_id);continue;}
   if(!doc.source?.url?.startsWith("https://")){errors.push("original_https_source_required:"+doc.instrument.canonical_id);continue;}
   const key=keyOf(doc);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(doc);
  }
 }
 const records={};
 for(const [key,docs] of groups){
  const base=docs[0],ticker=tickerOf(base);
  if(!ticker){errors.push("source_ticker_missing:"+key);continue;}
  if(records[ticker]){errors.push("duplicate_fundamental_ticker:"+ticker);continue;}
  if(docs.some(d=>d.instrument.source_ticker!==base.instrument.source_ticker||d.issuer.name!==base.issuer.name)){errors.push("inconsistent_instrument_metadata:"+ticker);continue;}
  const statementTypes=[...new Set(docs.map(d=>d.statement_type))].sort();
  if(TYPES.some(type=>!statementTypes.includes(type))){errors.push("incomplete_primary_statements:"+ticker);continue;}
  if(docs.some(d=>d.publication.published_at!==base.publication.published_at||d.publication.audit_status!==base.publication.audit_status)){
   errors.push("inconsistent_publication_metadata:"+ticker);continue;
  }
  const metricsRecord=metricsIndex.records[ticker];
  if(!metricsRecord||metricsRecord.canonical_id!==base.instrument.canonical_id||
    metricsRecord.reporting_basis!==base.reporting_basis||
    metricsRecord.period?.start!==base.period.start||
    metricsRecord.period?.end!==base.period.end||
    metricsRecord.period?.kind!==base.period.kind||
    metricsRecord.currency!==base.currency||
    metricsRecord.unit_scale!==base.unit_scale||
    metricsRecord.audit_status!==base.publication.audit_status){
   errors.push("audited_metrics_index_mismatch:"+ticker);continue;
  }
  const sourceUrls=[...new Set(docs.map(d=>d.source.url))].sort();
  const qualityFlags=[...new Set(docs.flatMap(d=>d.quality_flags||[]))].sort();
  const metricWarnings=[...new Set((metricsRecord.metrics||[]).flatMap(m=>m.warnings||[]))].sort();
  const comparabilityFlags=[...new Set((metricsRecord.metrics||[]).flatMap(m=>m.comparability_flags||[]))].sort();
  const blockingFlags=[...new Set([...qualityFlags,...metricWarnings,...comparabilityFlags])].sort();
  const metricCount=(metricsRecord.metrics||[]).filter(m=>m.status==="calculated"&&Number.isFinite(m.value)).length;
  const qualityStatus=blockingFlags.length===0&&
   (metricsRecord.metrics||[]).length>0&&
   (metricsRecord.metrics||[]).every(m=>m.status==="calculated"&&Number.isFinite(m.value))
   ?"pass":"review";
  records[ticker]={
   ticker,status:"validated",qualityStatus,sourceBacked:true,
   canonicalInstrumentId:base.instrument.canonical_id,
   publicationDate:base.publication.published_at,
   periodEnd:base.period.end,periodStart:base.period.start,periodKind:base.period.kind,
   reportingBasis:base.reporting_basis,auditStatus:base.publication.audit_status,
   currency:base.currency,metricCount,statementTypes,sourceUrls,blockingFlags,
   qualityFlags,metricWarnings,comparabilityFlags,
   sourceDocumentCount:docs.length
  };
 }
 return {valid:errors.length===0,errors,records};
}
function parseArgs(argv){const args={};for(let i=2;i<argv.length;i++)if(argv[i].startsWith("--")&&argv[i+1])args[argv[i].slice(2)]=argv[++i];return args;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
 const args=parseArgs(process.argv);
 if(!args.inputs||!args.metrics||!args.out){console.error("Usage: node scripts/build-fundamental-assessment-registry.mjs --inputs file1.json,file2.json --metrics metrics-index.json --out registry.json");process.exit(2);}
 const sets=args.inputs.split(",").map(file=>JSON.parse(fs.readFileSync(file,"utf8")));
 const metrics=JSON.parse(fs.readFileSync(args.metrics,"utf8"));
 const result=buildFundamentalAssessmentRegistry(sets,metrics);
 if(!result.valid){console.error(result.errors.join("\n"));process.exit(1);}
 fs.writeFileSync(args.out,JSON.stringify({schema_version:1,generated_from:"admitted_issuer_statement_samples",records:result.records},null,2)+"\n");
}
