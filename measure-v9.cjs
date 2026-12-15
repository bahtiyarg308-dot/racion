"use strict";
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const {createServer}=require("node:http"),fs=require("node:fs"),path=require("node:path"),z=require("node:zlib"),crypto=require("node:crypto");
const base=path.resolve(process.argv[2]||"../racion-next-default"),D=require(path.join(base,"core.js"));
const mime={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"application/javascript; charset=utf-8",svg:"image/svg+xml",woff2:"font/woff2",png:"image/png",json:"application/json",webmanifest:"application/manifest+json"};
const worker=fs.readFileSync(path.join(base,"sw.js"),"utf8");
const revision=worker.match(/const version = "(\d+)"/)?.[1];
const shell=Array.from(worker.match(/new Set\(\[([\s\S]*?)\]\.map/)[1].matchAll(/"([^"]+)"/g),x=>x[1]);
const size=files=>Object.fromEntries([["raw",files.reduce((n,f)=>n+fs.statSync(path.join(base,f)).size,0)],["gzipSeparate",files.reduce((n,f)=>n+z.gzipSync(fs.readFileSync(path.join(base,f))).length,0)]]);
const hashes=Object.fromEntries(["app.js","cloud.js","sw.js"].map(f=>[f,crypto.createHash("sha256").update(fs.readFileSync(path.join(base,f))).digest("hex")]));
const server=createServer((r,s)=>{
 const name=new URL(r.url,"http://127.0.0.1").pathname.match(/^\/racion\/([a-zA-Z0-9._-]*)$/)?.[1];
 if(name===undefined)return s.writeHead(404).end();
 const file=path.join(base,name||"index.html");if(!fs.existsSync(file))return s.writeHead(404).end();
 s.writeHead(200,{"Content-Type":mime[(name||"index.html").split(".").at(-1)]||"text/plain","Cache-Control":"no-store"}).end(name==="firebase-config.json"?"{}":fs.readFileSync(file));
}).listen(0,"127.0.0.1");
const url=()=> "http://127.0.0.1:"+server.address().port+"/racion/";
const mid=array=>{const s=array.slice().sort((a,b)=>a-b);return s[Math.floor(s.length/2)]};
const percentile=(array,q)=>{const s=array.slice().sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.ceil(q*s.length)-1)]};
const bytes=n=>new TextEncoder().encode(n).length;
let browser;
(async()=>{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 const info={version:revision,chromium:browser.version(),shellFiles:shell.length,shell:size(shell),runtimeJs:size(shell.filter(f=>f.endsWith(".js"))),hashes,datasets:[]};
 for(const n of [140,1000,5000,10000]){
   const context=await browser.newContext({locale:"ru-RU",timezoneId:"Europe/Moscow",viewport:{width:393,height:860},isMobile:true,hasTouch:true});
   const page=await context.newPage();
   const issues=[];page.on("pageerror",err=>issues.push(String(err)));const external=[];
   await context.route(u=>u.hostname!=="127.0.0.1",r=>{external.push(r.request().url());return r.abort();});
   const day=D.dateKey(),interval=Math.ceil(n/8);
   const dates=Array.from({length:interval},(_,i)=>D.shift(day,-i));
   const model=D.validate({...D.fresh(),goal:2200,entries:Array.from({length:n},(_,i)=>({...D.base[i%D.base.length],id:"u"+i.toString(36).padStart(18,"0"),day:dates[Math.floor(i/8)],meal:i%4,qty:1.75}))});
   const binary=JSON.stringify(model);
   if(bytes(binary)<425000)await context.addInitScript(({key,binary})=>{localStorage.setItem(key,binary);},{key:D.key,binary});
   await page.goto(url());await page.waitForFunction(()=>navigator.serviceWorker.controller);
   if(bytes(binary)>=425000)await page.evaluate(payload=>{db=Diary.validate(JSON.parse(payload));render();},binary);
   const stats=await page.evaluate(()=> {
     const renderTimes=[],validateTimes=[];
     for(let i=0;i<34;i++){
       let t=performance.now();Diary.validate(JSON.parse(JSON.stringify(db)));if(i>3)validateTimes.push(performance.now()-t);
       t=performance.now();render();if(i>3)renderTimes.push(performance.now()-t);
     }
     return {renderTimes,validateTimes,entries:db.entries.length};
   });
   const frames=await page.evaluate(async()=>{
     const times=[],tasks=[],observer=PerformanceObserver.supportedEntryTypes.includes("longtask")?new PerformanceObserver(l=>tasks.push(...l.getEntries().map(e=>e.duration))):null;
     observer?.observe({entryTypes:["longtask"]});
     let start;
     await new Promise(resolve=>{const step=t=>{if(start)times.push(t-start);start=t;if(times.length<24)requestAnimationFrame(step);else resolve();};requestAnimationFrame(step);});
     observer?.disconnect();
     return {p95:times.sort((a,b)=>a-b)[Math.ceil(.95*times.length)-1],longTasks:tasks.length};
   });
   info.datasets.push({entries:stats.entries,bytes:bytes(binary),renderP50:+mid(stats.renderTimes).toFixed(2),renderP95:+percentile(stats.renderTimes,.95).toFixed(2),roundtripP95:+percentile(stats.validateTimes,.95).toFixed(2),idleFrameP95:+frames.p95.toFixed(2),idleLongTasks:frames.longTasks,errors:issues,external});
   await context.close();
 }
 console.log(JSON.stringify(info,null,2));
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();server.close();});
