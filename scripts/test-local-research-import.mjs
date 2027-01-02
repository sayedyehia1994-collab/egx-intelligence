import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
const engineSource=await readFile(new URL("../assets/technical-engine.js",import.meta.url),"utf8");
const importSource=await readFile(new URL("../assets/local-research-import.js",import.meta.url),"utf8");
const appSource=await readFile(new URL("../assets/app.js",import.meta.url),"utf8");
const htmlSource=await readFile(new URL("../index.html",import.meta.url),"utf8");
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
const quotedCsv='"date","open","high","low","close","volume"\n"2026-01-01","10","12","9","11","100"';
assert.equal(api.parseCSV(quotedCsv,{ticker:"QUOTED"}).bars.length,1);
assert.throws(()=>api.parseCSV('date,open,high,low,close,volume\n2026-01-01,10,"12x,9,11,100',{ticker:"BADQUOTE"}),/unclosed quoted field/i);
assert.throws(()=>api.parseCSV('date,open,high,low,close,volume\n2026-01-01,10,1"2,9,11,100',{ticker:"BADQUOTE"}),/quote inside an unquoted field/i);
assert.throws(()=>api.parseCSV('date,open,high,low,close,volume\n2026-01-01,10,"12"x,9,11,100',{ticker:"BADQUOTE"}),/characters after a closing quote/i);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,10,9,8,10,100",{ticker:"X"}),/OHLC/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,10,12,9,11,100\n2026-01-01,10,12,9,11,100",{ticker:"X"}),/duplicate/i);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume,ticker\n2026-01-01,10,12,9,11,100,A\n2026-01-02,10,12,9,11,100,B"),/One ticker/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,1,2,0,1,100",{ticker:"X"}),/OHLC/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-02-30,1,2,0.5,1,100",{ticker:"X"}),/calendar/);
assert.throws(()=>api.parseCSV("date,open,high,low\n2026-01-01,1,2,0.5",{ticker:"X"}),/Missing required/);
assert.throws(()=>api.parseCSV("date,open,high,low,close\n2026-01-01,1,2,0.5,1",{ticker:"X"}),/Missing required column: volume/,
 "OHLCV import must require volume because the technical engine rejects missing volume.");
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,1,2,0.5,1,9007199254740992",{ticker:"X"}),/safe integer/,
 "Share volume outside the safe integer range must be rejected at CSV admission.");
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,1,2,0.5,1,100,000",{ticker:"X"}),/Column count/);
assert.throws(()=>api.parseCSV("timestamp,open,high,low,close,volume\n2026-01-01,1,2,0.5,1,100",{ticker:"X"}),/Missing required column: date/,
 "timestamp-like headers must not imply support for timestamps or epoch values; the importer accepts calendar dates only.");

const tabBom="\uFEFFdate\topen\thigh\tlow\tclose\tvolume\n2026-01-01\t10\t12\t9\t11\t100";
assert.equal(api.parseCSV(tabBom,{ticker:"TAB"}).bars.length,1);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,10,12,9,11,1.5",{ticker:"X"}),/safe integer/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-02,10,12,9,11,100\n2026-01-01,10,12,9,11,100",{ticker:"X"}),/chronological/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume,currency\n2026-01-01,10,12,9,11,100,EGP\n2026-01-02,10,12,9,11,100,USD",{ticker:"X"}),/Mixed currencies/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume,currency\n2026-01-01,10,12,9,11,100,EGPX",{ticker:"X"}),/three-letter currency/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume,adjustment\n2026-01-01,10,12,9,11,100,split-adjusted",{ticker:"X"}),/adjustment basis/);
assert.throws(()=>api.parseCSV("date,open,high,low,close,volume\n2026-01-01,10,12,9,11,",{ticker:"X"}),/Invalid or ambiguous numeric/);

assert.equal(typeof api.saveDataset,"function");
assert.equal(typeof api.listDatasets,"function");
assert.equal(typeof api.loadDataset,"function");
assert.equal(typeof api.deleteDataset,"function");
assert.match(api.panel(),/savedOhlcvDatasets/);
assert.match(api.panel(),/IndexedDB/);
assert.match(importSource,/esc\(m\.rows\?\?/,"saved dataset metadata must be escaped even when absent");
assert.match(importSource,/r\.integrity\?\.valid===true/,"saved datasets must be quarantined when persisted integrity checks fail");
assert.match(importSource,/&#39;/,"HTML escaping must include apostrophes used to break single-quoted attributes");
assert.match(importSource,/data-load-ohlcv="'\+esc\(r\.id\)\+'"/,"saved dataset IDs must be escaped before insertion into HTML attributes");
assert.match(appSource,/يمكن حفظ نسخة بيانات اختيارية داخل IndexedDB بهذا المتصفح فقط/);
assert.doesNotMatch(appSource,/لا يُرسل الملف أو يُحفظ/);
assert.ok(htmlSource.indexOf("technical-engine.js")<htmlSource.indexOf("local-research-import.js"));
assert.ok(htmlSource.indexOf("local-research-import.js")<htmlSource.indexOf("assets/app.js"));
assert.doesNotMatch(importSource,/\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage/);
await assert.rejects(api.listDatasets(),/IndexedDB is not supported/);

// Exercise IndexedDB CRUD with a deterministic in-memory shim and synthetic bars.
// This validates importer behavior, but is not a substitute for a real browser test.
const dbStores=new Map();
const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const fakeIndexedDB={
 open(name){
  const request={};
  queueMicrotask(()=>{
   let db=dbStores.get(name);
   if(!db){
    db={objectStoreNames:{contains:key=>db.stores.has(key)},stores:new Map(),
     createObjectStore(key,options){this.stores.set(key,{records:new Map(),keyPath:options.keyPath});},
     transaction(storeName){
      const tx={error:null,objectStore(){
       const store=db.stores.get(storeName);
       const run=work=>{const req={result:undefined,error:null};queueMicrotask(()=>{try{req.result=work();req.onsuccess?.();queueMicrotask(()=>tx.oncomplete?.());}catch(error){tx.error=error;req.error=error;tx.onerror?.();tx.onabort?.();}});return req;};
       return {
        add(record){return run(()=>{const key=record[store.keyPath];if(store.records.has(key)){const error=new Error("Duplicate key");error.name="ConstraintError";throw error;}store.records.set(key,clone(record));return key;});},
        getAll(){return run(()=>Array.from(store.records.values(),clone));},
        get(key){return run(()=>clone(store.records.get(key)));},
        delete(key){return run(()=>store.records.delete(key));}
       };
      },abort(){tx.error=new Error("aborted");tx.onabort?.();}};
      return tx;
     },close(){}};
    dbStores.set(name,db);
    request.result=db;request.onupgradeneeded?.();
   }else request.result=db;
   request.onsuccess?.();
  });
  return request;
 }
};
context.window.indexedDB=fakeIndexedDB;
const persistable={
 ticker:parsed.ticker,currency:parsed.currency,adjustment:parsed.adjustment,bars:parsed.bars,
 sha256:"a".repeat(64),importedAt:"2027-01-01T00:00:00.000Z",filename:"synthetic.csv",bytes:123,
 provenance:{label:"synthetic fixture",url:"",notes:""},
 coverage:{rows:parsed.bars.length,start:parsed.bars[0].date,end:parsed.bars.at(-1).date}
};
const invalidPersistable={...persistable,bars:parsed.bars.map((bar,index)=>index===0?{...bar,volume:1.5}:bar)};
await assert.rejects(api.saveDataset(invalidPersistable),/safe integer/,
 "the storage boundary must reject fractional volume even when callers bypass CSV parsing");
await assert.rejects(api.saveDataset({...persistable,currency:"EGPX"}),/currency metadata/,
 "the storage boundary must reject malformed currency metadata");
await assert.rejects(api.saveDataset({...persistable,adjustment:"split-adjusted"}),/adjustment metadata/,
 "the storage boundary must reject unknown adjustment-basis labels");
const saved=await api.saveDataset(persistable);
assert.equal(saved.id,"COMI:"+persistable.sha256);
const listed=await api.listDatasets();
assert.equal(listed.length,1);assert.equal(listed[0].metadata.rows,60);assert.equal(listed[0].integrity.valid,true);
const reloaded=await api.loadDataset(saved.id);
assert.equal(reloaded.bars.length,60);assert.equal(reloaded.validation.valid,true);
const storedRecord=dbStores.get("egx-private-ohlcv-research").stores.get("datasets").records.get(saved.id);
storedRecord.bars[0].volume=1.5;
await assert.rejects(api.loadDataset(saved.id),/safe integer/,
 "reload must reject corrupted or legacy records with fractional volume");
storedRecord.bars[0].volume=parsed.bars[0].volume;
const originalRows=storedRecord.metadata.rows;
storedRecord.metadata.rows=originalRows-1;
const quarantined=await api.listDatasets();
assert.equal(quarantined[0].integrity.valid,false,"listing must flag a corrupted persisted coverage record");
await assert.rejects(api.loadDataset(saved.id),/coverage metadata/);
storedRecord.metadata.rows=originalRows;
assert.equal((await api.listDatasets())[0].integrity.valid,true);
assert.equal(reloaded.indicators.rows.length,60);
await assert.rejects(api.saveDataset(persistable),/محفوظة بالفعل/);
assert.equal((await api.listDatasets()).length,1,"duplicate save must not overwrite the original");
await api.deleteDataset(saved.id);
assert.equal((await api.listDatasets()).length,0);
await assert.rejects(api.loadDataset(saved.id),/not found/);


console.log("Local OHLCV import tests passed (synthetic fixtures only).");
