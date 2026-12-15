"use strict";
const pw=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const {strict:assert}=require('node:assert'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const mime={html:'text/html',css:'text/css',js:'application/javascript',webmanifest:'application/manifest+json',svg:'image/svg+xml',woff2:'font/woff2',png:'image/png'};
const server=http.createServer((r,s)=>{
 const name=r.url.replace(/^\/racion\//,'')||'index.html';
 if(!r.url.startsWith('/racion/')||!/^[a-z0-9.-]+$/.test(name))return s.writeHead(404).end();
 const file=path.join(__dirname,name);
 if(!fs.existsSync(file))return s.writeHead(404).end();
 s.setHeader('content-type',mime[name.split('.').at(-1)]||'text/plain');s.end(fs.readFileSync(file));
}).listen(0,'127.0.0.1');
const addr=()=> 'http://127.0.0.1:'+server.address().port+'/racion/';
const key='racion:diary:v1', pref='racion:interface:sound:v1';
const click=(p,a)=>p.locator('[data-act="'+a+'"]').first().click();
const clickStart=(p,a)=>p.locator('[data-act^="'+a+'"]').first().click();
const stats=p=>p.evaluate(()=>window.uiProbes);
const records=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k))?.entries||[],key);
const submit=p=>p.locator('dialog button[type=submit]').click();
const waitSaved=async(p,count)=>{
 await p.waitForFunction(([k,c])=>JSON.parse(localStorage.getItem(k))?.entries.length===c,[key,count]);
 await p.locator('dialog').waitFor({state:'hidden'});
};
const testEntry=async(p,meal,qty)=>{
 await click(p,'add:'+meal);await click(p,'pick:base0');
 await p.locator('dialog input[name=qty]').fill(qty);await submit(p);
};
let b;
(async()=>{
const browserOptions={headless:true};
if(process.env.CHROMIUM_MODULE){
  const {default:cc}=await import(process.env.CHROMIUM_MODULE);browserOptions.executablePath=await cc.executablePath();browserOptions.args=cc.args;
} else if(process.env.CHROMIUM_EXECUTABLE) browserOptions.executablePath=process.env.CHROMIUM_EXECUTABLE;
b=await pw.chromium.launch(browserOptions);
const errors=[];
async function setup(options){
  const context=await b.newContext({locale:'ru-RU',timezoneId:'Europe/Moscow',...options});
  await context.addInitScript(()=>{
    window.uiProbes={tones:0,motion:0};
    const draw=Element.prototype.animate;
    Object.defineProperty(Element.prototype,'animate',{value:function(...args){window.uiProbes.motion++;return draw.apply(this,args);}});
    const Constructor=window.AudioContext||window.webkitAudioContext;
    const oscillator=Constructor?.prototype.createOscillator;
    if(oscillator)Object.defineProperty(Constructor.prototype,'createOscillator',{value:function(...args){window.uiProbes.tones++;return oscillator.apply(this,args);}});
  });
  const page=await context.newPage();page.on('pageerror',err=>errors.push(err));page.setDefaultTimeout(5000);
  await page.goto(addr());await page.waitForFunction(()=>navigator.serviceWorker.controller);
  return [page,context];
}
const [p,m]=await setup({viewport:{width:393,height:860},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'no-preference'});
await testEntry(p,0,'125,5');await waitSaved(p,1);
assert.deepEqual((await stats(p)).tones,0);assert((await stats(p)).motion>0);
await click(p,'settings');
const sw=p.getByRole('switch',{name:'Звуки интерфейса'});
assert.equal(await sw.getAttribute('aria-checked'),'false');
assert.equal(await p.evaluate(k=>localStorage.getItem(k),pref),null);
await sw.click();await p.waitForFunction(()=>window.uiProbes.tones>=2);
const armed=await stats(p);
assert.equal(await sw.getAttribute('aria-checked'),'true');
await p.reload();assert.equal((await stats(p)).tones,0);
await click(p,'settings');
assert.equal(await sw.getAttribute('aria-checked'),'true');
await click(p,'diary');await p.waitForFunction(()=>window.uiProbes.tones>=1);
await click(p,'add:1');await p.locator('.recents').waitFor();
if(process.env.RACION_SHOT)await p.screenshot({path:process.env.RACION_SHOT+'-quick.png'});
await p.locator('dialog input[name=search]').fill('овся');
assert.equal(await p.locator('.recents').count(),0);
await p.locator('dialog input[name=search]').fill('');
await clickStart(p,'recent:');
assert.equal(await p.locator('dialog input[name=qty]').inputValue(),'125.5');
assert.equal(await p.locator('dialog select[name=meal]').inputValue(),'1');
assert.equal((await records(p)).length,1);
const before=(await stats(p)).tones;await submit(p);await waitSaved(p,2);
await p.waitForFunction(n=>window.uiProbes.tones>=n+2,before);
const entries=await records(p);
assert.equal(entries[0].meal,0);assert.equal(entries[1].meal,1);assert.equal(entries[1].qty,125.5);
assert.notEqual(entries[0].id,entries[1].id);
assert.equal(await p.locator('#toast.is-success').count(),1);
await click(p,'settings');await sw.click();
const quiet=(await stats(p)).tones;
assert.equal(await sw.getAttribute('aria-checked'),'false');
await click(p,'diary');await testEntry(p,3,'100');await waitSaved(p,3);
assert.equal((await stats(p)).tones,quiet);
await m.setOffline(true);await p.reload();
await click(p,'settings');assert.equal(await sw.getAttribute('aria-checked'),'false');
await click(p,'diary');await click(p,'add:2');assert(await p.locator('.recents').isVisible());
if(process.env.RACION_SHOT){
  await click(p,'close');await p.screenshot({path:process.env.RACION_SHOT+'-mobile.png'});
}
console.log('PASS sound defaults to mute; opt-in persists; navigation & confirmed save synthesize tones; mute suppresses; recent copy is offline and explicit');
const [d]=await setup({viewport:{width:1366,height:840},reducedMotion:'reduce'});
await d.locator('nav [data-act="stats"]').focus();
await d.keyboard.press('Enter');
assert.equal(await d.evaluate(()=>document.activeElement?.dataset.act),'stats');
await click(d,'diary');await click(d,'add:0');
assert.equal(await d.locator('dialog').evaluate(el=>getComputedStyle(el).animationName),'none');
await click(d,'pick:base0');await submit(d);await waitSaved(d,1);
assert.equal((await stats(d)).motion,0);assert.equal((await stats(d)).tones,0);
if(process.env.RACION_SHOT){
 await d.locator('#toast').evaluate(el=>el.hidden=true);
 await d.screenshot({path:process.env.RACION_SHOT+'-desktop.png'});
}
for(const width of [320,390,850,1024,1440]){
 await d.setViewportSize({width,height:840});
 for(const a of ['diary','stats','products','settings']){
   await click(d,a);
   assert((await d.evaluate(()=>document.documentElement.scrollWidth))<=width,a+' overflows at '+width);
 }
}
assert.deepEqual(errors,[]);
console.log('PASS keyboard-friendly UI, reduced motion, desktop & widths 320–1440, no uncaught JS errors');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{if(b)await b.close();server.close();});
