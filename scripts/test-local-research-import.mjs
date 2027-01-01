import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
const engineSource=await readFile(new URL("../assets/technical-engine.js",import.meta.url),"utf8");
const importSource=await readFile(new URL("../assets/local-research-import.js",import.meta.url),"utf8");
const context={window:{},globalThis:{},TextEncoder,Date,Uint8Array,Number,Array,Object,String,Set,Math,RegExp,Error,TypeError};
vm.runInNewContext(engineSource,context);
vm.runInNewContext(importSource,context);
const api=context.window.EGXLocalOHLCVImport||context.globalThis.EGXLocalOHLCVImport;
const rows=Array.from({length:60},(_,i)=>{const d=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),c=100+i;return [d,c,c+2,c-2,c+1,1000+i].join(",");});
const csv="date,open,high,low,close,volume\n"+rows.join("\n");
const parsed=api.parseCSV(csv,{ticker:"COMI",currency:"EGP",adjustment:"raw"});
assert.equal(parsed.bars.length,60);assert.equal(parsed.ticker,"COMI");assert.equal(parsed.validation.valid,true);
const aliases="Date;O;H;L;C;V\n2026-01-01;10;12;9;11;100\n2026-01-02;11;13;10;12;120";
assert.equal(api.parseCSV(aliases,{ticker:"TEST"}).bars.length,2);
assert.throws(()=>api.parseCSV("date,open,high,low,close\n2026-01-01,10,9,8,10",{ticker:"X"}),/OHLC/);
assert.throws(()=>api.parseCSV("date,open,high,low,close\n2026-01-01,10,12,9,11\n2026-01-01,10,12,9,11",{ticker:"X"}),/duplicate/i);
assert.throws(()=>api.parseCSV("date,open,high,low,close,ticker\n2026-01-01,10,12,9,11,A\n2026-01-02,10,12,9,11,B"),/One ticker/);
assert.throws(()=>api.parseCSV("date,open,high,low,close\n2026-01-01,1,2,0,1",{ticker:"X"}),/OHLC/);
assert.throws(()=>api.parseCSV("date,open,high,low,close\n2026-02-30,1,2,0.5,1",{ticker:"X"}),/calendar/);
assert.throws(()=>api.parseCSV("date,open,high,low\n2026-01-01,1,2,0.5",{ticker:"X"}),/Missing required/);
assert.throws(()=>api.parseCSV("date,open,high,low,close\n2026-01-01,1,2,0.5,1,000",{ticker:"X"}),/Column count/);

const tabBom="\uFEFFdate\topen\thigh\tlow\tclose\tvolume\n2026-01-01\t10\t12\t9\t11\t100";
assert.equal(api.parseCSV(tabBom,{ticker:"TAB"}).bars.length,1);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,10,12,9,11,1.5",{ticker:"X"}),/whole number/);
assert.throws(()=>api.parseCSV("date,open,high,low,close\n2026-01-02,10,12,9,11\n2026-01-01,10,12,9,11",{ticker:"X"}),/chronological/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,currency\n2026-01-01,10,12,9,11,EGP\n2026-01-02,10,12,9,11,USD",{ticker:"X"}),/Mixed currencies/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,10,12,9,11,",{ticker:"X"}),/Invalid or ambiguous numeric/);

assert.equal(typeof api.saveDataset,"function");
assert.equal(typeof api.listDatasets,"function");
assert.equal(typeof api.loadDataset,"function");
assert.equal(typeof api.deleteDataset,"function");
assert.match(api.panel(),/savedOhlcvDatasets/);
assert.match(api.panel(),/حفظ مجموعة البيانات محليًا/);
await assert.rejects(api.listDatasets(),/IndexedDB is not supported/);

console.log("Local OHLCV import tests passed (synthetic fixtures only).");
