"use strict";
const D = Diary, $ = s=>document.querySelector(s), main=$("#main"), sheet=$("#sheet");
let disposeBarcode = null;
const paths = {
  barcode:"M3 5v14m4-14v14m4-14v14m5-14v14m5-14v14",
  diary:"M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 3v18m4-13h5m-5 4h3",
  stats:"M4 20v-7m8 7V4m8 16V9", plus:"M12 5v14M5 12h14",
  products:"M3 9h18l-2 10q0 2-2 2H7q-2 0-2-2L3 9ZM6 9l4-6m8 6-4-6M9 13v4m6-4v4",
  settings:"M3 6h3m4 0h11M3 12h11m4 0h3M3 18h3m4 0h11M6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  left:"M15 5l-7 7 7 7",right:"M9 5l7 7-7 7",down:"M6 9l6 6 6-6",close:"M6 6l12 12M6 18 18 6",
  calendar:"M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-14 5h3m4 0h3",
  repeat:"M20 6H8a5 5 0 0 0-5 5m13-9 4 4-4 4M4 18h12a5 5 0 0 0 5-5M8 14l-4 4 4 4",
  edit:"M3 21l4-1L21 6l-3-3L4 17zM14 7l3 3",
  star:"M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
  search:"M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5",
  trash:"M3 6h18M5 6l1 14 12 0 1-14m-10 0V3h6v3m-5 4v6m4-6v6",
  download:"M4 16v4h16v-4M7 10l5 5 5-5m-5 5V3",
  upload:"M4 16v4h16v-4M7 9l5-5 5 5m-5-5v12",
  install:"M10 21H6V3h12v8m-8-4h4m-1 10h8m-4-4v8",
  tick:"M5 12l4 4L19 6",info:"M12 11v5m0-8v.02M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  sound:"M3 9h4l5-4v14l-5-4H3zm12 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10",
  mute:"M3 9h4l5-4v14l-5-4H3zm12 1 5 5m0-5-5 5",
  recent:"M3 12a9 9 0 1 1 2.64 6.36M3 7v5h5m4-5v5l3 2"
};
const icon=(i,n=22,fill=false)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(i==='stats'?3.4:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>';
const food = [
  '<path fill="#fff5df" d="M5 36C0 23 9 19 17 15c9-7 17-11 24-5 9 6 2 14 4 22 1 11-13 14-21 13Q9 45 5 36Z"/><circle cx="24" cy="27" r="11" fill="#ffb629"/><path d="M17 27q1-6 6-7" fill="none" stroke="#fff4b1" stroke-width="3"/><path stroke="#473a2d" stroke-width="2.3" stroke-linecap="round" d="M36 13h.2m4 5h.2M12 32h.2m19 5h.2m-5-6h.2"/>',
  '<path fill="#99d779" d="M9 30C2 25 6 16 11 18c-2-7 7-13 12-6 4-10 13-6 14 0 8-3 12 6 7 12l-1 9H12z"/><path fill="#478655" d="M12 15q12 4 15 15-1-12 13-16-3 17-11 20z"/><circle cx="36" cy="23" r="7" fill="#ff6850"/><path fill="#f3a941" d="M6 27c1-10 17-13 22-4l4 8H8z"/><path stroke="#b65a25" stroke-width="2.5" d="m9 26 4-5m1 8 8-9m-1 10 5-6"/><path fill="#ebe4cf" d="M3 28h46q-1 15-17 17H20Q5 42 3 28Z"/><path fill="#c6bda8" d="M4 31h44l-1 3H5z"/>',
  '<path fill="#fac977" d="M21 21q5-13 14-14 9-2 12 6c2 6-4 11-2 20 1 7-9 11-17 6L6 37q-8-13 15-16Z"/><path fill="#ed755c" d="M18 21c7-4 4-12 16-15 12-3 15 5 12 12-8 16 5 16-12 17-12 0-17-4-27-1-6-6 1-11 11-13Z"/><path d="M11 23q0 5 8 9m2-12c0 3 3 10 8 13m-2-22q-2 17 11 23M35 6q-3 11 8 17" stroke="#ffcaad" stroke-width="3" fill="none"/><path fill="#70bb73" d="M6 14q10-2 10 5-9 1-10-5Zm14-2q2-9 9-8-2 6-9 8Zm12 32q10-9 16-3-6 8-16 3Z"/>',
  '<path fill="#704832" d="M22 18Q29 6 21 3q-8 1 1 15Z"/><path fill="#9ad970" d="M25 14Q27 3 41 5q-4 12-16 9Z"/><path fill="#ef4543" d="M25 17Q9 7 6 24c-1 10 7 25 16 22 3-1 5-2 8-1 10 3 17-14 16-21-1-10-12-13-21-7Z"/><path fill="#ff6254" d="M26 17Q9 7 6 24c-1 7 3 16 8 20 19 1 27-9 28-25-3-6-11-5-16-2Z"/><path d="M12 27q0-6 5-7" stroke-width="3.5" stroke-linecap="round" fill="none" stroke="#ffbb99"/>'
];
const btn=(a,html,cls="",label="",attrs="")=>'<button type="button" class="'+cls+'" data-act="'+a+'"'+(label?' aria-label="'+label+'"':'')+(attrs?' '+attrs:'')+'>'+html+'</button>';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(n,d=2)=>n.toLocaleString("ru-RU",{maximumFractionDigits:d});
const kcal=n=>n>0&&n<.5?'&lt;1':fmt(n,0);
const names=["Белки","Жиры","Углеводы"];
const today=()=>D.dateKey();
const dateText=k=>!D.validDay(k)?'Дата вне диапазона':D.asDate(k).toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'long',year:k.slice(0,4)!==today().slice(0,4)?'numeric':undefined});
const week=D.week;
const byDay=k=>db.entries.filter(x=>x.day===k);
const progressStorage=()=>localStorage;
const progressState=()=>RacionProgress.read(RacionCloud.current(),progressStorage);
let db=D.fresh(), day=today(), tab='diary', opened=new Set(), persisted=null, storageState='ok', externalChange=false;
function warning(text=''){
  $("#warning").hidden=!text;
  $("#warning").textContent=text;
}
function readLocal(){
  try { persisted=localStorage.getItem(D.key); }
  catch {
    storageState='denied';warning("Нет доступа к памяти браузера. Записи не будут сохранены. Разреши хранение данных и перезагрузи страницу.");return;
  }
  try {
    db=persisted===null?D.fresh():D.validate(JSON.parse(persisted));
    storageState='ok';externalChange=false;warning();
  } catch {
    storageState='corrupt';warning("Не удалось прочитать дневник. Исходные данные не изменены. В настройках можно скачать исходный файл или восстановить исправную копию.");
  }
}
readLocal();
function switchDiary(next){
  // Never reuse a previous user's in-memory values when storage is corrupt or unavailable.
  db=next||D.fresh();persisted=null;externalChange=false;storageState='ok';warning();
  if(!next)readLocal();
  day=today();opened.clear();query='';filter='all';pickMeal=0;tab='diary';
  sheet.close();sheet.replaceChildren();$('#import').value='';render();window.scrollTo(0,0);
}
function replaceCloudDiary(next){
  db=next;render();
}
const gaugeMarks=Array.from({length:31},(_,i)=>
  '<path transform="rotate('+(-135+9*i)+' 76 72)" d="M76 10v'+(i%5===0?7:4)+'"/>').join('');
function gauge(progress){
  const reached=progress!==null&&progress>=1;
  const level=progress===null?null:reached?100:Math.min(99,Math.round(Math.max(0,progress)*100));
  const status=level===null?'Цель не задана':reached?'Цель достигнута':level+'% от цели';
  const arc='M42.06 105.94a48 48 0 1 1 67.88 0';
  return '<div class="meter" role="img" aria-label="'+status+'"><div class="meter-orbit"></div><svg class="gauge" aria-hidden="true" viewBox="0 0 152 130" fill="none">'+
    '<g class="meter-ticks" stroke-width="1.5" stroke-linecap="round">'+gaugeMarks+'</g>'+
    '<path class="meter-track" d="'+arc+'" stroke-width="7" stroke-linecap="round" fill="none"/>'+
    (level?'<path class="meter-fill" d="'+arc+'" pathLength="100" stroke-dasharray="'+level+' 100" stroke-width="7" stroke-linecap="round" fill="none"/>':'')+
    (level===null?'<path class="meter-flame" transform="translate(63 53) scale(1.13)" d="M13 1C13.5 6 7 7.5 7.5 13c-1.6-.7-2.1-2-2.3-3.8C-1 18 7.2 23 10.8 22c-4-3.3.8-6 1.4-9 2.4 3.8 5.2 5.5 1.8 9C24 19 21 7 13 1Z"/>':'')+
    '</svg><div class="meter-face" aria-hidden="true">'+(level===null?'<small>без цели</small>':reached?icon('tick',25)+'<small>цель достигнута</small>':'<b>'+level+'<span>%</span></b><small>от цели</small>')+'</div></div>';
}
function nutrients(t) {
  return '<div class="macros">'+D.macros.map((m,i)=>{
    const val=t.missing[m]===t.length&&t.length?'—':(t.missing[m]?'≥'+fmt(Math.floor(Math.round(t[m]*1e6)/100000)/10,1):fmt(t[m],1))+' г';
    return '<div><small>'+names[i]+'</small><b>'+val+'</b></div>';
  }).join('')+'</div>'+(D.macros.some(m=>t.missing[m])?'<small class="note">— нет данных · ≥ учтены не все продукты</small>':'');
}
function titleDate(){
  return '<div class="date">'+btn('shift:-1',icon('left'),'round','Предыдущий день',day===D.minDay?'disabled':'')+btn('date',(day===today()?'Сегодня, ':'')+dateText(day)+icon('down',16),'datebutton')+btn('shift:1',icon('right'),'round','Следующий день',day===D.maxDay?'disabled':'')+'</div>';
}
function journal(){
  const list=byDay(day), t=D.sum(list), goal=db.goal===null?"Задать цель":"Цель · "+fmt(db.goal)+" ккал";
  return '<section>'+titleDate()+'<div class="week">'+week(day).map((k,i)=>btn("day:"+k,'<small>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+'</small><b>'+Number(k.slice(-2))+'</b>',(day===k?'active ':'')+(byDay(k).length?'marked':''),dateText(k),!D.validDay(k)?'disabled':day===k?'aria-current="date"':'')).join("")+'</div>'+
    '<article class="hero"><div class="energy"><div><strong><i aria-hidden="true"></i> Энергия за день'+(t.estimated?' ≈':'')+'</strong><h1>'+kcal(t.k)+' <span>ккал</span></h1>'+btn("goal",goal+icon("edit",13),"goal")+'</div>'+gauge(db.goal===null?null:t.k/db.goal)+'</div>'+nutrients(t)+'</article>'+
    RacionProgress.remaining(t,db.goal,progressState().data.protein,kcal,btn)+'</section>'+
    '<section class="meals"><div class="row"><h2>Приёмы пищи</h2><div class="mealset-actions">'+btn('mealsets','Наборы','link')+btn('copy',icon('repeat',17)+' Повторить','link')+'</div></div>'+
    quickMealSets()+
    D.meals.map((name,i)=>{
      const items=list.filter(x=>x.meal===i), active=items.length>0;
      const label=active?(items.some(x=>x.estimated)?"≈ ":"")+kcal(D.sum(items).k)+' ккал':'Нет записей';
      return '<article class="meal"><div class="row">'+btn((active?'toggle:':'add:')+i,'<svg aria-hidden="true" width="46" height="46" viewBox="0 0 52 52">'+food[i]+'</svg><div><b>'+name+'</b><small>'+label+'</small></div>'+(active?icon(opened.has(i)?'down':'right',16):''),'mealname','',active?'aria-expanded="'+opened.has(i)+'"':'')+btn('add:'+i,icon('plus',23),'round','Добавить: '+name)+'</div>'+
      (opened.has(i)&&active?items.map(x=>btn('edit:'+x.id,'<span>'+esc(x.name)+'<small>'+fmt(x.qty)+' '+D.unitLabels[x.unit]+'</small></span><b>'+(x.estimated?'≈ ':'')+kcal(D.sum([x]).k)+' ккал</b>'+icon('edit',16),'entry')).join('')+
        btn('mealset-save:'+i,icon('plus',15)+' Сохранить набор','mealset-save'):'')+'</article>';
    }).join('')+'</section>';
}
const navItems=[['diary','Дневник'],['stats','Итоги'],['plus','Добавить'],['products','Продукты'],['settings','Настройки']];
const navOrder=route=>navItems.findIndex(x=>x[0]===route);
function render(){
  const nav=$('nav');
  const gated=RacionCloud.blocked();
  nav.inert=gated;$('#top').inert=gated;$('.brand').inert=gated;$('#update').inert=gated;
  if(gated){
    $("#warning").hidden=true;
    main.className='auth-restore';main.innerHTML=RacionCloud.gateContent();RacionCloud.drawStatus();return;
  }
  if(!nav.hasChildNodes()){
    nav.innerHTML='<i class="nav-segment" aria-hidden="true"></i>'+
      navItems.map(([i,n])=>btn(i,icon(i,i==='plus'?30:22)+'<span>'+n+'</span>',i,n)).join('');
  }
  nav.style.setProperty('--nav-index',String(navOrder(tab)));
  for(const button of nav.querySelectorAll('button')){
    const active=button.dataset.act===tab;
    button.classList.toggle('current',active);
    if(active)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  if(!$('#top').hasChildNodes())$('#top').innerHTML=btn("date",icon("calendar",20),"round","Выбрать дату");
  main.className=tab;
  main.innerHTML=tab==='diary'?journal():tab==='products'?catalog():tab==='stats'?stats():settings();
  RacionCloud.draw();
}

let promptInstall=null, filter='all', query='', pickMeal=0, toastId, toastTurn=0;
const catalogAll=()=>[...db.products,...D.base];
const findFood=id=>catalogAll().find(x=>x.id===id);
const input=(name,value='',extra='')=>'<input type="text" name="'+name+'" value="'+esc(value??'')+'" '+extra+'>';
const numberInput=(name,value,ph='')=>input(name,value,'inputmode="decimal" autocomplete="off" maxlength="12" placeholder="'+ph+'"');
const option=(v,text,selected)=>'<option value="'+v+'"'+(selected?' selected':'')+'>'+text+'</option>';
const dateInput=(value)=>'<input type="date" name="day" required min="1900-01-01" max="9999-12-31" value="'+value+'">';
const submit=label=>'<button type="submit" class="primary">'+label+'</button>';
const normalize=s=>s.toLowerCase().replaceAll("ё","е").trim();
function hideToast(){
  toastTurn++;clearTimeout(toastId);$('#toast').hidden=true;
}
function tell(message,success=false){
  const area=sheet.open?$('#error'):$('#toast');
  if(sheet.open){area.hidden=false;area.textContent=message;area.scrollIntoView({block:'nearest'});return;}
  area.hidden=false;
  area.className=success?'is-success':'';
  area.innerHTML='<span class="toast-mark">'+icon(success?'tick':'info',17)+'</span><span>'+esc(message)+'</span>';
  Polish.animate(area,'toast');
  clearTimeout(toastId);
  const token=++toastTurn;
  toastId=setTimeout(()=>{
    const exit=Polish.animate(area,'toast-out');
    if(!exit){if(token===toastTurn)area.hidden=true;return;}
    const done=()=>{if(token===toastTurn)area.hidden=true;};
    exit.finished.then(done,done);
  },3000);
}
function modal(title,body,save,back=''){
  disposeBarcode?.();disposeBarcode=null;
  hideToast();
  sheet.innerHTML='<div class="row heading">'+(back?btn(back,icon("left"),"round","Назад"):'')+
    '<h2 id="sheetTitle" tabindex="-1">'+title+'</h2>'+btn('close',icon('close'),'round','Закрыть')+'</div>'+
    '<form>'+body+(RacionCloud.current()?'<p id="cloudFormStatus" class="hint" role="status"></p>':'')+'<p id="error" role="alert" hidden></p></form>';
  RacionCloud.drawStatus();
  const form=sheet.querySelector('form');
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!save || form.dataset.busy||sheet.dataset.closing)return;
    Polish.unlock();
    const run=e.submitter||form.querySelector('button[type="submit"]');
    const data=Object.fromEntries(new FormData(form));
    form.dataset.busy='1';if(run)run.disabled=true;
    try{await save(data);}catch(err){tell(err.message);}
    finally{delete form.dataset.busy;if(run)run.disabled=false;}
  };
  sheet.scrollTop=0;Polish.openSheet(sheet,form);return form;
}
function confirmAction(title,text,label,fn) {
  modal(title,'<p>'+esc(text)+'</p>'+submit(label)+btn('close','Отмена','secondary'),fn);
}
async function commit(changes,notice,after=()=>{},options={}){
  const recovery=options.recovery===true && storageState==='corrupt';
  if(storageState!=='ok'&&!recovery){
    tell("Записи не изменены. Проверь доступ к памяти браузера или восстанови копию в настройках.");return false;
  }
  const expected=persisted;
  try {
    const next=D.validate({...db,...changes});
    const session=RacionCloud.current();
    if(session){
      await RacionCloud.save(next);
      if(session!==RacionCloud.current())return false;
      db=next;
    }else{
    const save=()=>{
      // navigator.locks can resume a guest action after a sign-in has already started.
      if(RacionCloud.current()||RacionCloud.busy())throw new Error('Режим дневника изменился. Гостевая запись не сохранена.');
      let current;
      try{current=localStorage.getItem(D.key);}
      catch{throw new Error('Нет доступа к памяти браузера. Записи не изменены.');}
      if(current!==expected){
        externalChange=true;
        throw new Error('Данные изменились в другой вкладке. Закрой это окно и повтори действие. Запись не сохранена.');
      }
      const raw=JSON.stringify(next);
      try{localStorage.setItem(D.key,raw);}
      catch{throw new Error('Не удалось сохранить. Проверь место и доступ к памяти браузера. Записи не изменены.');}
      persisted=raw;db=next;storageState='ok';externalChange=false;warning();
    };
    if(navigator.locks){await navigator.locks.request(D.key,save);}else{save();}
    }
  }catch(err){tell(err.message);return false;}
  after();if(options.stay)return true;sheet.close();render();
  if(notice){
    tell(notice,true);Polish.sound('confirm');
    Polish.animate($('.hero'),'confirm');
  }
  return true;
}
addEventListener('storage',e=>{
  if(e.storageArea===localStorage&&e.key?.startsWith(RacionMealSets.prefix)){
    if(!sheet.open&&tab==='diary'){
      try{if(e.key===RacionMealSets.scope(RacionCloud.current()))render();}catch{}
    }
    return;
  }
  if(e.storageArea===localStorage&&e.key?.startsWith(RacionProgress.prefix)){
    if(e.key===progressState().key&&!sheet.open)render();
    return;
  }
  if(RacionCloud.current())return;
  if(e.storageArea!==localStorage || (e.key!==D.key&&e.key!==null))return;
  if(sheet.open){externalChange=true;return;}
  readLocal();render();
});
sheet.addEventListener('cancel',e=>{e.preventDefault();Polish.closeSheet(sheet);});
sheet.addEventListener('close',()=>{
  if(!RacionCloud.current()&&externalChange){readLocal();render();}
  if(!sheet.open){sheet.replaceChildren();Polish.restoreFocus(sheet);}
  RacionCloud.afterDialog();
});
function navigate(to){
  const changing=to!==tab, direction=navOrder(to)-navOrder(tab);
  sheet.close();tab=to;query='';filter='all';render();window.scrollTo(0,0);
  if(changing){
    Polish.animate(main,'route',direction);
    Polish.sound('route');
  }
}
function setDay(k){
  if(!D.validDay(k)){tell('Проверь дату.');return;}
  const wasDay=day,wasDiary=tab==='diary';
  day=k;opened.clear();navigate('diary');
  if(wasDiary&&wasDay!==day)Polish.animate($('.hero'),'day',day>wasDay?1:-1);
}
function pickDate(){
  modal('Дата дневника','<label>Выбери день'+dateInput(day)+'</label>'+submit("Открыть")+btn("home","Сегодня","secondary"),v=>setDay(v.day));
}
function goalForm(){
  modal('Цель на день','<label>Калории, ккал'+numberInput('goal',db.goal,'Без цели')+'</label>'+
    '<p>Необязательно. Эта цель отображается для всех дней. Оставь поле пустым, чтобы убрать цель.</p>'+submit('Сохранить'),
    v=>commit({goal:v.goal.trim()?D.parse(v.goal):null},'Цель обновлена'));
}
function proteinLabel(){
  const {ok,data}=progressState();
  return !ok?"Недоступна":data.protein===null?"Не задана":fmt(data.protein)+" г";
}
function finishProgress(snapshot,next,notice){
  const save=()=>{
    if(RacionCloud.busy())throw new Error('Режим дневника меняется. Попробуй снова.');
    RacionProgress.write(snapshot,next,RacionCloud.current(),progressStorage);
  };
  return (navigator.locks?navigator.locks.request("racion-progress-write",save):Promise.resolve().then(save)).then(()=>{
    sheet.close();render();tell(notice,true);
  });
}
function proteinForm(){
  const snapshot=progressState();
  if(!snapshot.ok)return tell('Локальные данные прогресса недоступны.');
  modal('Цель по белку','<label>Белки, г в день'+numberInput('protein',snapshot.data.protein,'Без цели')+'</label>'+
    '<p class="hint">Необязательно. Цель сохраняется только в этом браузере для открытого дневника, не синхронизируется и не входит в копию дневника. Оставь поле пустым, чтобы убрать цель.</p>'+submit('Сохранить'),v=>{
      const protein=v.protein.trim()?D.parse(v.protein):null;
      if(protein!==null&&!(protein>0&&protein<=9999))throw new Error('Укажи цель числом больше нуля. Достаточно двух знаков после запятой.');
      return finishProgress(snapshot,{...snapshot.data,protein},'Цель по белку обновлена');
    });
}
function weightForm(selected){
  const snapshot=progressState();
  if(!snapshot.ok)return tell('Локальные данные прогресса недоступны.');
  const date=D.validDay(selected)&&selected<=today()?selected:today(), find=k=>snapshot.data.weight.find(x=>x.day===k);
  const form=modal('Записать вес','<label>Дата'+dateInput(date)+'</label>'+
    '<label>Вес, кг'+numberInput('kg',find(date)?.kg,'Например, 84,2')+'</label>'+
    '<p class="hint">Одна запись за день. Вес сохраняется только в этом браузере для открытого дневника, не синхронизируется и не входит в копию дневника.</p>'+
    submit('Сохранить')+(find(date)?btn('weight-remove:'+date,'Удалить запись за эту дату','danger'):''),
    v=>{
      if(!D.validDay(v.day)||v.day>today())throw new Error('Выбери сегодняшнюю или прошедшую дату.');
      const kg=D.parse(v.kg);
      if(!(kg>0&&kg<=999))throw new Error('Укажи вес числом больше нуля в килограммах. Достаточно двух знаков после запятой.');
      return finishProgress(snapshot,{...snapshot.data,weight:[...snapshot.data.weight.filter(x=>x.day!==v.day),{day:v.day,kg}]},'Вес записан');
    });
  form.elements.day.max=today();
  form.elements.day.addEventListener('change',()=>{
    const k=form.elements.day.value;
    form.elements.kg.value=find(k)?.kg??'';
    const remove=form.querySelector('[data-act^="weight-remove:"]');
    if(remove){remove.hidden=!find(k);remove.dataset.act='weight-remove:'+k;}
  });
}
function removeWeight(k){
  const snapshot=progressState();
  if(!snapshot.ok||!snapshot.data.weight.some(x=>x.day===k))return tell('Запись уже недоступна.');
  confirmAction('Удалить запись веса?','Будет удалено только местное измерение за '+dateText(k)+'.','Удалить',
    ()=>finishProgress(snapshot,{...snapshot.data,weight:snapshot.data.weight.filter(x=>x.day!==k)},'Запись удалена'));
}
function quickMealSets(){
  try{
    const session=RacionCloud.current();
    const sets=RacionMealSets.read(()=>localStorage,RacionMealSets.scope(session)).data.slice(0,2);
    return sets.length?'<div class="mealset-quick" aria-label="Быстрый повтор набора">'+sets.map(set=>
      btn('mealset-repeat:'+set.id,icon('recent',17)+'<span>'+esc(set.name)+'</span>','mealset-chip')).join('')+'</div>':'';
  }catch{return '';}
}
function mealSetAction(action,arg){
  try{
    const controller=RacionMealSets.start({
      session:RacionCloud.current(), current:RacionCloud.current, busy:RacionCloud.busy,
      storage:()=>localStorage, lock:navigator.locks?(key,run)=>navigator.locks.request(key,run):null,
      day, modal, btn, icon, esc, fmt, input, numberInput, dateInput, option, nutrients, submit,
      finish(message){sheet.close();render();tell(message,true);Polish.sound('confirm');},
      write(entries,targetDay,targetMeal){
        return commit({entries:[...db.entries,...entries]},'Набор добавлен',()=>{
          tab='diary';if(day!==targetDay)opened.clear();day=targetDay;opened.add(targetMeal);window.scrollTo(0,0);
        });
      }
    });
    if(action==='mealsets')controller.show();
    else if(action==='mealset-save'){const meal=Number(arg);controller.capture(byDay(day).filter(x=>x.meal===meal),meal);}
    else if(action==='mealset-repeat')controller.edit(arg);
    else if(action==='mealset-remove')controller.remove(arg);
  }catch(err){tell(err.message);}
}
function copyDay(){
  const form=modal('Повторить день','<label>Взять записи за'+dateInput(day===D.minDay?D.shift(day,1):D.shift(day,-1))+'</label><p id="copyLabel"></p>'+submit('Копировать'),v=>{
    const from=byDay(v.day);
    if(!from.length||!D.validDay(v.day)||v.day===day)return tell('Выбери другой день с записями.');
    const copies=from.map(x=>({...x,id:D.id(),day}));
    return commit({entries:[...db.entries,...copies]},'Записи добавлены');
  });
  const sync=()=>{
    const k=form.elements.day.value, records=byDay(k), valid=k!==day && records.length>0;
    $('#copyLabel').textContent=valid?'Добавится за '+dateText(day)+': '+records.length+' зап. на '+Math.round(D.sum(records).k)+' ккал. Текущие записи сохранятся.':k===day?'Выбери другой день.':'За этот день нет записей. Выбери другую дату.';
    form.querySelector('button[type=submit]').disabled=!valid;
  };
  form.oninput=sync;sync();
}
function catalog(picking=false){
  return '<div class="library">'+(picking?'':'<div class="row"><h2>Продукты</h2><div class="recipe-actions">'+btn("recipe:catalog",icon("products",17)+" Рецепт","link")+btn("new",icon("plus",18)+" Продукт","link")+'</div></div>')+
    '<label class="search">'+icon('search')+input('search',query,'placeholder="Найти продукт" aria-label="Поиск продуктов" maxlength="64" autocomplete="off"')+'</label>'+
    '<div class="filters">'+[['all','Все'],['star','Избранное'],['mine','Свои']].map(([i,n])=>btn('filter:'+i,n,i===filter?'selected':'')).join('')+'</div>'+
    (picking?'<div class="add-shortcuts add-shortcuts-v5">'+btn('barcode',icon('barcode',18)+' Штрихкод','secondary scan-button')+btn('manual',icon('plus',18)+' С упаковки','secondary','Ввести с упаковки')+btn("recipe:meal",icon("products",18)+" Рецепт","secondary")+'</div>':'')+
    '<p class="hint">≈ Справочные значения. Если на упаковке другие цифры, укажи их при добавлении.</p><div id="foods">'+foodList(picking)+'</div></div>';
}
function foodList(picking) {
  const tokens=normalize(query).split(/\s+/);
  const items=catalogAll().filter(x=>(filter==='all'||filter==='star'&&db.favorites.includes(x.id)||filter==='mine'&&x.id.startsWith('u'))&&tokens.every(s=>normalize(x.name).includes(s)));
  return (picking&&!query.trim()&&filter==='all'?recentFoods():'')+(items.map(x=>{
    const custom=x.id.startsWith('u'),star=db.favorites.includes(x.id);
    return '<div class="row item">'+btn('fav:'+x.id,icon('star',21,star),star?'fav selected':'fav',star?'Убрать из избранного':'В избранное')+
    btn((picking?'pick:':'log:')+x.id,'<span>'+esc(x.name)+'<small>'+(x.estimated?'≈ ':'')+fmt(x.k)+' ккал на '+D.units[x.unit]+'</small></span>'+icon('plus'),'product')+
    (custom&&!picking?btn('manage:'+x.id,icon("edit",18),'fav','Редактировать продукт'):'')+'</div>';
  }).join('')||'<p class="empty">Здесь пока нет продуктов.'+(picking?' Введи данные с упаковки.':' Попробуй другой запрос или создай свой продукт.')+'</p>');
}
function recentFoods(){
  const examples=[],seen=new Set();
  for(let i=db.entries.length-1;i>=0&&examples.length<3;i--){
    const entry=db.entries[i];
    const label=JSON.stringify([normalize(entry.name),entry.unit,entry.k,entry.p,entry.f,entry.c,entry.estimated]);
    if(seen.has(label))continue;
    seen.add(label);examples.push(entry);
  }
  if(!examples.length)return '';
  return '<section class="recents" aria-label="Недавние продукты">'+
    '<div class="recent-title">'+icon('recent',17)+' Недавние<small>Повторить порцию</small></div>'+
    examples.map(e=>btn('recent:'+e.id,'<span>'+esc(e.name)+'<small>'+fmt(e.qty)+' '+D.unitLabels[e.unit]+' · '+(e.estimated?'≈ ':'')+kcal(D.sum([e]).k)+' ккал</small></span>'+icon('right',17),'recent-item')).join('')+
    '</section>';
}
function pick(meal) {
  pickMeal=meal;query='';filter='all';
  modal(D.meals[meal],catalog(true));
}
function openBarcode() {
  const meal=pickMeal;
  const form=modal('По штрихкоду',RacionBarcode.markup,null,'add:'+meal);
  disposeBarcode=RacionBarcode.mount(form,sheet,{
    onManual:()=>record({unit:'g'},meal,'barcode'),
    onPick:x=>record(x,meal,'barcode')
  });
}
async function favorite(id,button){
  const stars=db.favorites.includes(id)?db.favorites.filter(x=>x!==id):[...db.favorites,id];
  const wasOpen=sheet.open;
  if(wasOpen) {
    // The catalog remains visible while toggling a star.
    const top=sheet.scrollTop;
    button.disabled=true;
    if(!await commit({favorites:stars},null,()=>{},{stay:true})){button.disabled=false;return;}
    const foods=sheet.querySelector('#foods');
    if(foods&&sheet.open){
      foods.innerHTML=foodList(true);sheet.scrollTop=top;
      foods.querySelector('[data-act="fav:'+id+'"]')?.focus({preventScroll:true});
    }
  } else await commit({favorites:stars});
}
function labelFields(x) {
  return '<label>Название'+input('name',x.name,'maxlength="64" placeholder="Например, гранола" autocomplete="off"')+'</label>'+
    '<div class="pair"><label>Данные на<select name="unit">'+Object.keys(D.units).map(u=>option(u,D.units[u],u===x.unit)).join('')+'</select></label>'+
    '<label>Калории, ккал'+numberInput('k',x.k,'Обязательно')+'</label></div>'+
    '<div class="triple">'+D.macros.map((m,i)=>'<label>'+names[i]+', г'+numberInput(m,x[m],'—')+'</label>').join('')+'</div>'+
    '<p class="hint">БЖУ можно пропустить. Если на этикетке написано 0, введи 0.</p>'+
    (x.estimated?'<label class="checkbox"><input type="checkbox" name="verified">Числа сверены с этикеткой</label>':'');
}
function readLabel(v,original) {
  const label={name:v.name,unit:v.unit,k:D.parse(v.k)};
  for(const m of D.macros)label[m]=v[m].trim()?D.parse(v[m]):null;
  label.estimated=!!original.estimated && !v.verified;
  return D.product(label);
}
function startRecipe(fromMeal){
  const origin=RacionCloud.current();
  RacionRecipe.open({
    products:catalogAll(), day, meal:fromMeal?pickMeal:mealNow(),
    modal, esc, fmt, input, numberInput, dateInput, option, icon, submit, tell,
    save(product,entry){
      if(origin!==RacionCloud.current()||RacionCloud.busy()){
        return tell('Режим дневника изменился. Рецепт не сохранён. Открой форму заново.');
      }
      const changes={products:[product,...db.products]};
      if(entry)changes.entries=[...db.entries,entry];
      return commit(changes,entry?'Блюдо и порция сохранены':'Блюдо сохранено в «Свои»',()=>{
        if(entry){tab='diary';if(day!==entry.day)opened.clear();day=entry.day;opened.add(entry.meal);}
        else{tab='products';filter='mine';query='';}
        window.scrollTo(0,0);
      });
    }
  });
}
function manage(x={name:query,unit:'g'}){
  const form=modal(x.id?'Свой продукт':'Новый продукт',labelFields(x)+submit('Сохранить')+(x.id?btn('forget:'+x.id,'Удалить продукт','danger'):''),v=>{
    const item={...readLabel(v,x),id:x.id||D.id()};
    return commit({products:[item,...db.products.filter(p=>p.id!==item.id)]},'Продукт сохранён',()=>{filter='mine';query='';});
  });
  watchBasis(form);
}
function watchBasis(form,sync=()=>{}){
  const fields=form.elements;
  let previousUnit=fields.unit.value;
  fields.unit.addEventListener('change',()=>{
    if(previousUnit===fields.unit.value)return;
    previousUnit=fields.unit.value;
    for(const n of ["k",...D.macros])fields[n].value='';
    if(fields.verified)fields.verified.checked=false;
    if(fields.qty)fields.qty.value=previousUnit==='portion'?1:100;
    $('#error').hidden=true;
    fields.k.focus();
    sync();
  });
}
function mealNow(){
  const h=new Date().getHours();return h<11?0:h<16?1:h<21?2:3;
}
function record(x,meal,back=''){
  const editing=!!x.day, manual=!x.id, qty=x.qty??(x.unit==='portion'?1:100);
  const form=modal(editing?'Изменить запись':'Добавить в дневник',
    '<div class="pair"><label>Приём пищи<select name="meal">'+D.meals.map((n,i)=>option(i,n,i===meal)).join('')+'</select></label>'+
    '<label>Дата'+dateInput(day)+'</label></div>'+
    (x.barcodeSource?'<p class="hint">Данные сверены с этикеткой. Источник карточки: <a class="barcode-source" href="https://world.openfoodfacts.org/product/'+esc(x.barcodeSource)+'" target="_blank" rel="noopener noreferrer">Open Food Facts</a>.</p>':'')+
    (manual?labelFields(x):'<details><summary>'+esc(x.name)+'<small>'+(x.estimated?'≈ ':'')+fmt(x.k)+' ккал на '+D.units[x.unit]+' · Изменить</small></summary>'+labelFields(x)+'</details>')+
    '<label><span id="qtyLabel"></span>'+numberInput('qty',qty)+'</label><div id="calc"></div>'+
    '<label class="checkbox"><input type="checkbox" name="reuse" '+(manual&&!x.barcodeSource?'checked':'')+'>Сохранить как свой продукт</label>'+
    submit(editing?'Сохранить изменения':'Добавить')+
    (editing?btn('delete:'+x.id,icon('trash',19)+'Удалить запись','danger'):''),
    v=>{
      const item=make(v);
      const entries=editing?db.entries.map(e=>e.id===item.id?item:e):[...db.entries,item];
      const products=v.reuse?[{...D.product(item),id:D.id()},...db.products]:db.products;
      return commit({entries,products},editing?'Запись изменена':'Добавлено: '+item.name,()=>{tab='diary';day=item.day;opened.add(item.meal);window.scrollTo(0,0);});
    },back);
  const fields=form.elements, id=editing?x.id:D.id();
  function make(v){
    return D.entry({...readLabel(v,x),id,day:v.day,meal:Number(v.meal),qty:D.parse(v.qty)});
  }
  function preview(){
    const unit=fields.unit.value;
    $('#qtyLabel').textContent=unit==='g'?'Вес, г':unit==='ml'?'Объём, мл':'Количество порций';
    let html='';
    try{
      const item=make(Object.fromEntries(new FormData(form))), totals=D.sum([item]);
      html='<b>'+(item.estimated?'≈ ':'')+fmt(totals.k,2)+' ккал</b>'+nutrients(totals);
    }catch(err){html='<small>'+esc(err.message)+'</small>';}
    $('#calc').innerHTML=html;
  }
  fields.qty.onfocus=()=>fields.qty.select();
  watchBasis(form,preview);
  form.oninput=preview;preview();
}

function stats(){
  const span=week(day), data=RacionProgress.weekly(db.entries,span), {daily,totals}=data, max=Math.max(1,...daily.map(d=>d.k));
  return '<h2>Итоги недели</h2><div class="date">'+btn('week:-7',icon('left'),'round','Предыдущая неделя',D.validDay(D.shift(day,-7))?'':'disabled')+'<b>'+dateText(span.find(D.validDay))+' – '+dateText(span.filter(D.validDay).at(-1))+'</b>'+btn('week:7',icon('right'),'round','Следующая неделя',D.validDay(D.shift(day,7))?'':'disabled')+'</div>'+
    RacionProgress.averages(data,kcal)+
    '<article class="chart progress-bars"><h3>Калории по дням</h3>'+
    '<div class="bars">'+daily.map((d,i)=>btn("day:"+span[i],'<b>'+(d.length?kcal(d.k):'–')+'</b><i style="height:'+Math.max(d.length?4:1,115*d.k/max)+'px"></i><small>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+'</small>',d.length?'used':'',dateText(span[i]),D.validDay(span[i])?'':'disabled')).join('')+'</div>'+
    '<p class="hint">Нажми на столбец, чтобы открыть день.</p></article>'+
    (data.count?'<article class="chart"><div class="row"><b>Всего за неделю</b><b>'+kcal(totals.k)+' ккал</b></div>'+nutrients(totals)+'</article>':'')+
    RacionProgress.weightCard(progressState(),today(),btn)+btn("home","К сегодняшнему дню","secondary");
}
function soundControl(){
  return btn('sound','<span class="sound-caption">'+icon(Polish.enabled()?'sound':'mute',20)+'<span>Звуки интерфейса<small>Тихий сигнал при переходе и сохранении</small></span></span><i class="toggle" aria-hidden="true"></i>','setting setting-sound','Звуки интерфейса','role="switch" aria-checked="'+Polish.enabled()+'"'+(!Polish.supported()?' disabled':''));
}
function settings(){
  return '<h2>Настройки</h2><section id="account"></section><article class="chart">'+
    btn('goal','<span>Дневная цель<small>'+(db.goal?fmt(db.goal)+' ккал':'Не задана')+'</small></span>'+icon('right'),'setting')+
    btn('protein-goal','<span>Цель по белку<small>'+proteinLabel()+' · только здесь</small></span>'+icon('right'),'setting')+
    btn('install','<span>Установить приложение<small id="status">'+offlineText+'</small></span>'+icon('install'),'setting')+'</article><article class="chart"><h3>Интерфейс</h3>'+soundControl()+'</article>'+
    '<article class="chart"><h3>Данные</h3><p>'+(RacionCloud.current()?'Копия содержит открытый облачный дневник. Восстановление заменит его на всех устройствах.':'Гостевые записи хранятся в этом браузере. Перед очисткой данных или сменой устройства сохрани копию.')+'</p>'+
    btn('backup', (storageState==='corrupt'?'Скачать исходные данные':'Скачать копию JSON')+icon('download'),'setting')+btn('restore','Восстановить из файла'+icon('upload'),'setting')+'</article>'+
    '<p class="hint">Встроенные продукты отмечены ≈. Это примерные значения. Сверяй их с этикеткой. Изменение продукта в каталоге не меняет прошлые записи.</p>';
}
function backup(){
  let raw;
  try{raw=RacionCloud.current()?JSON.stringify(db):localStorage.getItem(D.key);}
  catch{return tell('Не удалось прочитать данные браузера.');}
  const a=document.createElement('a');
  let file='racion-';
  try{raw=JSON.stringify(raw===null?D.fresh():D.validate(JSON.parse(raw)));}
  catch{file+='original-';}
  a.href=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
  a.download=file+today()+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('#import').onchange=async e=>{
  const session=RacionCloud.current();
  const revision=session?.revision;
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    if(file.size>10000000)return tell('Файл копии не должен превышать 10 МБ. Данные не изменены.');
    let next;
    try{next=D.validate(JSON.parse((await file.text()).trim()));}
    catch{return tell('Копия повреждена или имеет неподдерживаемый формат. Данные не изменены.');}
    if(session!==RacionCloud.current()||revision!==session?.revision||sheet.open||RacionCloud.busy()){
      if(!sheet.open)tell('Дневник изменился. Выбери файл заново.');return;
    }
    confirmAction('Восстановить копию?',(session?'Файл будет отправлен в аккаунт '+session.user.email+' и заменит облачные данные на всех устройствах. ':'')+'В файле '+next.entries.length+' записей и '+next.products.length+' своих продуктов. Текущий дневник, продукты и цель будут заменены. Если они ещё нужны, сначала скачай исходные данные.','Заменить данные',
      ()=>commit(next,'Копия восстановлена',()=>{day=today();tab='diary';opened.clear();},{recovery:true}));
  }catch{tell('Не удалось прочитать копию. Данные не изменены.');}
};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e;});
window.addEventListener('appinstalled',()=>{promptInstall=null;tell('Приложение установлено');});
function install(){
  if(matchMedia('(display-mode: standalone)').matches || navigator.standalone) return tell('Приложение уже установлено.');
  if(promptInstall){promptInstall.prompt();promptInstall=null;return;}
  modal('Установить приложение','<p>Открой сайт по защищённой ссылке (HTTPS). Дождись, пока в настройках появится «Доступно офлайн».</p><p><b>Android</b><br>Chrome → ⋮ → Добавить на главный экран → Установить.</p><p><b>iPhone</b><br>Safari → Поделиться → На экран «Домой».</p><p><b>Компьютер</b><br>В Chrome или Edge выбери установку приложения в адресной строке или меню браузера.</p>'+btn('close','Понятно','primary'));
}
document.addEventListener('input',e=>{
  if(e.target.name!=='search')return;
  query=e.target.value;
  e.target.closest('.library').querySelector('#foods').innerHTML=foodList(sheet.open);
});
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-act]');if(!button)return;
  if(RacionCloud.busy()||(sheet.open && (sheet.dataset.closing||sheet.querySelector('form')?.dataset.busy)))return;
  const [a,arg]=button.dataset.act.split(':');
  if(RacionCloud.blocked()&&a!=='auth')return;
  switch(a){
    case 'auth':RacionCloud.action(arg);break;
    case 'home':setDay(today());break;
    case 'diary':case 'products':case 'stats':case 'settings':
      if(e.detail===0&&button.closest('nav')){
        Polish.unlock();navigate(a);document.querySelector('nav [data-act="'+a+'"]')?.focus({preventScroll:true});
      }else{Polish.unlock();navigate(a);}
      break;
    case 'plus':pick(mealNow());break;
    case 'add':pick(Number(arg));break;
    case 'day':setDay(arg);break;
    case 'shift':setDay(D.shift(day,Number(arg)));break;
    case 'week':{
      const k=D.shift(day,Number(arg));
      if(D.validDay(k)){day=k;render();}break;
    }
    case 'goal':goalForm();break;
    case 'protein-goal':proteinForm();break;
    case 'weight':weightForm(arg);break;
    case 'weight-remove':removeWeight(arg);break;
    case 'date':pickDate();break;
    case 'copy':copyDay();break;
    case 'mealsets':case 'mealset-save':case 'mealset-repeat':case 'mealset-remove':
      Polish.unlock();mealSetAction(a,arg);break;
    case 'toggle':{
      const i=Number(arg);if(opened.has(i))opened.delete(i);else opened.add(i);
      render();
      const meal=document.querySelector('[data-act="toggle:'+i+'"]');
      meal?.focus({preventScroll:true});
      if(opened.has(i))Polish.animate(meal?.closest('.meal'),'confirm');break;
    }
    case 'close':Polish.closeSheet(sheet);break;
    case 'filter':{
      filter=arg;const container=button.closest('.library');
      container.querySelectorAll('.filters button').forEach(b=>b.classList.toggle('selected',b===button));
      container.querySelector('#foods').innerHTML=foodList(sheet.open);break;
    }
    case 'fav':favorite(arg,button);break;
    case 'recipe':startRecipe(arg==='meal');break;
    case 'new':manage();break;
    case 'barcode':openBarcode();break;
    case 'manual':record({name:query,unit:'g'},pickMeal,'add:'+pickMeal);break;
    case 'pick':record(findFood(arg),pickMeal,'add:'+pickMeal);break;
    case 'recent':{
      const latest=db.entries.find(x=>x.id===arg);
      if(latest)record({...D.product(latest),qty:latest.qty,id:'recent'},pickMeal,'add:'+pickMeal);
      break;
    }
    case 'log':record(findFood(arg),mealNow());break;
    case 'manage':manage(findFood(arg));break;
    case 'edit':{
      const item=db.entries.find(x=>x.id===arg);record(item,item.meal);break;
    }
    case 'delete':confirmAction('Удалить запись?',db.entries.find(x=>x.id===arg).name+' будет удалён из дневника за '+dateText(day)+'.','Удалить',()=>commit({entries:db.entries.filter(x=>x.id!==arg)},'Запись удалена'));break;
    case 'forget':confirmAction('Удалить продукт?','Записи в дневнике останутся без изменений.','Удалить',()=>commit({products:db.products.filter(p=>p.id!==arg)},'Продукт удалён'));break;
    case 'backup':backup();break;
    case 'restore':$('#import').click();break;
    case 'install':install();break;
    case 'update':applyUpdate();break;
    case 'sound':
      if(!Polish.toggle()){tell('Не удалось сохранить настройку.');break;}
      button.setAttribute('aria-checked',String(Polish.enabled()));
      button.querySelector('svg').outerHTML=icon(Polish.enabled()?'sound':'mute',20);
      break;
  }
});
let previous=today();
function rollover(){
  const now=today();
  if(previous!==now&&!sheet.open){if(day===previous)day=now;previous=now;render();}
}
setInterval(rollover,30000);
document.addEventListener('visibilitychange',rollover);
let offlineText='Для установки нужен HTTPS или localhost', registration=null, activateHere=false, controllerChanged=false;
function offlineState(text){offlineText=text;if($('#status'))$('#status').textContent=text;}
function showUpdate(){
  const target=$('#update');
  const waiting=registration?.waiting;
  target.hidden=!(waiting || controllerChanged);
  target.innerHTML=target.hidden?'':btn('update',controllerChanged?'Перезапустить обновлённый «Рацион»':'Обновить «Рацион»','secondary update-button');
}
function applyUpdate(){
  if(sheet.open)return tell('Сначала сохрани или закрой форму.');
  if(controllerChanged){location.reload();return;}
  if(registration?.waiting){
    activateHere=true;
    registration.waiting.postMessage({type:'RACION_ACTIVATE'});
  }
}
render();
RacionCloud.start();
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  offlineState('Загрузка для офлайн-режима…');
  const service=navigator.serviceWorker;
  let controller=service.controller;
  if(controller)offlineState('Доступно офлайн');
  service.addEventListener('controllerchange',()=>{
    if(!service.controller)return;
    const updated=controller!==null && controller!==service.controller;
    controller=service.controller;
    offlineState('Доступно офлайн');
    if(activateHere && !sheet.open){location.reload();return;}
    if(updated){controllerChanged=true;showUpdate();}
  });
  service.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    registration=reg;showUpdate();
    reg.addEventListener('updatefound',()=>{
      reg.installing?.addEventListener('statechange',()=>showUpdate());
    });
  }).catch(()=>{if(!service.controller)offlineState('Не удалось загрузить офлайн-версию');});
}
