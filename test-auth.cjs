"use strict";
/* Start Firebase emulators --project demo-racion first. No accounts, email or reads on live services.
   Copies of the three exact CDN JS modules named in cloud.js can be placed in RACION_SDK_DIR. */
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const project="demo-racion",emailSuffix=Date.now()+"@example.test",A="a"+emailSuffix,B="b"+emailSuffix;
const config={apiKey:"AIza"+"0".repeat(35),projectId:project,authDomain:project+".firebaseapp.com",appId:"1:123456789:web:aabbccddeeff"};
const auth="http://127.0.0.1:19099",fire="http://127.0.0.1:18080";
const docs=fire+"/v1/projects/"+project+"/databases/(default)/documents/";
const root=process.env.RACION_APP_DIR||__dirname;
const previousRoot=process.env.RACION_PREVIOUS_DIR;
let servingRoot=root;
const sdk=process.env.RACION_SDK_DIR||path.join(__dirname,".firebase-test-sdk");
const password="EmulatorTest!47",newPassword="EmulatorReset!48",guestKey="racion:diary:v1";
const rememberKey="racion:auth:remember:v1";
const requests=[],errors=[];
let offer=null, configHold=null;
const server=http.createServer((r,s)=>{
 const name=new URL(r.url,"http://127.0.0.1").pathname.replace(/^\/racion\//,"")||"index.html";
 if(!/^[a-zA-Z0-9._-]+$/.test(name)||!fs.existsSync(path.join(servingRoot,name)))return s.writeHead(404).end();
 const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",woff2:"font/woff2",svg:"image/svg+xml",webmanifest:"application/manifest+json",png:"image/png"};
 s.setHeader("Content-Type",types[name.split(".").at(-1)]||"text/plain");s.setHeader("Cache-Control","no-store");
 if(name==="firebase-config.json"){
  if(configHold){configHold.then(()=>s.end(JSON.stringify(offer||{})));return;}
  return s.end(JSON.stringify(offer||{}));
 }
 let body=fs.readFileSync(path.join(servingRoot,name));
 if(name==="cloud.js"){
   // Only the test server adds the official local adapters. The deployed code contains no test switches.
   body=String(body).replace('auth.languageCode="ru";','A.connectAuthEmulator(auth,"'+auth+'",{disableWarnings:true});auth.languageCode="ru";')
    .replace("service.cachedStore={S,store};",'S.connectFirestoreEmulator(store,"127.0.0.1",18080);service.cachedStore={S,store};');
   assert.match(body,/connectAuthEmulator/);assert.match(body,/connectFirestoreEmulator/);
 }
 s.end(body);
}).listen(0,"127.0.0.1");
const request=async (action,body)=>{
 const response=await fetch(auth+"/identitytoolkit.googleapis.com/v1/accounts:"+action+"?key="+config.apiKey,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 assert(response.ok,action+" returned "+response.status);return response.json();
};
async function code(email,kind){
 const response=await fetch(auth+"/emulator/v1/projects/"+project+"/oobCodes");
 const records=(await response.json()).oobCodes.filter(x=>x.email===email&&x.requestType===kind);
 assert(records.length>0,kind+" missing");return records.at(-1).oobCode;
}
const signin=email=>request("signInWithPassword",{email,password,returnSecureToken:true});
async function document(path,identity,method="GET",body){
 const headers={"Content-Type":"application/json"};if(identity)headers.Authorization="Bearer "+identity.idToken;
 return fetch(docs+path,{method,headers,body:body?JSON.stringify(body):undefined});
}
const denied=async(...args)=>{const resp=await document(...args);assert([401,403].includes(resp.status),args[0]+": expected denied, got "+resp.status);};
async function denyWrite(identity,doc,revision,extras={}){
 const name="projects/"+project+"/databases/(default)/documents/"+doc;
 const fields={schema:{integerValue:"1"},revision:{integerValue:String(revision)},payload:{stringValue:'{"version":1,"goal":null,"entries":[],"products":[],"favorites":[]}'},...extras};
 const writes=[{update:{name,fields},updateTransforms:[{fieldPath:"updatedAt",setToServerValue:"REQUEST_TIME"}]}];
 const resp=await fetch(docs.slice(0,-1)+":commit",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+identity.idToken},body:JSON.stringify({writes})});
 assert.equal(resp.status,403,"Expected denial of atomic write with server timestamp; got "+resp.status);
}
const click=(p,act)=>p.locator('[data-act="'+act+'"]').first().click();
const fill=(p,key,val)=>p.locator('dialog input[name="'+key+'"]').fill(String(val));
const submit=p=>p.locator("dialog button[type=submit]").click();
const title=(p,text)=>p.locator("#sheetTitle").filter({hasText:text}).waitFor();
const goal=async(p,n)=>{await click(p,"goal");await fill(p,"goal",n);await submit(p);};
const saved=async p=>{await p.locator("dialog").waitFor({state:"hidden"});};
const state=p=>p.evaluate(()=>db);
const guest=p=>p.evaluate(k=>localStorage.getItem(k),guestKey);
const cloudStatus=(p,text)=>p.locator("#cloudMode").filter({hasText:text}).waitFor();
const addFood=async(p,id,qty)=>{
 await click(p,"add:0");await click(p,"pick:"+id);await fill(p,"qty",qty);await submit(p);await saved(p);
};
let browser,site;
const profiles=new Set(),contexts=new Set();
async function prepare(ctx){
 contexts.add(ctx);
 await ctx.route("**/*",async route=>{
  try{
   const url=new URL(route.request().url());
   if([site,auth,fire].includes(url.origin)){requests.push(url.origin);return await route.continue();}
   if(url.href.startsWith("https://www.gstatic.com/firebasejs/13.5.1/")&&/^firebase-(app|auth|firestore-lite)\.js$/.test(path.basename(url.pathname))){
     const name=path.basename(url.pathname);requests.push(name);
     return await route.fulfill({path:path.join(sdk,name),contentType:"text/javascript",headers:{"Access-Control-Allow-Origin":"*"}});
   }
   errors.push("blocked unexpected origin: "+url.origin);return await route.abort();
  }catch(error){if(!/already handled|has been closed|Invalid InterceptionId/.test(error.message))errors.push(error.message);}
 });
 return ctx;
}
async function tab(ctx){
 const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(10000);
 if(process.env.DEBUG_RACION)p.on("console",e=>console.log(e.type(),e.text().slice(0,200))).on("requestfailed",r=>console.log(new URL(r.url()).origin,r.failure()?.errorText));
 await p.goto(site+"/racion/");return p;
}
async function page(){
 return tab(await prepare(await browser.newContext({locale:"ru-RU",viewport:{width:360,height:800},serviceWorkers:"block"})));
}
async function profile(dir){
 return prepare(await chromium.launchPersistentContext(dir,{locale:"ru-RU",viewport:{width:375,height:815},
  executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,serviceWorkers:"allow",headless:true}));
}
async function authForm(p,mode,email,pass=password,remember=false){
 await click(p,"settings");await click(p,"auth:"+mode);await fill(p,"email",email);
 if(mode!=="reset")await fill(p,"password",pass);
 if(mode==="login"){
  const choice=p.locator('dialog input[name=temporary]');
  assert.equal(await choice.isChecked(),false);
  if(!remember)await choice.check();
 }
 await submit(p);
}
async function loggedIn(p,email){
 await p.locator("#cloudMode").filter({hasText:email}).waitFor();await saved(p);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
}
async function logout(p){
 await click(p,"settings");await click(p,"auth:logout");
 await p.locator("#cloudMode").waitFor({state:"detached"});
 assert.equal(await p.locator("input[type=password]").count(),0);
}
async function register(p,email){
 await authForm(p,"register",email);await title(p,"Подтверди почту");
 await click(p,"close");await saved(p);return signin(email);
}
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 site="http://127.0.0.1:"+server.address().port;
 const p=await page();
 await click(p,"settings");await p.locator("#account").filter({hasText:"пока не подключён"}).waitFor();
 assert.equal(await p.locator('[data-act="auth:login"]').count(),0);
 offer={...config,projectId:"podhod",authDomain:"podhod.firebaseapp.com"};
 await p.reload();await click(p,"settings");await p.locator("#account").filter({hasText:"пока не подключён"}).waitFor();
 await p.context().setOffline(true);await click(p,"diary");await goal(p,1750);await saved(p);await p.context().setOffline(false);
 await addFood(p,"base2",145);
 await click(p,"products");await click(p,"new");await fill(p,"name","Тестовый домашний продукт");
 await fill(p,"k",314);await submit(p);await saved(p);
 const guestProduct=(await state(p)).products[0];await click(p,"fav:"+guestProduct.id);
 await p.waitForFunction(id=>db.favorites.includes(id),guestProduct.id);
 const before=await guest(p);assert.equal(JSON.parse(before).goal,1750);
 offer=config;await p.reload();await click(p,"settings");await p.locator('[data-act="auth:login"]').waitFor();
 assert(requests.every(x=>x===site));console.log("PASS empty config, unrelated project blocked, offline guest, no SDK until action");
 const anon=await register(p,A),pathA="diaries/"+anon.localId;
 assert(!requests.includes("firebase-firestore-lite.js"));
 await denied(pathA,null);await denied(pathA,anon);await denied(pathA,anon,"PATCH",{fields:{}});await denied("diaries",anon);
 await denyWrite(anon,pathA,1);
 await authForm(p,"login",A);await title(p,"Подтверди почту");assert.equal(await guest(p),before);await click(p,"close");
 assert(!requests.includes("firebase-firestore-lite.js"));
 console.log("PASS signup and blocked non-verified login, guest untouched; Firestore deny anonymous and unverified");
 await request("update",{oobCode:await code(A,"VERIFY_EMAIL")});
 await authForm(p,"login",A);await loggedIn(p,A);assert.equal((await state(p)).goal,null);
 const userA=await signin(A);assert.equal((await document(pathA,userA)).status,404);
 await goal(p,2250);await saved(p);assert.equal((await state(p)).goal,2250);assert.equal(await guest(p),before);
 await click(p,"add:0");await click(p,"pick:base0");await fill(p,"qty",123);await submit(p);await saved(p);
 assert.equal((await state(p)).entries.length,1);assert.equal(await guest(p),before);
 const snap=await document(pathA,userA);assert.equal(snap.status,200);const payload=(await snap.json()).fields;
 assert.equal(payload.revision.integerValue,"2");assert.equal(JSON.parse(payload.payload.stringValue).goal,2250);
 await denied("diaries",userA);await denied("other/"+userA.localId,userA);
 await denied(pathA,userA,"DELETE");await denied(pathA,userA,"PATCH",{fields:payload});
 await denied(pathA,userA,"PATCH",{fields:{...payload,admin:{booleanValue:true}}});
 await denyWrite(userA,pathA,2);
 await denyWrite(userA,pathA,3,{schema:{integerValue:"2"}});
 await denyWrite(userA,pathA,3,{admin:{booleanValue:true}});
 await denyWrite(userA,pathA,3,{payload:{stringValue:"я".repeat(450001)}});
 console.log("PASS verified cloud starts empty, writes via real transaction; no implicit upload; deny lists, deletes, bad writes");
 const q=await page();await authForm(q,"login",A);await loggedIn(q,A);
 assert.deepEqual(await state(q),await state(p));
 await click(p,"goal");await fill(p,"goal",1950);
 await goal(q,2350);await saved(q);
 await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
 await cloudStatus(p,"Обновление после закрытия формы");
 assert.equal(await p.locator('dialog input[name=goal]').inputValue(),"1950");
 await submit(p);await p.locator("#error").filter({hasText:"другом устройстве"}).waitFor();
 assert.equal((await state(p)).goal,2250);await click(p,"close");
 await p.waitForFunction(()=>db.goal===2350);assert.equal(await guest(p),before);
 await click(p,"settings");await click(p,"auth:merge");await title(p,"Объединить дневники?");
 await goal(q,2380);await saved(q);
 await submit(p);await p.locator("#error").filter({hasText:"другом устройстве"}).waitFor();
 assert.equal((await state(p)).entries.length,1);await click(p,"close");await p.waitForFunction(()=>db.goal===2380);
 await click(p,"auth:merge");await title(p,"Объединить дневники?");
 await p.evaluate(([k,raw])=>localStorage.setItem(k,JSON.stringify({...JSON.parse(raw),goal:1777})),[guestKey,before]);
 await submit(p);await p.locator("#error").filter({hasText:"Гостевой дневник изменился"}).waitFor();
 await p.evaluate(([k,raw])=>localStorage.setItem(k,raw),[guestKey,before]);
 await click(p,"close");
 await goal(q,2400);await saved(q);
 await p.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
 await p.waitForFunction(()=>db.goal===2400);assert.equal(await p.locator("#account").count(),1);
 console.log("PASS focus/visibility refresh defers open forms, stale cloud merge and changed guest preview rejected");
 await p.context().setOffline(true);await cloudStatus(p,"Нет сети");await goal(q,2425);await saved(q);
 await p.context().setOffline(false);await p.waitForFunction(()=>db.goal===2425);
 await goal(q,2450);await saved(q);
 let releaseRead, resultArrived;
 const hold=new Promise(resolve=>{releaseRead=resolve;}), arrived=new Promise(resolve=>{resultArrived=resolve;});
 await p.route(url=>url.origin===fire&&url.pathname.endsWith("/documents:batchGet"),async route=>{
   const response=await route.fetch();resultArrived();await hold;await route.fulfill({response});
 },{times:1});
 await p.evaluate(()=>window.dispatchEvent(new Event("focus")));await arrived;
 await click(p,"goal");await fill(p,"goal",1888);
 releaseRead();await p.locator("#cloudFormStatus").filter({hasText:"после закрытия формы"}).waitFor();
 assert.equal((await state(p)).goal,2425);assert.equal(await p.locator('dialog input[name=goal]').inputValue(),"1888");
 await click(p,"close");await p.waitForFunction(()=>db.goal===2450);
 await p.context().setOffline(true);await goal(p,1750);await p.locator("#error").filter({hasText:"Нет интернета"}).waitFor();
 assert.equal((await state(p)).goal,2450);await click(p,"close");await logout(p);assert.equal((await state(p)).goal,1750);
 await p.context().setOffline(false);console.log("PASS second device, stale write blocked, manual refresh, offline no false success, guest restored");
 const unverifiedB=await register(p,B);await request("update",{oobCode:await code(B,"VERIFY_EMAIL")});
 await authForm(p,"login",B);await loggedIn(p,B);
 assert.equal((await state(p)).goal,null);assert.equal((await state(p)).entries.length,0);
 await goal(p,1800);await saved(p);assert.equal(await guest(p),before);
 await cloudStatus(p,"Сохранено в облаке");
 await addFood(p,"base9",11);
 const pathB="diaries/"+unverifiedB.localId,userB=await signin(B);
 await denied(pathB,userA);await denied(pathA,userB);await denied(pathA,userB,"PATCH",{fields:payload});
 await denyWrite(userA,pathB,3);await denyWrite(userB,pathA,8);
 const revB=async()=>Number((await (await document(pathB,userB)).json()).fields.revision.integerValue);
 const same=await state(p);const rev=await revB();
 await click(p,"settings");await click(p,"auth:merge");await title(p,"Объединить дневники?");
 assert.match(await p.locator("dialog").textContent(),new RegExp(B));
 assert.match(await p.locator("dialog").textContent(),/записей — 1.*цель не меняется/);
 await click(p,"close");assert.deepEqual(await state(p),same);assert.equal(await revB(),rev);
 await click(p,"auth:merge");await submit(p);await saved(p);await cloudStatus(p,"Сохранено в облаке");
 const joined=await state(p);assert.equal(joined.goal,1800);assert.equal(joined.entries.length,2);
 assert.deepEqual(joined.entries[0],same.entries[0]);
 assert.deepEqual(joined.entries[1],JSON.parse(before).entries[0]);
 assert.deepEqual(joined.products,[guestProduct]);assert.deepEqual(joined.favorites,[guestProduct.id]);
 assert.equal(await guest(p),before);assert.equal(await revB(),rev+1);
 await click(p,"auth:merge");await p.locator("#toast").filter({hasText:"уже есть"}).waitFor();assert.equal(await revB(),rev+1);
 await click(p,"diary");
 if(!await p.locator('[data-act="edit:'+joined.entries[1].id+'"]').count())await click(p,"toggle:0");
 await click(p,"edit:"+joined.entries[1].id);
 await fill(p,"qty",222);await submit(p);await saved(p);
 await click(p,"settings");await click(p,"auth:merge");await p.locator("#toast").filter({hasText:"несовпадающие копии"}).waitFor();
 assert.equal((await state(p)).entries[1].qty,222);assert.equal(await revB(),rev+2);
 assert.equal(JSON.parse(await guest(p)).entries[0].qty,145);
 console.log("PASS explicit merge preview, cancellation, preserved A/guest and B entries, skipped duplicates, blocked mismatched IDs");
 await click(p,"settings");const download=p.waitForEvent("download");await click(p,"backup");
 const copy=JSON.parse(fs.readFileSync(await (await download).path()));assert.equal(copy.goal,1800);assert.equal(copy.entries.length,2);
 await p.reload();assert.equal((await state(p)).goal,1750);assert.equal(await guest(p),before);
 assert(!JSON.stringify(await p.evaluate(()=>[localStorage,sessionStorage])).includes(emailSuffix));
 console.log("PASS A/B/guest isolation, account-specific export, reload clears cloud session");
 await click(p,"settings");await click(p,"auth:login");await click(p,"auth:reset");await fill(p,"email",B);await submit(p);
 await title(p,"Проверь почту");await click(p,"close");
 await request("resetPassword",{oobCode:await code(B,"PASSWORD_RESET"),newPassword});
 await authForm(p,"login",B);await p.locator("#error").waitFor();await click(p,"close");
 await authForm(p,"login",B,newPassword);await loggedIn(p,B);assert.equal((await state(p)).goal,1800);
 await logout(p);assert.deepEqual(errors,[]);
 console.log("PASS password reset, old password rejected, new accepted; no page exceptions or non-local API requests");
 const remembered=p=>p.evaluate(k=>localStorage.getItem(k),rememberKey);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"racion-browser-profile-"));profiles.add(dir);
 let c=await profile(dir),pA=await tab(c);
 await pA.waitForFunction(()=>navigator.serviceWorker.controller);
 await goal(pA,2777);await saved(pA);
 await authForm(pA,"login",A,password,true);await loggedIn(pA,A);
 assert.equal(await remembered(pA),"1");assert.equal((await state(pA)).goal,2450);
 let releaseConfig;
 configHold=new Promise(resolve=>{releaseConfig=resolve;});
 await pA.reload({waitUntil:"domcontentloaded"});
 await pA.locator("#authRestore").getByRole("heading",{name:"Восстанавливаем вход…",exact:true}).waitFor();
 assert.equal(await pA.locator(".hero").count(),0);
 assert(await pA.evaluate(()=>["nav","#top",".brand","#update"].every(sel=>document.querySelector(sel).inert)));
 await pA.evaluate(()=>document.querySelector('.brand').click());
 assert.equal(await pA.locator(".hero").count(),0);
 releaseConfig();configHold=null;await loggedIn(pA,A);assert.equal((await state(pA)).goal,2450);
 await c.close();contexts.delete(c);
 c=await profile(dir);pA=await tab(c);await loggedIn(pA,A);
 assert.equal((await state(pA)).goal,2450);
 assert(!JSON.stringify(await pA.evaluate(()=>[localStorage,sessionStorage])).includes(emailSuffix));
 console.log("PASS default login restores exact account after reload and a real browser profile restart; startup hides and disables guest UI");
 configHold=new Promise(resolve=>{releaseConfig=resolve;});
 await pA.reload({waitUntil:"domcontentloaded"});
 await pA.locator("#authRestore").getByRole("heading",{name:"Не удалось восстановить вход",exact:true}).waitFor({timeout:15000});
 assert.equal(await pA.locator(".hero").count(),0);
 releaseConfig();configHold=null;
 await click(pA,"auth:restore");await loggedIn(pA,A);
 console.log("PASS unanswered restoration times out and can be retried, without rendering guest data or clearing valid opt-in");
 const independent=await page();assert.equal(await remembered(independent),null);
 await authForm(independent,"login",B,newPassword,true);await loggedIn(independent,B);
 assert.equal((await state(independent)).goal,1800);
 await pA.waitForFunction(()=>navigator.serviceWorker.controller);
 await c.setOffline(true);await pA.reload({waitUntil:"domcontentloaded"});
 await pA.locator("#authRestore").getByRole("heading",{name:"Нет интернета",exact:true}).waitFor();
 assert.equal(await pA.locator(".hero").count(),0);
 await c.setOffline(false);await loggedIn(pA,A);
 await c.setOffline(true);await pA.reload({waitUntil:"domcontentloaded"});
 await pA.locator("#authRestore").getByRole("heading",{name:"Нет интернета",exact:true}).waitFor();
 await click(pA,"auth:guest");assert.equal((await state(pA)).goal,2777);
 await click(pA,"goal");await fill(pA,"goal",2788);
 await c.setOffline(false);assert.equal(await pA.locator('dialog input[name=goal]').inputValue(),"2788");
 assert.equal(await pA.locator("#cloudMode").count(),0);
 await submit(pA);await saved(pA);assert.equal((await state(pA)).goal,2788);
 await click(pA,"settings");await click(pA,"auth:restore");await loggedIn(pA,A);
 assert.equal((await state(pA)).goal,2450);
 console.log("PASS offline startup waits; reconnect resumes A unless guest chosen, and never interrupts a guest form");
 const sibling=await tab(c);await loggedIn(sibling,A);
 await click(pA,"goal");await fill(pA,"goal",1991);
 await logout(sibling);
 await pA.locator("#authRestore").getByRole("heading",{name:"Вход изменился",exact:true}).waitFor();
 assert.equal(await pA.locator("dialog input[name=goal]").count(),0);
 await authForm(sibling,"login",B,newPassword,true);await loggedIn(sibling,B);
 assert.equal(await pA.locator("#cloudMode").count(),0);
 await click(pA,"auth:guest");await click(pA,"settings");await click(pA,"auth:restore");await loggedIn(pA,B);
 assert.equal((await state(pA)).goal,1800);
 await logout(pA);assert.equal(await remembered(pA),null);
 await pA.reload();assert.equal((await state(pA)).goal,2788);
 assert.equal(await pA.locator("#cloudMode").count(),0);
 await independent.reload();await loggedIn(independent,B);
 assert.equal((await state(independent)).goal,1800);
 console.log("PASS logout in the same profile scrubs old account forms, never auto-exposes B, and doesn't affect the independent device");
 const deniedCtx=await prepare(await browser.newContext({serviceWorkers:"block"}));
 await deniedCtx.addInitScript(key=>{
  const orig=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException("Test blocked flag","QuotaExceededError");return orig.call(this,k,v);};
 },rememberKey);
 const fallback=await tab(deniedCtx);
 await authForm(fallback,"login",A,password,true);await loggedIn(fallback,A);
 await fallback.locator("#toast").filter({hasText:"Вход временный"}).waitFor();
 assert.equal(await remembered(fallback),null);await fallback.reload();
 assert.equal(await fallback.locator("#cloudMode").count(),0);
 const noIDB=await prepare(await browser.newContext({serviceWorkers:"block"}));
 await noIDB.addInitScript(()=>{
  IDBFactory.prototype.open=function(){throw new DOMException("Test blocked IndexedDB","SecurityError");};
 });
 const fallback2=await tab(noIDB);await authForm(fallback2,"login",A,password,true);await loggedIn(fallback2,A);
 await fallback2.locator("#toast").filter({hasText:"Вход временный"}).waitFor();
 assert.equal(await remembered(fallback2),null);await fallback2.reload();
 assert.equal(await fallback2.locator("#cloudMode").count(),0);
 assert.deepEqual(errors,[]);
 console.log("PASS shared-device opt-out and storage failures do not persist a login; rollback works with blocked flag or missing IndexedDB");
 const quotaPage=await page();await authForm(quotaPage,"login",A);await loggedIn(quotaPage,A);
 const original=await state(quotaPage);
 const quotaBefore=(await (await document(pathA,await signin(A))).json()).fields;
 const tooLarge=Buffer.from(JSON.stringify({version:1,goal:2200,products:[],favorites:[],
  entries:Array.from({length:7500},(_,i)=>({id:"ularge"+i.toString(36),day:"2026-01-01",meal:i%4,qty:200,
   name:"Синтетический продукт для проверки объёма резервной копии",unit:"g",k:120,p:15,f:4,c:6,estimated:false}))}));
 assert(tooLarge.length>900000&&tooLarge.length<10000000);
 await click(quotaPage,"settings");
 await quotaPage.locator('#import').setInputFiles({name:"synthetic-large-backup.json",mimeType:"application/json",buffer:tooLarge});
 await title(quotaPage,"Восстановить копию?");
 await quotaPage.getByRole("button",{name:"Заменить данные",exact:true}).click();
 await quotaPage.locator("#error,#toast").filter({hasText:"Слишком большой дневник для облака"}).first().waitFor();
 assert.deepEqual(await state(quotaPage),original);
 const quotaAfter=(await (await document(pathA,await signin(A))).json()).fields;
 assert.deepEqual(quotaAfter,quotaBefore);
 console.log("PASS oversized cloud restore fails explicitly; open snapshot and stored revision remain unchanged");
 if(previousRoot){
  servingRoot=previousRoot;
  const oldDir=fs.mkdtempSync(path.join(os.tmpdir(),"racion-browser-upgrade-"));profiles.add(oldDir);
  const oldContext=await profile(oldDir),oldPage=await tab(oldContext);
  await oldPage.waitForFunction(()=>navigator.serviceWorker.controller);
  await goal(oldPage,2123);await saved(oldPage);
  await click(oldPage,"settings");await click(oldPage,"auth:login");
  await fill(oldPage,"email",A);await fill(oldPage,"password",password);
  const oldChoice=oldPage.locator('dialog input[name=remember]');
  assert.equal(await oldChoice.isChecked(),false);await oldChoice.check();
  await submit(oldPage);await loggedIn(oldPage,A);
  const beforeUpgrade=await state(oldPage);
  assert.equal(await remembered(oldPage),"1");
  servingRoot=root;
  await oldPage.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();await registration.update();});
  const update=oldPage.getByRole("button",{name:"Обновить «Рацион»",exact:true});
  await update.waitFor();await update.click();
  await oldPage.waitForFunction(async()=> (await (await caches.open("racion-shell:"+new URL("./",location.href).href+":9")).match("cloud.js"))?.ok);
  await loggedIn(oldPage,A);assert.deepEqual(await state(oldPage),beforeUpgrade);
  assert.equal(await remembered(oldPage),"1");
  assert.equal(JSON.parse(await guest(oldPage)).goal,2123);
  assert.equal(await oldPage.locator("#update").isVisible(),false);
  await oldContext.close();contexts.delete(oldContext);
  console.log("PASS update v8→v9 via service worker retains exact remembered account, cloud diary and guest data");
 }
 const removed=await request("signInWithPassword",{email:B,password:newPassword,returnSecureToken:true});
 await request("delete",{idToken:removed.idToken}); // Isolated synthetic Auth Emulator account only.
 await independent.reload();
 await independent.locator("#authRestore").getByRole("heading",{name:"Сохранённый вход завершился",exact:true}).waitFor({timeout:15000});
 assert.equal(await remembered(independent),null);
 assert.equal(await independent.locator("#cloudMode").count(),0);
 assert.equal(await independent.locator(".hero").count(),0);
 console.log("PASS server-invalidated remembered account does not open a stale cloud diary");
})().catch(async err=>{console.error(err.stack||err.message);if(errors.length)console.error(errors);
 for(const ctx of contexts)for(const tab of ctx.pages())if(!tab.isClosed())console.error(await tab.evaluate(()=>[document.querySelector("#error")?.textContent,document.querySelector("#toast")?.textContent,document.querySelector("#authRestore")?.textContent]).catch(()=>null));
 process.exitCode=1;})
 .finally(async()=>{
  for(const ctx of contexts)await ctx.close().catch(()=>{});
  if(browser)await browser.close();
  for(const dir of profiles)fs.rmSync(dir,{recursive:true,force:true});
  server.close();
 });
