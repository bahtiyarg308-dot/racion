"use strict";
/* Meal templates are local snapshots. Diary writes stay in app.js/commit. */
const RacionMealSets = ((D) => {
  const prefix="racion:meal-sets:v1:", maxSets=50, maxItems=30;
  const scope=session=>{
    if(!session)return prefix+"guest";
    const uid=session.user?.uid;
    if(typeof uid!=="string"||!uid||uid.length>128)throw new Error("Не удалось определить аккаунт. Наборы не изменены.");
    return prefix+"uid:"+encodeURIComponent(uid);
  };
  const cleanId=id=>{
    if(typeof id!=="string"||!/^u[a-z0-9]{1,39}$/.test(id))throw new Error("Повреждён идентификатор набора.");
    return id;
  };
  function snapshot(item) {
    const row=D.entry({...item,id:"u1",day:"2000-01-01",meal:0});
    const {id,day,meal,...copy}=row;
    return copy;
  }
  function clean(raw) {
    if(!raw||typeof raw.name!=="string"||!raw.name.trim()||raw.name.length>64||/[\u0000-\u001f]/.test(raw.name))throw new Error("Укажи название до 64 символов.");
    if(!Number.isInteger(raw.meal)||raw.meal<0||raw.meal>3)throw new Error("Проверь приём пищи.");
    if(!Array.isArray(raw.items)||raw.items.length===0||raw.items.length>maxItems)throw new Error("В наборе должно быть от 1 до "+maxItems+" продуктов.");
    return {id:cleanId(raw.id),name:raw.name.trim(),meal:raw.meal,items:raw.items.map(snapshot)};
  }
  function read(storage,key) {
    let raw;
    try{raw=storage().getItem(key);}
    catch{throw new Error("Нет доступа к памяти браузера. Наборы не изменены.");}
    if(raw===null)return {raw,data:[]};
    try {
      const file=JSON.parse(raw);
      if(file.version!==1||!Array.isArray(file.sets)||file.sets.length>maxSets)throw new Error();
      const sets=file.sets.map(clean);
      if(new Set(sets.map(x=>x.id)).size!==sets.length)throw new Error();
      return {raw,data:sets};
    }catch{throw new Error("Сохранённые наборы не читаются. Исходные данные не изменены.");}
  }
  async function change({storage,key,lock,valid},mutate) {
    const save=()=>{
      if(!valid())throw new Error("Режим дневника изменился. Наборы не изменены.");
      const {raw,data}=read(storage,key);
      const next=mutate(data).map(clean);
      if(next.length>maxSets)throw new Error("Можно сохранить до "+maxSets+" наборов. Удали ненужный и попробуй снова.");
      if(new Set(next.map(x=>x.id)).size!==next.length)throw new Error("Наборы не сохранены. Попробуй ещё раз.");
      try {
        const cache=storage();
        if(cache.getItem(key)!==raw)throw new Error("Данные изменились.");
        cache.setItem(key,JSON.stringify({version:1,sets:next}));
      }catch{throw new Error("Не удалось сохранить наборы. Проверь доступ к памяти и не открывай форму в двух вкладках одновременно.");}
      return next;
    };
    return lock?lock(key,save):save();
  }
  function repeat(set,quantities,day,meal) {
    const draft=clean(set);
    if(!Array.isArray(quantities)||quantities.length!==draft.items.length)throw new Error("Проверь количество продуктов.");
    return draft.items.map((row,i)=>{
      try{return D.entry({...row,id:D.id(),day,meal,qty:D.parse(quantities[i])});}
      catch(err){throw new Error(row.name+": "+err.message);}
    });
  }
  function start(ctx) {
    const key=scope(ctx.session);
    let list=()=>read(ctx.storage,key).data;
    const valid=()=>ctx.session===ctx.current()&&!ctx.busy();
    const settings={storage:ctx.storage,key,valid,lock:ctx.lock};
    const hint='<p class="hint">Наборы хранятся только в этом браузере, отдельно для гостя и каждого аккаунта. Они не входят в копию дневника.</p>';
    function show(){
      const items=list();
      ctx.modal("Сохранённые наборы",hint+(items.length?
        '<div class="mealset-list">'+items.map(item=>
          '<div class="row">'+ctx.btn('mealset-repeat:'+item.id,'<span>'+ctx.esc(item.name)+'<small>Позиций: '+item.items.length+'</small></span>'+ctx.icon('right',17),'mealset-open')+
            ctx.btn('mealset-remove:'+item.id,ctx.icon('trash',19),'round','Удалить набор «'+ctx.esc(item.name)+'»')+'</div>').join('')+'</div>'
        :'<p class="mealset-blank">Открой приём пищи с записями и нажми «Сохранить набор».</p>'));
    }
    function capture(items,meal){
      list(); // refuse writes when a previous local file is corrupt
      const rows=items.map(snapshot);
      if(rows.length===0)throw new Error("В этом приёме пищи ещё нет продуктов.");
      if(rows.length>maxItems)throw new Error("В один набор можно сохранить до "+maxItems+" продуктов.");
      const initial="Мой "+D.meals[meal].toLowerCase();
      ctx.modal("Сохранить набор",'<label>Название набора'+ctx.input("name",initial,'required maxlength="64" autocomplete="off"')+'</label>'+
        '<div class="mealset-capture">'+rows.map(row=>'<p><span>'+ctx.esc(row.name)+'</span><small>'+ctx.fmt(row.qty)+' '+D.unitLabels[row.unit]+'</small></p>').join('')+'</div>'+
        hint+ctx.submit("Сохранить набор"),async values=>{
          const set=clean({id:D.id(),name:values.name,meal,items:rows});
          await change(settings,current=>[set,...current]);
          ctx.finish("Набор сохранён");
        });
    }
    function edit(id){
      const set=list().find(x=>x.id===id);
      if(!set)throw new Error("Набор не найден.");
      const preferred=ctx.meal??set.meal;
      const label={g:"Вес, г",ml:"Объём, мл",portion:"Порции"};
      const f=ctx.modal("Повторить набор",'<div class="mealset-title">'+ctx.esc(set.name)+'</div>'+
        '<div class="pair"><label>Приём пищи<select name="meal">'+D.meals.map((name,i)=>ctx.option(i,name,i===preferred)).join('')+'</select></label>'+
        '<label>Дата'+ctx.dateInput(ctx.day)+'</label></div>'+
        '<div class="mealset-edit">'+set.items.map((x,i)=>
          '<label class="mealset-amount"><span>'+ctx.esc(x.name)+'<small>'+label[x.unit]+'</small></span>'+ctx.numberInput("qty"+i,x.qty)+'</label>').join('')+'</div>'+
        '<div class="mealset-total" data-part="mealset-total"></div>'+
        ctx.submit("Добавить набор"),async values=>{
          if(!valid())throw new Error("Режим дневника изменился. Набор не добавлен.");
          if(!list().some(x=>x.id===id))throw new Error("Набор удалён в другой вкладке.");
          const entries=repeat(set,set.items.map((_,i)=>values["qty"+i]),values.day,Number(values.meal));
          await ctx.write(entries,values.day,Number(values.meal));
        });
      function preview(){
        const total=f.querySelector('[data-part="mealset-total"]');
        try {
          const values=Object.fromEntries(new FormData(f));
          const rows=set.items.map((x,i)=>snapshot({...x,qty:D.parse(values["qty"+i])}));
          const result=D.sum(rows);
          total.innerHTML='<small>Весь набор</small><b>'+(result.estimated?'≈ ':'')+ctx.fmt(result.k)+' ккал</b>'+ctx.nutrients(result);
        }catch{total.innerHTML='<small>Введи количество для каждого продукта.</small>';}
      }
      f.addEventListener("input",preview);preview();
    }
    function remove(id){
      const item=list().find(x=>x.id===id);
      if(!item)throw new Error("Набор не найден.");
      ctx.modal("Удалить набор?",'<p>«'+ctx.esc(item.name)+'» будет удалён из этого браузера. Записи в дневнике останутся.</p>'+
        ctx.submit("Удалить набор")+ctx.btn('mealsets',"Отмена","secondary"),async()=>{
        await change(settings,current=>current.filter(x=>x.id!==id));
        ctx.finish("Набор удалён");
      },'mealsets');
    }
    return {show,capture,edit,remove};
  }
  return {prefix,scope,read,change,clean,snapshot,repeat,start};
})(typeof module!=="undefined"?require("./core.js"):Diary);
if(typeof module!=="undefined")module.exports=RacionMealSets;
