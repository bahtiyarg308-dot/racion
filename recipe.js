"use strict";
/* Cooked-batch calculation. The saved result is a normal immutable product snapshot. */
const RacionRecipe = ((Diary) => {
  const keys=['k','p','f','c'], maxIngredients=50, maxGrams=20000;
  const unitTitle={g:'Вес ингредиента, г',ml:'Объём ингредиента, мл',portion:'Количество порций'};
  const names={p:'белков',f:'жиров',c:'углеводов'};
  const centi=n=>Math.round(n*100);
  const isPositive=(value,max)=>Number.isFinite(value)&&value>=.01&&value<=max&&centi(value)/100===value;
  const fail=text=>{throw new Error(text);};
  function calculate(title,ingredients,cookedGrams) {
    if(!Array.isArray(ingredients)||!ingredients.length)fail('Добавь хотя бы один ингредиент.');
    if(ingredients.length>maxIngredients)fail('В рецепте может быть до '+maxIngredients+' ингредиентов.');
    if(!isPositive(cookedGrams,maxGrams))fail('Введи фактический вес готового блюда от 0,01 до 20 000 г.');
    if(typeof title!=='string'||!title.trim()||title.length>64)fail('Укажи название блюда до 64 символов.');
    const total={k:0n,p:0n,f:0n,c:0n}, missing={p:false,f:false,c:false};
    let estimated=false;
    for(const entry of ingredients){
      const label=Diary.product(entry);
      if(!isPositive(entry.qty,label.unit==='portion'?100:maxGrams))fail('Укажи количество: '+label.name+'.');
      const q=BigInt(centi(entry.qty))*(label.unit==='portion'?100n:1n);
      for(const field of keys){
        if(label[field]===null){missing[field]=true;continue;}
        total[field]+=q*BigInt(centi(label[field]));
      }
      estimated ||= label.estimated;
    }
    const cooked=BigInt(centi(cookedGrams));
    // total is in millionths. Dividing by cooked centigrams yields hundredths per 100 g.
    const per100=field=>missing[field]?null:Number((2n*total[field]+cooked)/(2n*cooked))/100;
    try{
      return Diary.product({name:title,unit:'g',estimated,k:per100('k'),p:per100('p'),f:per100('f'),c:per100('c')});
    }catch(err){
      if(err.message.startsWith('Укажи название'))throw err;
      fail('На 100 г получилось слишком много калорий или БЖУ. Проверь вес готового блюда и количество ингредиентов.');
    }
  }
  function open({products,day,meal,modal,save,esc,fmt,input,numberInput,dateInput,option,icon,submit,tell}){
    const labels=products.map(item=>({...Diary.product(item),id:item.id}));
    let rows=[];
    const form=modal('Новый рецепт',
      '<p class="recipe-intro">Сложим КБЖУ всех ингредиентов и пересчитаем на 100 г готового блюда.</p>'+
      '<label>Название блюда'+input('name','','maxlength="64" placeholder="Например, курица с рисом" autocomplete="off"')+'</label>'+
      '<section class="recipe-block" aria-label="Ингредиенты"><h3>Ингредиенты</h3>'+
      '<label>Добавить из продуктов'+input('recipeSearch','','placeholder="Найди продукт по названию" maxlength="64" autocomplete="off"')+'</label>'+
      '<div class="recipe-list" data-part="choices"></div><div class="recipe-ingredients" data-part="ingredients"></div>'+
      '<p class="hint">Вводи вес сырого или готового продукта в соответствии с его названием. Для жидкости и штучных продуктов используй единицу с этикетки.</p></section>'+
      '<label>Фактический вес готового блюда, г'+numberInput('cooked','', 'Взвесь без посуды')+'</label>'+
      '<div class="recipe-preview" data-part="preview"></div>'+
      '<label class="checkbox"><input type="checkbox" name="log">Сразу записать порцию</label>'+
      '<div class="recipe-portion" data-part="portion" hidden>'+
      '<label>Вес порции, г'+numberInput('portion','', 'Например, 250')+'</label>'+
      '<div class="pair"><label>Приём пищи<select name="meal">'+Diary.meals.map((name,i)=>option(i,name,i===meal)).join('')+'</select></label>'+
      '<label>Дата'+dateInput(day)+'</label></div>'+
      '<p class="hint" data-part="portionPreview"></p></div>'+
      submit('Сохранить блюдо'),values=> {
        const output=calculate(values.name,rows.map(r=>({...r.label,qty:Diary.parse(r.qty)})),Diary.parse(values.cooked));
        let entry=null;
        if(values.log){
          const qty=Diary.parse(values.portion);
          if(!isPositive(qty,Diary.parse(values.cooked)))fail('Вес порции должен быть больше нуля и не больше веса готового блюда.');
          entry=Diary.entry({...output,id:Diary.id(),qty,day:values.day,meal:Number(values.meal)});
        }
        return save({...output,id:Diary.id()},entry,tell);
      });
    const el=name=>form.querySelector('[data-part="'+name+'"]');
    const normalize=s=>s.toLowerCase().replaceAll('ё','е').trim();
    const search=form.elements.recipeSearch, preview=el('preview'), portionPreview=el('portionPreview'), error=form.querySelector('#error');
    const renderChoices=()=>{
      const q=normalize(search.value);
      if(!q){el('choices').innerHTML='';return;}
      const terms=q.split(/\s+/), found=labels.filter(item=>terms.every(t=>normalize(item.name).includes(t))).slice(0,8);
      el('choices').innerHTML=found.length?found.map(x=>
        '<button type="button" class="recipe-choice" data-recipe-pick="'+esc(x.id)+'"><span>'+esc(x.name)+
        '<small>'+(x.estimated?'≈ ':'')+fmt(x.k)+' ккал на '+Diary.units[x.unit]+'</small></span>'+icon('plus',18)+'</button>').join(''):
        '<p class="hint recipe-no-match">Не нашли продукт. Сначала добавь его в «Продукты».</p>';
    };
    const renderRows=()=>{
      el('ingredients').innerHTML=rows.length?rows.map((row,index)=>{
        const id=row.id,x=row.label;
        return '<article class="recipe-ingredient" data-row="'+id+'"><div class="row"><b>'+esc(x.name)+'</b>'+
          '<button type="button" class="round" data-recipe-remove="'+id+'" aria-label="Убрать ингредиент '+(index+1)+'">'+icon('close',17)+'</button></div>'+
          '<label>'+unitTitle[x.unit]+'<input type="text" inputmode="decimal" autocomplete="off" maxlength="12" value="'+esc(row.qty)+'" data-recipe-qty="'+id+'" placeholder="Количество"></label></article>';
      }).join(''):'<p class="hint recipe-empty">Добавь первый ингредиент через поиск.</p>';
    };
    function update(){
      let result;
      el('portion').hidden=!form.elements.log.checked;
      form.elements.day.disabled=!form.elements.log.checked;
      try{
        // Nutritional preview is available before entering the recipe name.
        result=calculate('Готовое блюдо',rows.map(r=>({...r.label,qty:Diary.parse(r.qty)})),Diary.parse(form.elements.cooked.value));
      }catch(err){
        preview.innerHTML='<small>'+esc(err.message)+'</small>';portionPreview.textContent='';return;
      }
      const fields=[['p','Белки'],['f','Жиры'],['c','Углеводы']];
      const missing=fields.filter(([k])=>result[k]===null).map(([k])=>names[k]);
      preview.innerHTML='<small>На 100 г готового блюда</small><strong>'+(result.estimated?'≈ ':'')+fmt(result.k)+' ккал</strong>'+
        '<div class="macros">'+fields.map(([k,label])=>'<div><small>'+label+'</small><b>'+(result[k]===null?'—':fmt(result[k])+' г')+'</b></div>').join('')+'</div>'+
        (missing.length?'<p class="hint recipe-incomplete">Неполное БЖУ. Не хватает данных для расчёта '+missing.join(', ')+'.</p>':'');
      const grams=Diary.parse(form.elements.portion.value);
      portionPreview.textContent=isPositive(grams,Diary.parse(form.elements.cooked.value))
        ?'В порции '+fmt(grams)+' г: '+(result.estimated?'≈ ':'')+fmt(Diary.sum([{...result,qty:grams}]).k)+' ккал.'
        :'Введи вес порции, не больше веса готового блюда.';
    }
    search.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.isComposing)return;
      e.preventDefault();
      el('choices').querySelector('button')?.click();
    });
    form.addEventListener('input',e=>{
      if(error)error.hidden=true;
      if(e.target===search){renderChoices();return;}
      const id=e.target.dataset.recipeQty;
      if(id){const row=rows.find(x=>x.id===id);if(row)row.qty=e.target.value;}
      update();
    });
    form.addEventListener('click',e=>{
      const pick=e.target.closest('button[data-recipe-pick]');
      const remove=e.target.closest('button[data-recipe-remove]');
      if((!pick&&!remove)||form.dataset.busy)return;
      if(error)error.hidden=true;
      if(pick){
        if(rows.length>=maxIngredients){tell('В рецепте может быть до '+maxIngredients+' ингредиентов.');return;}
        const label=labels.find(x=>x.id===pick.dataset.recipePick);
        if(!label)return;
        const id=Diary.id();
        rows.push({id,label,qty:''});search.value='';renderChoices();renderRows();
        form.querySelector('[data-recipe-qty="'+id+'"]').focus();
      }else{
        const id=remove.dataset.recipeRemove;
        rows=rows.filter(x=>x.id!==id);renderRows();search.focus();
      }
      update();
    });
    renderRows();update();
    return form;
  }
  return {calculate,open};
})(typeof module!=='undefined'?require('./core.js'):Diary);
if(typeof module!=='undefined')module.exports=RacionRecipe;
