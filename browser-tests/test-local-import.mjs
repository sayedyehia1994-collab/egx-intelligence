import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root=process.cwd();
const appSource=await readFile(resolve(root,"assets/app.js"),"utf8");
const pageStart=appSource.indexOf("function technicalResearchPage()");
const fallbackStart=appSource.indexOf(" if(!r)return pageHead",pageStart);
const fallbackEnd=appSource.indexOf("\\n const modules",fallbackStart);
assert.ok(pageStart>=0&&fallbackStart>pageStart&&fallbackEnd>fallbackStart,"technical research page fallback must exist");
assert.match(appSource.slice(fallbackStart,fallbackEnd),/EGXLocalOHLCVImport\\s*\\?\\s*globalThis\\.EGXLocalOHLCVImport\\.panel\\(\\)/,"local import panel must remain available when research status is withheld");

const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const file=resolve(root,"."+pathname);
    if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
    const body=await readFile(file);
    res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});
    res.end(body);
  }catch{res.writeHead(404).end("not found");}
});
await new Promise((resolveListen,reject)=>{server.once("error",reject);server.listen(4173,"127.0.0.1",resolveListen);});
let browser;
try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage();
  await page.goto("http://127.0.0.1:4173/browser-tests/local-import.html");
  await page.waitForFunction(()=>!!window.EGXTechnicalEngine&&!!window.EGXLocalOHLCVImport);
  const result=await page.evaluate(async()=>{
    const api=window.EGXLocalOHLCVImport;
    const rows=Array.from({length:65},(_,i)=>{
      const date=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10);
      const close=100+i;
      return [date,close,close+2,close-2,close+1,1000+i].join(",");
    });
    const csv="date,open,high,low,close,volume\n"+rows.join("\n");
    const file=new File([csv],"browser-synthetic.csv",{type:"text/csv"});
    const imported=await api.importFile(file,{ticker:"BROWSER",currency:"EGP",adjustment:"raw",sourceLabel:"synthetic browser fixture"});
    const saved=await api.saveDataset(imported);
    const listed=await api.listDatasets();
    const loaded=await api.loadDataset(saved.id);
    let duplicateRejected=false;
    try{await api.saveDataset(imported);}catch(error){duplicateRejected=/محفوظة بالفعل/.test(error.message);}
    await api.deleteDataset(saved.id);
    const remaining=await api.listDatasets();
    return {
      rows:imported.bars.length,hashValid:/^[a-f0-9]{64}$/.test(imported.sha256),
      saved:!!saved.id,listed:listed.length,integrity:listed[0]?.integrity?.valid,integrityMessage:listed[0]?.integrity?.message,storedMetadata:listed[0]?.metadata,
      loaded:loaded.bars.length,indicators:loaded.indicators.rows.length,
      duplicateRejected,remaining:remaining.length
    };
  });
  console.log("Browser diagnostic:",JSON.stringify(result));
  assert.equal(result.rows,65);
  assert.equal(result.hashValid,true);
  assert.equal(result.saved,true);
  assert.equal(result.listed,1);
  assert.equal(result.integrity,true);
  assert.equal(result.loaded,65);
  assert.equal(result.indicators,65);
  assert.equal(result.duplicateRejected,true);
  assert.equal(result.remaining,0);
  console.log("Real Chromium IndexedDB API lifecycle passed:",JSON.stringify(result));

  const uiCsv=["date,open,high,low,close,volume",...Array.from({length:65},(_,i)=>{
    const date=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),close=200+i;
    return [date,close,close+2,close-2,close+1,2000+i].join(",");
  })].join("\n");
  await page.locator("#ohlcvFile").setInputFiles({name:"ui-synthetic.csv",mimeType:"text/csv",buffer:Buffer.from(uiCsv)});
  await page.locator("#ohlcvTicker").fill("UIBROWSER");
  await page.locator("#ohlcvCurrency").selectOption("EGP");
  await page.locator("#ohlcvAdjustment").selectOption("raw");
  await page.locator("#ohlcvSource").fill("synthetic UI fixture");
  await page.locator("#runOhlcvImport").click();
  await page.locator("#saveOhlcvDataset").waitFor({state:"visible"});
  assert.match(await page.locator("#ohlcvResult").innerText(),/UIBROWSER/);
  await page.locator("#saveOhlcvDataset").click();
  await page.locator("#savedOhlcvDatasets [data-load-ohlcv]").waitFor({state:"visible"});
  assert.match(await page.locator("#savedOhlcvDatasets").innerText(),/65 جلسة/);
  await page.locator("#savedOhlcvDatasets [data-load-ohlcv]").click();
  await page.waitForFunction(()=>document.querySelector("#ohlcvResult")?.innerText.includes("UIBROWSER"));
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#savedOhlcvDatasets [data-delete-ohlcv]").click();
  await page.waitForFunction(()=>document.querySelector("#savedOhlcvDatasets")?.innerText.includes("لا توجد مجموعات محفوظة"));
  console.log("Real Chromium local import UI workflow passed: file selection, validation, save, reload, and delete.");
}finally{
  if(browser)await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
