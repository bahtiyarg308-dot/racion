"use strict";
const D = Diary, $ = s=>document.querySelector(s), main=$("#main"), sheet=$("#sheet");
const paths = {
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
  install:"M10 21H6V3h12v8m-8-4h4m-1 10h8m-4-4v8"
};
const icon=(i,n=22,fill=false)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(i==='stats'?3.4:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>';
const food = [
  '<path fill="#fff5df" d="M5 36C0 23 9 19 17 15c9-7 17-11 24-5 9 6 2 14 4 22 1 11-13 14-21 13Q9 45 5 36Z"/><circle cx="24" cy="27" r="11" fill="#ffb629"/><path d="M17 27q1-6 6-7" fill="none" stroke="#fff4b1" stroke-width="3"/><path stroke="#473a2d" stroke-width="2.3" stroke-linecap="round" d="M36 13h.2m4 5h.2M12 32h.2m19 5h.2m-5-6h.2"/>',
  '<path fill="#99d779" d="M9 30C2 25 6 16 11 18c-2-7 7-13 12-6 4-10 13-6 14 0 8-3 12 6 7 12l-1 9H12z"/><path fill="#478655" d="M12 15q12 4 15 15-1-12 13-16-3 17-11 20z"/><circle cx="36" cy="23" r="7" fill="#ff6850"/><path fill="#f3a941" d="M6 27c1-10 17-13 22-4l4 8H8z"/><path stroke="#b65a25" stroke-width="2.5" d="m9 26 4-5m1 8 8-9m-1 10 5-6"/><path fill="#ebe4cf" d="M3 28h46q-1 15-17 17H20Q5 42 3 28Z"/><path fill="#c6bda8" d="M4 31h44l-1 3H5z"/>',
  '<path fill="#fac977" d="M21 21q5-13 14-14 9-2 12 6c2 6-4 11-2 20 1 7-9 11-17 6L6 37q-8-13 15-16Z"/><path fill="#ed755c" d="M18 21c7-4 4-12 16-15 12-3 15 5 12 12-8 16 5 16-12 17-12 0-17-4-27-1-6-6 1-11 11-13Z"/><path d="M11 23q0 5 8 9m2-12c0 3 3 10 8 13m-2-22q-2 17 11 23M35 6q-3 11 8 17" stroke="#ffcaad" stroke-width="3" fill="none"/><path fill="#70bb73" d="M6 14q10-2 10 5-9 1-10-5Zm14-2q2-9 9-8-2 6-9 8Zm12 32q10-9 16-3-6 8-16 3Z"/>',
  '<path fill="#704832" d="M22 18Q29 6 21 3q-8 1 1 15Z"/><path fill="#9ad970" d="M25 14Q27 3 41 5q-4 12-16 9Z"/><path fill="#ef4543" d="M25 17Q9 7 6 24c-1 10 7 25 16 22 3-1 5-2 8-1 10 3 17-14 16-21-1-10-12-13-21-7Z"/><path fill="#ff6254" d="M26 17Q9 7 6 24c-1 7 3 16 8 20 19 1 27-9 28-25-3-6-11-5-16-2Z"/><path d="M12 27q0-6 5-7" stroke-width="3.5" stroke-linecap="round" fill="none" stroke="#ffbb99"/>'
];
const btn=(a,html,cls="",label="")=>'<button type="button" class="'+cls+'" data-act="'+a+'"'+(label?' aria-label="'+label+'"':'')+'>'+html+'</button>';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(n,d=2)=>n.toLocaleString("ru-RU",{maximumFractionDigits:d});
const kcal=n=>n>0&&n<.5?'&lt;1':fmt(n,0);
const names=["Белки","Жиры","Углеводы"];
const today=()=>D.dateKey();
const dateText=k=>D.asDate(k).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:k.slice(0,4)!==today().slice(0,4)?'numeric':undefined});
const week=k=>Array.from({length:7},(_,i)=>D.shift(k,i-(D.asDate(k).getDay()+6)%7));
const byDay=k=>db.entries.filter(x=>x.day===k);
let db=D.fresh(), day=today(), tab='diary', opened=new Set(), storageError=false;
try {const saved=localStorage.getItem(D.key);if(saved)db=D.validate(JSON.parse(saved))} catch {
  storageError=true;$("#warning").hidden=false;$("#warning").textContent="Не удалось прочитать данные. Верни доступ к хранилищу и перезагрузи страницу.";
}
function gauge(progress) {
  const ticks=Array.from({length:53},(_,i)=>'<path transform="rotate('+(-130+5*i)+' 80 80)" d="M80 9v'+(i%4?'6':'10')+'"/>').join('');
  return '<svg class="gauge" aria-hidden="true" viewBox="0 0 160 160" fill="none" stroke="currentColor">'+
    '<circle cx="80" cy="80" r="53" transform="rotate(135 80 80)" pathLength="100" stroke-dasharray="75 100" stroke-linecap="round" stroke-width="10" opacity=".19"/>'+
    '<circle cx="80" cy="80" r="53" transform="rotate(135 80 80)" pathLength="100" stroke-dasharray="'+(progress===null?75:Math.min(1,progress)*75)+' 100" stroke-linecap="round" stroke-width="10"/>'+
    '<g stroke-width="2" opacity=".74">'+ticks+'</g><path stroke="none" fill="currentColor" transform="translate(57 49) scale(1.95)" d="M13 1C13.5 6 7 7.5 7.5 13c-1.6-.7-2.1-2-2.3-3.8C-1 18 7.2 23 10.8 22c-4-3.3.8-6 1.4-9 2.4 3.8 5.2 5.5 1.8 9C24 19 21 7 13 1Z"/>'+
    (progress===null?'<g stroke-width="2"><path d="M67 126h26m-19 5h12"/></g>':'<text x="80" y="130" font-family="Rubik,sans-serif" font-weight="600" font-size="16" stroke="none" fill="currentColor" text-anchor="middle">'+(progress>=10?'999+':Math.round(progress*100))+'%</text>')+'</svg>';
}
function nutrients(t) {
  return '<div class="macros">'+D.macros.map((m,i)=>{
    const val=t.missing[m]===t.length&&t.length?'—':(t.missing[m]?'≥'+fmt(Math.floor(t[m]*10)/10,1):fmt(t[m],1))+' г';
    return '<div><small>'+names[i]+'</small><b>'+val+'</b></div>';
  }).join('')+'</div>'+(D.macros.some(m=>t.missing[m])?'<small class="note">— нет данных · ≥ учтены не все продукты</small>':'');
}
function titleDate(){
  return '<div class="date">'+btn('shift:-1',icon('left'),'round','Предыдущий день')+btn('date',(day===today()?'Сегодня, ':'')+dateText(day)+icon('down',16),'datebutton')+btn('shift:1',icon('right'),'round','Следующий день')+'</div>';
}
function journal(){
  const list=byDay(day), t=D.sum(list), gap=db.goal===null?null:db.goal-t.k;
  const goal=gap===null?"Задать цель":gap===0?"Цель достигнута":(gap<0?"Сверх цели: ":"Осталось ")+kcal(Math.abs(gap))+" ккал";
  return '<section>'+titleDate()+'<div class="week">'+week(day).map((k,i)=>btn("day:"+k,'<small>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+'</small><b>'+Number(k.slice(-2))+'</b>',(day===k?'active ':'')+(byDay(k).length?'marked':''),dateText(k))).join("")+'</div>'+
    '<article class="hero"><div class="energy"><div><strong>Энергия за день'+(list.some(x=>x.estimated)?' ≈':'')+'</strong><h1>'+kcal(t.k)+' <span>ккал</span></h1>'+btn("goal",goal+icon("edit",14),"goal")+'</div>'+gauge(db.goal===null?null:t.k/db.goal)+'</div>'+nutrients(t)+'</article></section>'+
    '<section class="meals"><div class="row"><h2>Приёмы пищи</h2>'+btn('copy',icon('repeat',18)+' Повторить','link')+'</div>'+
    D.meals.map((name,i)=>{
      const items=list.filter(x=>x.meal===i), active=items.length>0;
      const label=active?(items.some(x=>x.estimated)?"≈ ":"")+kcal(D.sum(items).k)+' ккал':'Нет записей';
      return '<article class="meal"><div class="row">'+btn((active?'toggle:':'add:')+i,'<svg aria-hidden="true" width="46" height="46" viewBox="0 0 52 52">'+food[i]+'</svg><div><b>'+name+'</b><small>'+label+'</small></div>'+(active?icon(opened.has(i)?'down':'right',16):''),'mealname')+btn('add:'+i,icon('plus',23),'round','Добавить: '+name)+'</div>'+
      (opened.has(i)?items.map(x=>btn('edit:'+x.id,'<span>'+esc(x.name)+'<small>'+fmt(x.qty)+' '+D.unitLabels[x.unit]+'</small></span><b>'+kcal(D.sum([x]).k)+' ккал</b>'+icon('edit',16),'entry')).join(''):'')+'</article>';
    }).join('')+'</section>';
}
function render(){
  $('nav').innerHTML=[['diary','Дневник'],['stats','Итоги'],['plus','Добавить'],['products','Продукты'],['settings','Настройки']].map(([i,n])=>btn(i,icon(i,i==='plus'?30:22)+'<span>'+n+'</span>',i===tab?'current':i,n)).join('');
  $('#top').innerHTML=btn("date",icon("calendar",20),"round","Выбрать дату");
  main.className=tab;
  main.innerHTML=tab==='diary'?journal():tab==='products'?catalog():tab==='stats'?stats():settings();
}
render();

let promptInstall=null, filter='all', query='', pickMeal=0, toastId;
const catalogAll=()=>[...db.products,...D.base];
const findFood=id=>catalogAll().find(x=>x.id===id);
const input=(name,value='',extra='')=>'<input type="text" name="'+name+'" value="'+esc(value??'')+'" '+extra+'>';
const numberInput=(name,value,ph='')=>input(name,value,'inputmode="decimal" autocomplete="off" maxlength="12" placeholder="'+ph+'"');
const option=(v,text,selected)=>'<option value="'+v+'"'+(selected?' selected':'')+'>'+text+'</option>';
const dateInput=(value)=>'<input type="date" name="day" required min="1900-01-01" max="9999-12-31" value="'+value+'">';
const submit=label=>'<button type="submit" class="primary">'+label+'</button>';
const primary=(a,html)=>btn(a,html,'primary');
const normalize=s=>s.toLowerCase().replaceAll("ё","е").trim();
function tell(message){
  const area=sheet.open?$('#error'):$('#toast');
  area.hidden=false;area.textContent=message;
  if(sheet.open){area.scrollIntoView({block:'nearest'});return;}
  clearTimeout(toastId);toastId=setTimeout(()=>area.hidden=true,3200);
}
function modal(title,body,save,back=''){
  $('#toast').hidden=true;
  sheet.innerHTML='<div class="row heading">'+(back?btn(back,icon("left"),"round","Назад"):'')+
    '<h2 id="sheetTitle">'+title+'</h2>'+btn('close',icon('close'),'round','Закрыть')+'</div>'+
    '<form>'+body+'<p id="error" role="alert" hidden></p></form>';
  const form=sheet.querySelector('form');
  form.onsubmit=e=>{e.preventDefault();try{save?.(Object.fromEntries(new FormData(form)));}catch(err){tell(err.message);}};
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;return form;
}
function confirmAction(title,text,label,fn) {
  modal(title,'<p>'+esc(text)+'</p>'+submit(label)+btn('close','Отмена','secondary'),fn);
}
function commit(changes,notice,after=()=>{},stay=false){
  if(storageError){tell("Нет доступа к хранилищу. Записи не изменены.");return false;}
  try {
    const next=D.validate({...db,...changes});
    let current;
    try{current=localStorage.getItem(D.key);}
    catch{throw new Error('Нет доступа к памяти браузера.');}
    if(JSON.stringify(D.validate(current?JSON.parse(current):D.fresh()))!==JSON.stringify(db))
      throw new Error('Данные изменились в другой вкладке. Обнови страницу.');
    try{localStorage.setItem(D.key,JSON.stringify(next));}
    catch{throw new Error('Не удалось сохранить. Проверь свободное место и доступ к памяти браузера.');}
    db=next;
  }catch(err){tell(err.message);return false;}
  after();if(stay)return true;sheet.close();render();if(notice)tell(notice);return true;
}
function navigate(to){
  sheet.close();tab=to;query='';filter='all';render();window.scrollTo(0,0);
}
function setDay(k){
  if(!D.validDay(k)){tell('Проверь дату.');return;}
  day=k;opened.clear();navigate('diary');
}
function pickDate(){
  modal('Дата дневника','<label>Выбери день'+dateInput(day)+'</label>'+submit("Открыть")+btn("home","Сегодня","secondary"),v=>setDay(v.day));
}
function goalForm(){
  modal('Цель на день','<label>Калории, ккал'+numberInput('goal',db.goal,'Без цели')+'</label>'+
    '<p>Необязательно. Эта цель отображается для всех дней. Оставь поле пустым, чтобы убрать цель.</p>'+submit('Сохранить'),
    v=>commit({goal:v.goal.trim()?D.parse(v.goal):null},'Цель обновлена'));
}
function copyDay(){
  const form=modal('Повторить день','<label>Взять записи за'+dateInput(D.shift(day,-1))+'</label><p id="copyLabel"></p>'+submit('Копировать'),v=>{
    const from=byDay(v.day);
    if(!from.length||!D.validDay(v.day)||v.day===day)return tell('Выбери другой день с записями.');
    const copies=from.map(x=>({...x,id:D.id(),day}));
    commit({entries:[...db.entries,...copies]},'Записи добавлены');
  });
  const sync=()=>{
    const k=form.elements.day.value, records=byDay(k), valid=k!==day && records.length>0;
    $('#copyLabel').textContent=valid?'Добавится за '+dateText(day)+': '+records.length+' зап. на '+Math.round(D.sum(records).k)+' ккал. Текущие записи сохранятся.':k===day?'Выбери другой день.':'За этот день нет записей. Выбери другую дату.';
    form.querySelector('button').disabled=!valid;
  };
  form.oninput=sync;sync();
}
function catalog(picking=false){
  return '<div class="library">'+(picking?'':'<div class="row"><h2>Продукты</h2>'+btn("new",icon("plus",18)+" Создать","link")+'</div>')+
    '<label class="search">'+icon('search')+input('search',query,'placeholder="Найти продукт" aria-label="Поиск продуктов" maxlength="64" autocomplete="off"')+'</label>'+
    '<div class="filters">'+[['all','Все'],['star','Избранное'],['mine','Свои']].map(([i,n])=>btn('filter:'+i,n,i===filter?'selected':'')).join('')+'</div>'+
    (picking?btn('manual',icon('plus',18)+' Ввести с упаковки','secondary'):'')+
    '<p class="hint">≈ Справочные значения. Если на упаковке другие цифры, укажи их при добавлении.</p><div id="foods">'+foodList(picking)+'</div></div>';
}
function foodList(picking) {
  const tokens=normalize(query).split(/\s+/);
  const items=catalogAll().filter(x=>(filter==='all'||filter==='star'&&db.favorites.includes(x.id)||filter==='mine'&&x.id.startsWith('u'))&&tokens.every(s=>normalize(x.name).includes(s)));
  return items.map(x=>{
    const custom=x.id.startsWith('u'),star=db.favorites.includes(x.id);
    return '<div class="row item">'+btn('fav:'+x.id,icon('star',21,star),star?'fav selected':'fav',star?'Убрать из избранного':'В избранное')+
    btn((picking?'pick:':'log:')+x.id,'<span>'+esc(x.name)+'<small>'+(x.estimated?'≈ ':'')+fmt(x.k)+' ккал на '+D.units[x.unit]+'</small></span>'+icon('plus'),'product')+
    (custom&&!picking?btn('manage:'+x.id,icon("edit",18),'fav','Редактировать продукт'):'')+'</div>';
  }).join('')||'<p class="empty">Здесь пока нет продуктов.'+(picking?' Введи данные с упаковки.':' Попробуй другой запрос или создай свой продукт.')+'</p>';
}
function pick(meal) {
  pickMeal=meal;query='';filter='all';
  modal(D.meals[meal],catalog(true));
}
function favorite(id){
  const stars=db.favorites.includes(id)?db.favorites.filter(x=>x!==id):[...db.favorites,id];
  const wasOpen=sheet.open;
  if(wasOpen) {
    // The catalog remains visible while toggling a star.
    const top=sheet.scrollTop;
    if(!commit({favorites:stars},null,()=>{},true))return;
    sheet.querySelector('#foods').innerHTML=foodList(true);sheet.scrollTop=top;
  } else commit({favorites:stars});
}
function labelFields(x) {
  return '<label>Название'+input('name',x.name,'maxlength="64" placeholder="Например, гранола" autocomplete="off"')+'</label>'+
    '<div class="pair"><label>Данные на<select name="unit">'+Object.keys(D.units).map(u=>option(u,D.units[u],u===x.unit)).join('')+'</select></label>'+
    '<label>Калории, ккал'+numberInput('k',x.k,'Обязательно')+'</label></div>'+
    '<div class="triple">'+D.macros.map((m,i)=>'<label>'+names[i]+', г'+numberInput(m,x[m],'—')+'</label>').join('')+'</div>'+
    '<p class="hint">БЖУ можно пропустить. Если на этикетке написано 0, введи 0.</p>';
}
function readLabel(v,original) {
  const label={name:v.name,unit:v.unit,k:D.parse(v.k)};
  for(const m of D.macros)label[m]=v[m].trim()?D.parse(v[m]):null;
  label.estimated=!!original.estimated&&['unit','k',...D.macros].every(k=>label[k]===original[k]);
  return D.product(label);
}
function manage(x={name:query,unit:'g'}){
  modal(x.id?'Свой продукт':'Новый продукт',labelFields(x)+submit('Сохранить')+(x.id?btn('forget:'+x.id,'Удалить продукт','danger'):''),v=>{
    const item={...readLabel(v,x),id:x.id||D.id()};
    commit({products:[item,...db.products.filter(p=>p.id!==item.id)]},'Продукт сохранён',()=>{filter='mine';query='';});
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
    (manual?labelFields(x):'<details><summary>'+esc(x.name)+'<small>'+(x.estimated?'≈ ':'')+fmt(x.k)+' ккал на '+D.units[x.unit]+' · Изменить</small></summary>'+labelFields(x)+'</details>')+
    '<label><span id="qtyLabel"></span>'+numberInput('qty',qty)+'</label><div id="calc"></div>'+
    '<label class="checkbox"><input type="checkbox" name="reuse" '+(manual?'checked':'')+'>Сохранить как свой продукт</label>'+
    submit(editing?'Сохранить изменения':'Добавить')+
    (editing?btn('delete:'+x.id,icon('trash',19)+'Удалить запись','danger'):''),
    v=>{
      const item=make(v);
      const entries=editing?db.entries.map(e=>e.id===item.id?item:e):[...db.entries,item];
      const products=v.reuse?[{...D.product(item),id:D.id()},...db.products]:db.products;
      commit({entries,products},editing?'Запись изменена':'Добавлено: '+item.name,()=>{tab='diary';day=item.day;opened.add(item.meal);window.scrollTo(0,0);});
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
      html='<b>'+(item.estimated?'≈ ':'')+kcal(totals.k)+' ккал</b>'+nutrients(totals);
    }catch{html='<small>Заполни название, калории и количество.</small>';}
    $('#calc').innerHTML=html;
  }
  fields.qty.onfocus=()=>fields.qty.select();
  fields.unit.onchange=()=>{fields.qty.value=fields.unit.value==='portion'?1:100;preview();};
  form.oninput=preview;preview();
}

function stats(){
  const span=week(day), daily=span.map(k=>D.sum(byDay(k))), max=Math.max(1,...daily.map(d=>d.k));
  const records=db.entries.filter(e=>span.includes(e.day)), totals=D.sum(records), count=daily.filter(d=>d.length).length;
  return '<h2>Итоги недели</h2><div class="date">'+btn('week:-7',icon('left'),'round','Предыдущая неделя')+'<b>'+dateText(span[0])+' – '+dateText(span[6])+'</b>'+btn('week:7',icon('right'),'round','Следующая неделя')+'</div>'+
    '<article class="chart"><small>В среднем за день с записями</small><h1>'+(count?kcal(totals.k/count):'—')+' <span>ккал</span></h1>'+
    '<div class="bars">'+daily.map((d,i)=>btn("day:"+span[i],'<b>'+(d.length?kcal(d.k):'–')+'</b><i style="height:'+Math.max(d.length?4:1,115*d.k/max)+'px"></i><small>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+'</small>',d.length?'used':'',dateText(span[i]))).join('')+'</div>'+
    '<p class="hint">'+(count?'Дней с записями: '+count+' из 7.':'За эту неделю ещё нет записей.')+' Нажми на столбец, чтобы открыть день.</p></article>'+
    '<article class="chart"><div class="row"><b>Всего за неделю</b><b>'+kcal(totals.k)+' ккал</b></div>'+nutrients(totals)+'</article>'+
    (records.some(x=>x.estimated)?'<p class="hint">Включены справочные значения. Суммы приблизительные.</p>':'')+btn("home","К сегодняшнему дню","secondary");
}
function settings(){
  return '<h2>Настройки</h2><article class="chart">'+
    btn('goal','<span>Дневная цель<small>'+(db.goal?fmt(db.goal)+' ккал':'Не задана')+'</small></span>'+icon('right'),'setting')+
    btn('install','<span>Установить приложение<small id="status">'+offlineText+'</small></span>'+icon('install'),'setting')+'</article>'+
    '<article class="chart"><h3>Данные</h3><p>Записи хранятся в этом браузере без синхронизации. Перед очисткой данных или сменой устройства сохрани копию.</p>'+
    btn('backup','Скачать копию JSON'+icon('download'),'setting')+btn('restore','Восстановить из файла'+icon('upload'),'setting')+'</article>'+
    '<p class="hint">Встроенные продукты отмечены ≈. Это примерные значения. Сверяй их с этикеткой. Изменение продукта в каталоге не меняет прошлые записи.</p>';
}
function backup(){
  if(storageError)return tell("Данные недоступны.");
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:"application/json"}));
  a.download='racion-'+today()+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('#import').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    if(file.size>10000000)throw new Error();
    const next=D.validate(JSON.parse(await file.text()));
    confirmAction('Восстановить копию?','В файле '+next.entries.length+' записей и '+next.products.length+' своих продуктов. Текущий дневник, продукты и цель будут заменены.','Заменить данные',
      ()=>commit(next,'Копия восстановлена',()=>{day=today();tab='diary';opened.clear();}));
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
  const [a,arg]=button.dataset.act.split(':');
  switch(a){
    case 'home':setDay(today());break;
    case 'diary':case 'products':case 'stats':case 'settings':navigate(a);break;
    case 'plus':pick(mealNow());break;
    case 'add':pick(Number(arg));break;
    case 'day':setDay(arg);break;
    case 'shift':setDay(D.shift(day,Number(arg)));break;
    case 'week':{
      const k=D.shift(day,Number(arg));
      if(D.validDay(k)){day=k;render();}break;
    }
    case 'goal':goalForm();break;
    case 'date':pickDate();break;
    case 'copy':copyDay();break;
    case 'toggle':{
      const i=Number(arg);if(opened.has(i))opened.delete(i);else opened.add(i);
      render();break;
    }
    case 'close':sheet.close();break;
    case 'filter':{
      filter=arg;const container=button.closest('.library');
      container.querySelectorAll('.filters button').forEach(b=>b.classList.toggle('selected',b===button));
      container.querySelector('#foods').innerHTML=foodList(sheet.open);break;
    }
    case 'fav':favorite(arg);break;
    case 'new':manage();break;
    case 'manual':record({name:query,unit:'g'},pickMeal,'add:'+pickMeal);break;
    case 'pick':record(findFood(arg),pickMeal,'add:'+pickMeal);break;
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
  }
});
let previous=today();
function rollover(){
  const now=today();
  if(previous!==now&&!sheet.open){if(day===previous)day=now;previous=now;render();}
}
setInterval(rollover,30000);
document.addEventListener('visibilitychange',rollover);
let offlineText='Для установки нужен HTTPS или localhost';
function offlineState(text){offlineText=text;if($('#status'))$('#status').textContent=text;}
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  offlineState('Загрузка для офлайн-режима…');
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)
    .then(()=>offlineState('Доступно офлайн')).catch(()=>offlineState('Не удалось загрузить офлайн-версию'));
}
