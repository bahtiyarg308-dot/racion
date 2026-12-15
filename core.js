/* Рацион: all portion math is integer, in millionths of a kcal or gram. */
"use strict";
const Diary = (() => {
  const scale = 1_000_000;
  const minDay = "1900-01-01", maxDay = "9999-12-31";
  const fields = ["k","p","f","c"];
  const macros = ["p", "f", "c"];
  const meals = ["Завтрак", "Обед", "Ужин", "Перекус"];
  const units = {g:"100 г", ml:"100 мл", portion:"порцию"};
  const unitLabels = {g:"г", ml:"мл", portion:"порц."};
  const key = "racion:diary:v1";
  const fresh = () => ({version:1, goal:null, entries:[], products:[], favorites:[]});
  const dateKey = (d = new Date()) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const asDate = key => new Date(key + "T12:00:00Z");
  const utcKey = d => [String(d.getUTCFullYear()).padStart(4,"0"),String(d.getUTCMonth()+1).padStart(2,"0"),String(d.getUTCDate()).padStart(2,"0")].join("-");
  const shift = (key,n) => {
    const d = asDate(key);
    d.setUTCDate(d.getUTCDate()+n);
    return utcKey(d);
  };
  function validDay(key) {
    return typeof key === "string" && /^\d{4}-\d\d-\d\d$/.test(key) && key >= minDay && key <= maxDay && utcKey(asDate(key)) === key;
  }
  const week = day => Array.from({length:7},(_,i)=>shift(day,i-(asDate(day).getUTCDay()+6)%7));
  const parse = (s) => {
    s = String(s).trim().replace(",",".");
    if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(s)) return NaN;
    return Number(s);
  };
  const id = () => "u" + Array.from(crypto.getRandomValues(new Uint32Array(3)), n=>n.toString(36)).join("");
  const fail = msg => {throw new Error(msg);};
  function num(v,max,min=0) {
    return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max && Math.round(v*100)/100 === v;
  }
  function product(raw) {
    if (!raw || typeof raw !== "object" || typeof raw.name !== "string" || !raw.name.trim() || raw.name.length > 64 || /[\u0000-\u001f]/.test(raw.name)) fail("Укажи название до 64 символов.");
    if (!["g","ml","portion"].includes(raw.unit)) fail("Выбери единицу измерения.");
    const portion = raw.unit === "portion";
    const max = portion ? 5000 : 1000;
    if (!num(raw.k,max)) fail("Укажи калории от 0 до " + max + ", до двух знаков после запятой.");
    const out = {name:raw.name.trim(), unit:raw.unit, k:raw.k, estimated:raw.estimated===true};
    for (const m of macros) {
      if (raw[m] !== null && !num(raw[m],portion ? 1000 : raw.unit==="ml" ? 200 : 100)) fail("Проверь БЖУ. Если данных нет, оставь поле пустым.");
      out[m] = raw[m];
    }
    return out;
  }
  function validId(s) {
    if (typeof s !== "string" || !/^u[a-z0-9]{1,39}$/.test(s)) fail("Повреждён идентификатор записи.");
    return s;
  }
  function entry(raw) {
    const out = product(raw);
    const max = out.unit === "portion" ? 100 : 20000;
    if (!num(raw.qty,max,0.01)) fail("Укажи количество от 0,01 до " + max + ", до двух знаков после запятой.");
    if (!validDay(raw.day) || !Number.isInteger(raw.meal) || raw.meal < 0 || raw.meal > 3) fail("Проверь дату и приём пищи.");
    return {...out, id:validId(raw.id), day:raw.day, meal:raw.meal, qty:raw.qty};
  }
  function validate(raw) {
    if (!raw || raw.version !== 1 || ![raw.entries,raw.products,raw.favorites].every(Array.isArray)) fail("Нужна резервная копия приложения «Рацион».");
    if (raw.entries.length>20000 || raw.products.length>1000 || raw.favorites.length>2000) fail("Слишком много записей. Сохрани копию данных.");
    if (raw.goal!==null && !num(raw.goal,99999,1)) fail("Проверь значение цели.");
    const entries = raw.entries.map(entry);
    const products = raw.products.map(p => ({...product(p), id:validId(p.id)}));
    const ids = [...entries, ...products].map(x=>x.id);
    if (new Set(ids).size !== ids.length) fail("Повторяются идентификаторы записей.");
    const known = new Set([...products,...base].map(x=>x.id));
    const favorites = [...new Set(raw.favorites.filter(x=>known.has(x)))];
    return {version:1, goal:raw.goal, entries, products, favorites};
  }
  function sum(entries) {
    const totals = {missing:{p:0,f:0,c:0}, length:entries.length, estimated:false};
    const micro = {k:0n,p:0n,f:0n,c:0n};
    for (const e of entries) {
      const qty = Math.round(e.qty*100) * (e.unit==="portion" ? 100 : 1);
      for (const n of fields) {
        if (e[n] === null) totals.missing[n]++;
        else micro[n] += BigInt(qty * Math.round(e[n]*100));
      }
      totals.estimated ||= e.estimated === true;
    }
    // Per-entry products are safe JS integers; BigInt avoids overflow when aggregating.
    for (const n of fields) totals[n] = Number(micro[n]) / scale;
    return totals;
  }
  // Generic estimates. A packaged food's own label takes precedence.
  const base = [
    ["Овсяные хлопья, сухие",370,13,7,63],
    ["Яйцо куриное, без скорлупы",143,12.6,9.5,0.7],
    ["Куриное филе, сырое",120,22.5,2.6,0],
    ["Рис белый, сухой",360,7,0.7,79],
    ["Творог 5%",121,16,5,3],
    ["Банан, без кожуры",89,1.1,0.3,22.8],
    ["Макароны, сухие",350,12,1.5,72],
    ["Гречка, сухая",343,13.3,3.4,71.5],
    ["Яблоко",52,0.3,0.2,13.8],
    ["Масло подсолнечное",899,0,99.9,0],
    ["Молоко 2,5%",52,3,2.5,4.7,"ml"],
    ["Яйцо варёное, 1 шт. ≈ 50 г",78,6.3,5.3,0.6,"portion"],
    ["Рис белый, варёный",130,2.7,0.3,28.2],
    ["Гречка, варёная",92,3.4,0.6,19.9],
    ["Макароны, варёные",158,5.8,0.9,30.9],
    ["Куриное бедро, сырое без кожи и кости",144,18.6,7.9,0],
    ["Куриное филе, запечённое без масла",165,31,3.6,0],
    ["Говядина, постная сырая",137,21,5,0],
    ["Филе индейки, сырое",114,23.7,1.5,0],
    ["Лосось, сырой",208,20.4,13.4,0],
    ["Тунец в собственном соку, без жидкости",116,25.5,0.8,0],
    ["Картофель, варёный",87,1.9,0.1,20.1],
    ["Картофель, сырой",77,2,0.1,17.5],
    ["Масло оливковое",884,0,100,0],
    ["Масло сливочное 82,5%",748,0.5,82.5,0.8],
    ["Сыр твёрдый",360,25,28,2],
    ["Кефир 1%",40,3,1,4,"ml"],
    ["Йогурт без добавок 2%",60,4.3,2,6],
    ["Сметана 15%",162,2.6,15,3.6],
    ["Хлеб пшеничный",265,9,3.2,49],
    ["Хлеб ржаной",209,6.6,1.2,40.5],
    ["Капуста белокочанная",25,1.3,0.1,5.8],
    ["Капуста пекинская",16,1.2,0.2,3.2],
    ["Помидор",18,0.9,0.2,3.9],
    ["Огурец",15,0.7,0.1,3.6],
    ["Брокколи",34,2.8,0.4,6.6],
    ["Авокадо, мякоть",160,2,14.7,8.5],
    ["Лук репчатый",40,1.1,0.1,9.3],
    ["Морковь",41,0.9,0.2,9.6],
    ["Мандарин, без кожуры",53,0.8,0.3,13.3],
    ["Апельсин, без кожуры",47,0.9,0.1,11.8],
    ["Клубника",32,0.7,0.3,7.7],
    ["Груша",57,0.4,0.1,15.2],
    ["Грецкий орех, ядра",654,15.2,65.2,13.7],
    ["Арахис",567,25.8,49.2,16.1],
    ["Зефир",320,1,0,79],
    ["Шоколад молочный",535,7.7,29.7,59.4],
    ["Сахар",400,0,0,100],
    ["Мёд",304,0.3,0,82.4],
    ["Соевый соус",60,9,0.6,5.5,"ml"],
    ["Кофе чёрный",2,0.2,0,0,"ml"],
    ["Чай чёрный без сахара",1,0,0,0.3,"ml"],
    ["Сок яблочный",46,0.1,0.1,11.3,"ml"]
  ].map(([name,k,p,f,c,unit="g"],i)=>({id:"base"+i,...product({name,k,p,f,c,unit,estimated:true})}));
  return {meals,macros,units,unitLabels,key,base,fresh,dateKey,minDay,maxDay,asDate,shift,week,validDay,parse,id,product,entry,validate,sum};
})();
if (typeof module !== "undefined") module.exports=Diary;
