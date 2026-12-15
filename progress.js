"use strict";
/* Optional progress values stay on this device. The nutrition diary schema is unchanged. */
const RacionProgress = (D => {
  const prefix="racion:progress:v1:";
  const empty=()=>({protein:null,weight:[]});
  const validNumber=(n,max)=>typeof n==="number"&&n>0&&n<=max&&Math.round(n*100)/100===n;
  // Empty email is not used as a fallback: an unidentified account must never read the guest slot.
  function keyFor(session){
    if(session==null)return prefix+"guest";
    const uid=session.user?.uid;
    return typeof uid==="string"&&uid.length>0&&uid.length<=128?prefix+"user:"+encodeURIComponent(uid):null;
  }
  function validate(raw){
    if(!raw||(raw.protein!==null&&!validNumber(raw.protein,9999))||
        !Array.isArray(raw.weight)||raw.weight.length>5000)throw new Error("Повреждены данные прогресса. Они не изменены.");
    const seen=new Set(),weight=raw.weight.map(row=>{
      if(!row||!D.validDay(row.day)||!validNumber(row.kg,999)||seen.has(row.day))throw new Error("Повреждены данные прогресса. Они не изменены.");
      seen.add(row.day);
      return {day:row.day,kg:row.kg};
    });
    weight.sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:0);
    return {protein:raw.protein,weight};
  }
  function read(session,storage){
    let key;
    try{
      key=keyFor(session);
      if(!key)throw new Error();
      const raw=storage().getItem(key);
      return {key,raw,data:raw===null?empty():validate(JSON.parse(raw)),ok:true};
    }catch{return {key,data:empty(),ok:false};}
  }
  function write(snapshot,data,session,storage){
    if(!snapshot.ok)throw new Error("Локальные данные прогресса недоступны.");
    if(snapshot.key!==keyFor(session))throw new Error("Режим дневника изменился. Данные не сохранены.");
    const next=validate(data);
    let slot,current;
    try{slot=storage();current=slot.getItem(snapshot.key);}
    catch{throw new Error("Нет доступа к памяти браузера. Данные не изменены.");}
    if(current!==snapshot.raw)throw new Error("Прогресс изменился в другой вкладке. Закрой форму и попробуй снова.");
    try{slot.setItem(snapshot.key,JSON.stringify(next));}
    catch{throw new Error("Не удалось сохранить прогресс. Данные не изменены.");}
  }
  function weekly(entries,days){
    const groups=new Map(days.filter(D.validDay).map(k=>[k,[]]));
    for(const entry of entries)groups.get(entry.day)?.push(entry);
    const all=[...groups.values()].flat(),count=[...groups.values()].filter(g=>g.length).length;
    return {count,totals:D.sum(all),estimated:all.some(x=>x.estimated),daily:days.map(k=>D.sum(groups.get(k)||[]))};
  }
  const format=(n,dec=1)=>n.toLocaleString("ru-RU",{maximumFractionDigits:dec});
  const compactDay=key=>D.asDate(key).toLocaleDateString("ru-RU",{timeZone:"UTC",day:"numeric",month:"short"});
  function avgMacro(total,key,count){
    if(!count||total.missing[key]===total.length)return "—";
    if(total.missing[key])return "≥"+format(Math.floor(Math.round(total[key]*1e6)/(count*100000))/10)+" г";
    return (total[key]>0&&total[key]/count<.05?"&lt;0,1":format(total[key]/count))+" г";
  }
  function averages({totals,count,estimated},kcal){
    const cards=[["Калории",count?kcal(totals.k/count)+" ккал":"—"],
      ...["Белки","Жиры","Углеводы"].map((name,i)=>[name,avgMacro(totals,D.macros[i],count)])];
    return '<article class="chart progress-week" aria-labelledby="average-title"><div><h3 id="average-title">В среднем за день</h3>'+
      '<p class="hint">'+(count?'Дней с записями: '+count+' из 7. Пустые дни не учитываются.':'За эту неделю ещё нет записей.')+'</p></div>'+
      '<dl class="progress-kpis">'+cards.map(([name,value])=>'<div><dt>'+name+'</dt><dd>'+value+'</dd></div>').join("")+'</dl>'+
      (D.macros.some(m=>totals.missing[m])?'<p class="hint">— нет данных · ≥ учтены не все продукты</p>':'')+
      (estimated?'<p class="hint">Есть справочные значения, поэтому расчёт приблизительный.</p>':'')+'</article>';
  }
  function remaining(total,goal,protein,kcal,btn){
    if(goal===null&&protein===null)return "";
    const row=(name,value,note)=>'<div class="progress-remaining"><span>'+name+'</span><b>'+value+'</b><small>'+note+'</small></div>';
    const calories=Math.max(0,Math.round((goal-total.k)*1e6)/1e6);
    const proteins=Math.max(0,Math.round((protein-total.p)*1e6)/1e6);
    return '<article class="chart progress-day" aria-labelledby="remaining-title"><div class="row"><h3 id="remaining-title">Дневные ориентиры</h3>'+
      btn(protein===null?"protein-goal":"goal",protein===null?"Цель по белку":"Цель по калориям","link")+'</div><div class="progress-kpis">'+
      (goal===null?"":row("Осталось калорий",calories?kcal(calories)+" ккал":"0 ккал","Ориентир: "+kcal(goal)+" ккал"))+
      (protein===null?"":row("Осталось белка",(!proteins||!total.missing.p)?(proteins>0&&proteins<.05?"&lt;0,1":format(proteins))+" г":"—",
        total.missing.p&&proteins?"В некоторых записях нет данных":"Ориентир: "+format(protein)+" г"))+'</div>'+
      (protein!==null&&goal===null?btn('goal','Задать цель по калориям','link'):'')+'</article>';
  }
  function range(data,end){
    const unbound=D.shift(end,-29);
    const start=D.validDay(unbound)?unbound:D.minDay;
    return {start,end,rows:data.weight.filter(row=>row.day>=start&&row.day<=end)};
  }
  function trend({start,end,rows}){
    if(!rows.length)return "";
    const min=Math.min(...rows.map(p=>p.kg)),max=Math.max(...rows.map(p=>p.kg)),pad=Math.max(.5,(max-min)*.15);
    const bottom=Math.max(0,min-pad),top=max+pad,mid=(top+bottom)/2;
    const days=Math.max(1,D.asDate(end)-D.asDate(start));
    const x=k=>56+324*(D.asDate(k)-D.asDate(start))/days, y=kg=>117-100*(kg-bottom)/(top-bottom);
    const guides=[top,mid,bottom].map(v=>'<text x="0" y="'+(y(v)+4)+'">'+format(v)+'</text><path d="M56 '+y(v)+'H380"/>').join("");
    return '<figure class="progress-figure"><svg class="progress-plot" viewBox="0 0 392 136" role="img" aria-label="График измерений веса в килограммах">'+
      '<g class="progress-guides">'+guides+'</g>'+
      (rows.length<2?"":'<polyline points="'+rows.map(p=>x(p.day)+","+y(p.kg)).join(" ")+'"/>')+
      rows.map(p=>'<circle cx="'+x(p.day)+'" cy="'+y(p.kg)+'" r="3.5"><title>'+compactDay(p.day)+": "+format(p.kg,2)+' кг</title></circle>').join("")+
      '</svg><figcaption><span>'+compactDay(start)+'</span><span>'+compactDay(end)+'</span></figcaption></figure>';
  }
  function weightCard(snapshot,end,btn){
    const title='<h3 id="weight-title">Динамика веса</h3>';
    if(!snapshot.ok)return '<article class="chart progress-weight" aria-labelledby="weight-title">'+title+
      '<p class="hint">Локальные данные недоступны. Попробуй открыть дневник в браузере с разрешённым хранилищем.</p></article>';
    const timespan=range(snapshot.data,end),latest=timespan.rows.at(-1);
    return '<article class="chart progress-weight" aria-labelledby="weight-title"><div class="row"><div>'+title+
      '<span class="progress-local">Только в этом браузере</span></div>'+btn('weight','Записать вес','secondary')+'</div>'+
      (latest?'<div class="progress-current"><strong>'+format(latest.kg,2)+' <small>кг</small></strong><span>Последняя запись · '+compactDay(latest.day)+'</span></div>'+
      '<p class="hint">Последние 30 дней</p>'+trend(timespan)+
      '<details><summary>Измерения за 30 дней</summary><ul class="progress-history">'+timespan.rows.slice().reverse().map(({day,kg})=>'<li>'+
        btn('weight:'+day,'<span>'+compactDay(day)+'</span><b>'+format(kg,2)+' кг</b>','setting')+'</li>').join("")+'</ul></details>':
      '<p class="hint">За последние 30 дней измерений нет. Если тебе удобно, добавь первое.</p>')+
      '<p class="hint">Вес не отправляется в облако и не входит в копию дневника.</p></article>';
  }
  return Object.freeze({prefix,read,write,weekly,averages,remaining,weightCard});
})(typeof Diary!=="undefined"?Diary:require("./core.js"));
if(typeof module!=="undefined") module.exports=RacionProgress;
