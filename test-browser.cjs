"use strict";
/* Usage: node test-browser.cjs; Playwright + Chromium must be installed. No external URL required. */
const pw=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const D=require('./core.js'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const types={html:'text/html',css:'text/css',js:'application/javascript',webmanifest:'application/manifest+json',svg:'image/svg+xml',woff2:'font/woff2',png:'image/png'};
const key=D.key, fixture=process.env.RACION_V1_DIR;
let src=fixture||__dirname, nextWorker=false;
const server=http.createServer((r,s)=>{
 const url=new URL(r.url,"http://127.0.0.1");
 if(url.pathname==='/other/')return s.end("Другой сайт в том же домене");
 const name=url.pathname.replace(/^\/racion\//,'')||'index.html';
 if(!/^[a-zA-Z0-9.-]+$/.test(name)||!url.pathname.startsWith('/racion/'))return s.writeHead(404).end();
 const file=path.join(src,name);
 if(!fs.existsSync(file))return s.writeHead(404).end();
 s.setHeader("Content-Type",types[name.split('.').at(-1)]||'text/plain');
 s.setHeader("Cache-Control","no-store");
 let data=fs.readFileSync(file);
 if(name==='sw.js'&&nextWorker)data=data.toString().replace('const version = "2";','const version = "3";');
 s.end(data);
}).listen(0,'127.0.0.1');
const delay=(ms=25)=>new Promise(resolve=>setTimeout(resolve,ms));
async function poll(fn,pass,fail) {
  for(let i=0;i<200;i++){const value=await fn();if(pass(value))return value;await delay();}
  assert.fail(fail);
}
const click=(p,a)=>p.locator('[data-act="'+a+'"]').first().click();
const fill=(p,n,v)=>p.locator('dialog input[name="'+n+'"]').fill(v);
const submit=p=>p.click('dialog button[type=submit]');
const get=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const check=(p,f)=>poll(()=>get(p),s=>s!==null&&f(s),'storage condition was never reached');
const worker=p=>p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
const restore=(p,data)=>p.setInputFiles('#import',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(typeof data==="string"?data:JSON.stringify(data))});
const saveGoal=async(p,n)=>{await click(p,'goal');await fill(p,'goal',String(n));await submit(p);await check(p,s=>s.goal===n);await p.locator('dialog').waitFor({state:'hidden'});};
let b;
(async()=>{
const browserOptions={headless:true};
if(process.env.CHROMIUM_MODULE){
  const {default:cc}=await import(process.env.CHROMIUM_MODULE);browserOptions.executablePath=await cc.executablePath();browserOptions.args=cc.args;
} else if(process.env.CHROMIUM_EXECUTABLE) browserOptions.executablePath=process.env.CHROMIUM_EXECUTABLE;
b=await pw.chromium.launch(browserOptions);
const addr='http://127.0.0.1:'+server.address().port, url=addr+'/racion/';
const mobile=await b.newContext({locale:'ru-RU',timezoneId:'Europe/Moscow',viewport:{width:393,height:860},isMobile:true,hasTouch:true,acceptDownloads:true});
const p=await mobile.newPage();p.setDefaultTimeout(5000);
const e=[];const track=p=>p.on('pageerror',err=>e.push(err));
track(p);await p.goto(url);await worker(p);
await click(p,'add:0');await click(p,'pick:base0');await fill(p,'qty','125,5');await submit(p);
const first=await check(p,s=>s.entries.length===1);assert.equal(first.entries[0].qty,125.5);
if(fixture){
  src=__dirname;
  await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});
  await p.waitForFunction(async()=>navigator.serviceWorker.controller?.state==='activated' && !(await caches.keys()).some(k=>k.endsWith(':1')));
  await p.reload();assert.deepEqual(await get(p),first);
  await click(p,'settings');
  assert.equal(await p.locator('#status').textContent(),'Доступно офлайн');
  await click(p,'diary');
  console.log('PASS actual v1 → v2 activation; original stored entry unchanged');
}
await mobile.setOffline(true);await p.reload();
assert.equal(await p.locator('.meal').count(),4);await click(p,'add:1');await click(p,'manual');await fill(p,'name','Тест <b> text');await fill(p,'k','440');
await p.selectOption('dialog select[name=unit]','portion');
assert.equal(await p.locator('dialog input[name=k]').inputValue(),'');
await submit(p);await p.locator('#error').waitFor();
assert.deepEqual(await get(p),first);
await fill(p,'k','120');await fill(p,'p','23');await fill(p,'f','0');await fill(p,'qty','1,5');await submit(p);
let state=await check(p,s=>s.entries.length===2);assert.equal(state.entries[1].c,null);assert.equal(state.entries[1].f,0);assert.equal(state.products.length,1);assert.equal(D.sum(state.entries).k,644.35);
await p.locator('dialog').waitFor({state:'hidden'});
assert.equal(await p.locator('.entry b').count(),1);assert.equal(await p.locator('.entry span b').count(),0);
console.log('PASS offline open, rejected stale basis, decimal portions, missing macros, literal text');
const id=state.entries[1].id;
await click(p,'edit:'+id);await fill(p,'qty','2');await submit(p);await check(p,s=>s.entries[1].qty===2);
await saveGoal(p,2150);
await click(p,'shift:1');await click(p,'copy');await submit(p);await check(p,s=>s.entries.length===4);await p.locator('dialog').waitFor({state:'hidden'});
await click(p,'shift:-1');await click(p,'toggle:1');await click(p,'edit:'+id);await click(p,'delete:'+id);await submit(p);await check(p,s=>s.entries.length===3);
await click(p,'products');await click(p,'fav:base0');await check(p,s=>s.favorites.length===1);
await click(p,'settings');const download=p.waitForEvent('download');await click(p,'backup');const file=await (await download).path();const old=await get(p);assert.deepEqual(JSON.parse(fs.readFileSync(file)),old);
await restore(p,'{"version":1,"entries":');await p.locator('#toast').waitFor();assert.deepEqual(await get(p),old);
await mobile.setOffline(false);
await p.evaluate(k=>localStorage.setItem(k,'{"broken":'),key);await p.reload();await p.locator('#warning').waitFor();
await click(p,'settings');const damaged=p.waitForEvent('download');await click(p,'backup');assert.equal(fs.readFileSync(await (await damaged).path(),'utf8'),'{"broken":');
await restore(p,old);await click(p,'close');assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'{"broken":');
await restore(p,old);await submit(p);await check(p,s=>s.entries.length===3);assert.deepEqual(await get(p),old);
console.log('PASS editing, copying, delete; rejected partial backup; raw damaged export; canceled and confirmed restore');
const another=await mobile.newPage();track(another);await another.goto(url);
await click(p,'goal');await fill(p,'goal','888');
await saveGoal(another,1777);
await submit(p);await p.locator('#error').waitFor();assert.match(await p.locator('#error').textContent(),/другой вкладке/);
assert.equal((await get(p)).goal,1777);assert.equal(await p.locator('dialog input[name=goal]').inputValue(),'888');
await click(p,'close');await p.locator('.goal').waitFor();
await p.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('test','QuotaExceededError');};});
await click(p,'goal');await fill(p,'goal','1234');await submit(p);await p.locator('#error').waitFor();assert.match(await p.locator('#error').textContent(),/Не удалось сохранить/);
assert.equal((await get(p)).goal,1777);assert.equal(await p.locator('dialog input[name=goal]').inputValue(),'1234');
await p.evaluate(()=>{Storage.prototype.setItem=window.originalSet;});await click(p,'close');
console.log('PASS stale form does not replace newer data; quota shows no false success');
await another.close();
nextWorker=true;
await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});
await p.locator('#update button').waitFor();
await Promise.all([p.waitForNavigation(),click(p,'update')]);
assert.equal((await get(p)).goal,1777);await worker(p);
assert(await p.evaluate(async()=> (await caches.keys()).some(k=>k.endsWith(':3')) && !(await caches.keys()).some(k=>k.endsWith(':2'))));
console.log('PASS next update button, reload, cache replacement, storage intact');
const desktop=await b.newContext({locale:'ru-RU',timezoneId:'Pacific/Kiritimati',viewport:{width:1366,height:840}});
const d=await desktop.newPage();track(d);await d.goto(url);await worker(d);
await click(d,'date');await fill(d,'day','2026-12-15');await submit(d);
assert.match(await d.locator('.datebutton').textContent(),/15 декабря/);
assert.match(await d.locator('.week .active').textContent(),/Вт15/);
await click(d,'date');await fill(d,'day','9999-12-31');await submit(d);
assert(await d.locator('[data-act="shift:1"]').isDisabled());
assert(await d.getByRole('button',{name:'Дата вне диапазона'}).first().isDisabled());
for (const w of [320,360,760,850,1024,1440]) {
  await d.setViewportSize({width:w,height:820});
  for(const a of ['diary','stats','products','settings']){
    await click(d,a);assert((await d.evaluate(()=>document.documentElement.scrollWidth))<=w,a+' overflow at '+w);
  }
}
await d.goto(addr+'/other/');assert.equal(await d.evaluate(()=>navigator.serviceWorker.controller),null);
assert.deepEqual(e,[]);
console.log('PASS desktop & widths 320–1440; UTC+14 labels; service worker scope; no JS exceptions');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{if(b)await b.close();server.close();});
