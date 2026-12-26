#!/usr/bin/env node
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";

// Deliberately exact labels only. Add aliases only after checking issuer-report wording.
const ALIASES = new Map(Object.entries({
  "revenue":["revenue","total revenue","sales","الإيرادات","إجمالي الإيرادات","المبيعات"],
  "cost_of_revenue":["cost of revenue","cost of sales","تكلفة الإيرادات","تكلفة المبيعات"],
  "gross_profit":["gross profit","مجمل الربح","إجمالي الربح"],
  "operating_profit":["operating profit","profit from operations","ربح التشغيل","الربح التشغيلي"],
  "net_profit":["net profit","profit for the period","profit for the year","صافي الربح","ربح الفترة","ربح العام"],
  "current_assets":["current assets","الأصول المتداولة"],
  "current_liabilities":["current liabilities","الالتزامات المتداولة","الخصوم المتداولة"],
  "total_assets":["total assets","إجمالي الأصول"],
  "total_liabilities":["total liabilities","إجمالي الالتزامات","إجمالي الخصوم"],
  "total_equity":["total equity","total shareholders' equity","total shareholders equity","total shareholder’s equity","إجمالي حقوق الملكية","حقوق المساهمين"],
  "cash_and_equivalents":["cash and cash equivalents","النقدية وما في حكمها","النقدية ومعادلاتها"],
  "cash_opening_balance":["cash and cash equivalents at beginning of period","cash and cash equivalents at start of period","cash and cash equivalent at the beginning of the year","النقدية وما في حكمها في بداية الفترة","رصيد النقدية وما في حكمها أول الفترة"],
  "net_change_in_cash":["net increase decrease in cash and cash equivalents","net change in cash and cash equivalents","net change in cash and cash equivalent during the year","صافي الزيادة (النقص) في النقدية وما في حكمها","صافي التغير في النقدية وما في حكمها"],
  "cash_closing_balance":["cash and cash equivalents at end of period","cash and cash equivalents at close of period","cash and cash equivalent at the end of the year","النقدية وما في حكمها في نهاية الفترة","رصيد النقدية وما في حكمها آخر الفترة"],
  "cash_fx_effect":["foreign translation difference on cash and cash equivalent dominated in foreign currency","foreign translation difference on cash and cash equivalent denominated in foreign currency","اثر فروق ترجمة العملات الاجنبية على النقدية وما في حكمها"],
  "cash_provision_adjustment":["provision no longer required formed during the year for cash and cash equivalents"],\n  "cash_impairment_adjustment":["expected credit loss in bank deposits","expected credit losses in bank deposits","خسائر الائتمان المتوقعة في الودائع البنكية"],
  "cash_from_operations":["net cash from operating activities","cash flows from operating activities","صافي التدفقات النقدية من الأنشطة التشغيلية","التدفقات النقدية من الأنشطة التشغيلية"],
  "capex_outflow":["purchase of property plant and equipment","payments to acquire property plant and equipment","شراء الأصول الثابتة","مدفوعات لشراء ممتلكات وآلات ومعدات"]
}).flatMap(([code, labels]) => labels.map(label => [normalizeLabel(label), code])));

export function normalizeLabel(label) {
  return String(label ?? "")
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizeExtractedStatement(raw) {
  const errors = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid:false, errors:["document_must_be_object"], document:null };
  }
  if (!Array.isArray(raw.raw_line_items) || raw.raw_line_items.length === 0) {
    return { valid:false, errors:["raw_line_items_required"], document:null };
  }
  const seen = new Set();
  const line_items = [];
  for (const [index, item] of raw.raw_line_items.entries()) {
    if (!item || typeof item.label !== "string" || !item.label.trim()) {
      errors.push("line_item_" + index + ":source_label_required");
      continue;
    }
    const code = ALIASES.get(normalizeLabel(item.label));
    if (!code) {
      errors.push("line_item_" + index + ":unmapped_source_label:" + item.label);
      continue;
    }
    if (seen.has(code)) {
      errors.push("duplicate_normalized_line_item:" + code);
      continue;
    }
    seen.add(code);
    line_items.push({
      code,
      label:item.label,
      value:item.value ?? null,
      value_state:item.value_state,
      source_page:item.source_page ?? null,
      source_label:item.label
    });
  }
  if (errors.length) return { valid:false, errors, document:null };
  const { raw_line_items, ...metadata } = raw;
  const document = { ...metadata, line_items };
  const admission = validateStatement(document);
  if (!admission.valid) errors.push(...admission.errors);
  return { valid:errors.length===0, errors, document:errors.length===0?document:null };
}

function parseArgs(argv) {
  const out={};
  for(let i=2;i<argv.length;i++) if(argv[i].startsWith("--") && argv[i+1]) out[argv[i].slice(2)]=argv[++i];
  return out;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1],"file:").href) {
  const args=parseArgs(process.argv);
  if(!args.input){console.error("Usage: node scripts/normalize-financial-statement.mjs --input extracted.json [--out normalized.json]");process.exit(2);}
  let input;
  try{input=JSON.parse(fs.readFileSync(args.input,"utf8"));}catch(e){console.error("Invalid JSON:",e.message);process.exit(2);}
  const docs=Array.isArray(input)?input:[input];
  const results=docs.map((doc,index)=>({index,...normalizeExtractedStatement(doc)}));
  const report={schema_version:1,documents:docs.length,accepted:results.filter(x=>x.valid).length,rejected:results.filter(x=>!x.valid).length,results};
  const output=JSON.stringify(report,null,2)+"\n";
  if(args.out)fs.writeFileSync(args.out,output);else process.stdout.write(output);
  if(report.rejected)process.exit(1);
}
