"use strict";
/* Optional online diary. Guest records, credentials and Firebase state never share persistence. */
const RacionCloud = (() => {
  const cdn="https://www.gstatic.com/firebasejs/13.5.1/";
  let config=null, configState="initial", cachedAuth=null, cachedStore=null;
  let active=null, busy=false, reading=null, refreshPending=false;
  const maxBytes=900000;
  class Notice extends Error {}
  const fail=text=>{throw new Notice(text);};
  function friendly(error) {
    if(error instanceof Notice)return error.message;
    switch(error?.code){
      case "auth/too-many-requests": return "Слишком много попыток. Попробуй позже.";
      case "auth/invalid-email": return "Проверь адрес почты.";
      case "auth/weak-password": case "auth/password-does-not-meet-requirements":
        return "Выбери более сложный пароль: от 8 символов, с буквами и цифрами.";
      case "auth/invalid-credential": case "auth/user-not-found": case "auth/wrong-password":
      case "auth/invalid-login-credentials": return "Не удалось войти. Проверь почту и пароль.";
      case "auth/email-already-in-use":
        return "Не получилось создать аккаунт. Попробуй войти или восстановить пароль.";
      case "auth/invalid-api-key": case "auth/operation-not-allowed": case "auth/configuration-not-found":
        return "Вход по почте пока не подключён. Можно пользоваться гостевым дневником.";
      case "unauthenticated": case "permission-denied": case "auth/user-token-expired":
        return "Нет доступа к облачному дневнику. Выйди и войди снова.";
      default: return "Не удалось связаться с облаком. Проверь интернет и повтори попытку.";
    }
  }
  async function loadConfig(){
    configState="loading";
    try{
      const response=await fetch("./firebase-config.json",{cache:"no-store",credentials:"omit",redirect:"error"});
      if(!response.ok)throw Error();
      const {apiKey,authDomain,projectId,appId}=await response.json();
      // Only a dedicated Рацион project; no alternate API endpoints or secrets from runtime data.
      if(/^(?=.{6,30}$)(?=.*racion)[a-z][a-z0-9-]*[a-z0-9]$/.test(projectId) &&
         authDomain===projectId+".firebaseapp.com" && /^AIza[\w-]{35}$/.test(apiKey) &&
         /^1:\d+:web:[a-f0-9]+$/.test(appId))config=Object.freeze({apiKey,authDomain,projectId,appId});
      configState=config?"ready":"disabled";
    }catch{configState="missing";}
    draw();
  }
  async function services(){
    if(!config)fail("Вход по почте пока не подключён.");
    if(cachedAuth)return cachedAuth;
    const [F,A]=await Promise.all([import(cdn+"firebase-app.js"),import(cdn+"firebase-auth.js")]);
    const app=F.initializeApp(config,"racion");
    // A login lasts one page lifetime and cannot replace another tab's session.
    const auth=A.initializeAuth(app,{persistence:A.inMemoryPersistence});
    auth.languageCode="ru";
    cachedAuth={app,A,auth};
    return cachedAuth;
  }
  async function storeFor(user){
    if(!user?.emailVerified)fail("Подтверди почту перед входом.");
    if(!cachedStore){
      const S=await import(cdn+"firebase-firestore-lite.js");
      const store=S.getFirestore(cachedAuth.app);
      cachedStore={S,store};
    }
    const {S,store}=cachedStore;
    return {S,store,ref:S.doc(store,"diaries",user.uid)};
  }
  function checkUser(user){
    if(!user?.emailVerified||cachedAuth.auth.currentUser!==user)fail("Войди заново. Данные не изменены.");
  }
  function unpack(snap){
    if(!snap.exists())return {revision:0,diary:D.fresh()};
    const data=snap.data();
    try{
      if(data.schema!==1||!Number.isSafeInteger(data.revision)||data.revision<1||
          typeof data.payload!=="string"||new TextEncoder().encode(data.payload).length>maxBytes)throw Error();
      return {revision:data.revision,diary:D.validate(JSON.parse(data.payload))};
    }catch{fail("Облачная копия повреждена или требует обновления приложения. Она не изменена.");}
  }
  async function load(user){
    checkUser(user);
    const {S,ref}=await storeFor(user);
    const {revision,diary}=unpack(await S.getDoc(ref));
    checkUser(user);
    active={user,revision,phase:"ready"};
    refreshPending=false;
    switchDiary(diary);
  }
  async function refresh(manual=false){
    const session=active;
    if(!session||!refreshPending||busy||reading||sheet.open||!navigator.onLine||document.hidden){drawStatus();return;}
    refreshPending=false;
    const read={session,revision:session.revision};
    reading=read;drawStatus();
    try{
      const {S,ref}=await storeFor(session.user);
      checkUser(session.user);
      const {revision,diary}=unpack(await S.getDoc(ref));
      if(active!==session)return;
      checkUser(session.user);
      // Fetches never own the current form, and cannot race with a save or account switch.
      if(busy||sheet.open||document.hidden||!navigator.onLine||session.revision!==read.revision){
        refreshPending=true;return;
      }
      if(revision<session.revision)fail("Версия облачного дневника неожиданно изменилась. Выйди и войди снова.");
      const changed=revision!==session.revision;
      session.revision=revision;
      session.phase=(changed||session.phase!=="saved")?"ready":"saved";
      if(changed)replaceCloudDiary(diary);
      if(manual)tell(changed?"Изменения загружены":"Дневник уже актуален");
    }catch(error){
      if(active===session){
        session.phase=session.phase==="unknown"?"unknown":"read-error";
        if(manual&&!sheet.open)tell(friendly(error));
      }
    }finally{
      if(reading===read)reading=null;
      drawStatus();
      queueMicrotask(()=>refresh());
    }
  }
  function requestRefresh(manual=false){
    if(active)refreshPending=true;
    return refresh(manual);
  }
  async function write(next,checkSource=()=>{}){
    const session=active;
    if(!session||busy)throw new Error("Дождись завершения предыдущего действия.");
    busy=true;const previous=session.phase;session.phase="saving";drawStatus();
    try{
      if(!navigator.onLine)fail("Нет интернета. Запись не отправлена. Оставь форму открытой и повтори попытку после подключения.");
      const {user,revision}=session;
      checkUser(user);
      const payload=JSON.stringify(next);
      if(new TextEncoder().encode(payload).length>maxBytes)fail("Слишком большой дневник для облака (до 900 КБ). Скачай копию. Данные не изменены.");
      const {S,store,ref}=await storeFor(user);
      await S.runTransaction(store,async tx=>{
        const current=unpack(await tx.get(ref));
        checkUser(user);
        if(session!==active||current.revision!==revision){
          refreshPending=true;
          fail("На другом устройстве есть изменения. Запись не сохранена. Закрой форму, дождись обновления и повтори действие.");
        }
        checkSource();
        tx.set(ref,{schema:1,revision:revision+1,payload,updatedAt:S.serverTimestamp()});
      });
      session.revision++;
      session.phase="saved";
    }catch(error){
      session.phase=error instanceof Notice?previous:"unknown";
      refreshPending||=!(error instanceof Notice);
      throw new Error(error instanceof Notice?error.message:
        "Нет подтверждения записи. "+friendly(error)+" Обнови дневник перед повтором.");
    }finally{busy=false;drawStatus();queueMicrotask(()=>refresh());}
  }
  function guestSnapshot(){
    let raw;
    try{raw=localStorage.getItem(D.key);}
    catch{fail("Нет доступа к гостевому дневнику в этом браузере.");}
    try{return {raw,diary:raw===null?D.fresh():D.validate(JSON.parse(raw))};}
    catch{fail("Гостевая копия повреждена. Сначала восстанови или скачай её в гостевом режиме.");}
  }
  function mergePreview(remote,guest){
    const additions={entries:0,products:0,favorites:0,goal:0};
    const conflicts=[];
    const seen=new Map();
    for(const group of ["entries","products"])for(const item of remote[group])seen.set(item.id,{group,item});
    const append=group=>remote[group].concat(guest[group].filter(item=>{
      const prior=seen.get(item.id);
      if(prior){
        if(prior.group!==group||JSON.stringify(prior.item)!==JSON.stringify(item))conflicts.push(item.id);
        return false;
      }
      additions[group]++;return true;
    }));
    const entries=append("entries"),products=append("products");
    if(conflicts.length)fail("Есть несовпадающие копии с одинаковыми ID ("+conflicts.length+"). Ничего не отправлено. Сохрани обе копии перед ручной сверкой.");
    const favorites=[...new Set([...remote.favorites,...guest.favorites])];
    additions.favorites=favorites.length-remote.favorites.length;
    const goal=remote.goal??guest.goal;
    additions.goal=Number(goal!==remote.goal);
    const next=D.validate({...remote,entries,products,favorites,goal});
    return {next,additions,keepGoal:remote.goal!==null&&guest.goal!==null&&remote.goal!==guest.goal};
  }
  function merge(){
    if(!navigator.onLine)fail("Для переноса гостевых записей нужен интернет.");
    const session=active, revision=session.revision;
    const guest=guestSnapshot(), {next,additions,keepGoal}=mergePreview(db,guest.diary);
    if(!Object.values(additions).some(Boolean)){
      tell(keepGoal?"В облаке уже есть эти данные; облачная цель не меняется.":"Новых гостевых данных для переноса нет.");
      return;
    }
    const summary="Будет добавлено: записей — "+additions.entries+", продуктов — "+additions.products+", избранного — "+additions.favorites+". "+
      (keepGoal?"Облачная цель не меняется. ":additions.goal?"Гостевая цель добавится, так как облачная не задана. ":"");
    confirmAction("Объединить дневники?","В аккаунт "+session.user.email+" будут отправлены данные гостя из этого браузера. "+
      summary+" Облачные записи не заменяются, гостевые остаются на устройстве.", "Объединить",async()=>{
      const checkSource=()=>{
        if(guestSnapshot().raw!==guest.raw)fail("Гостевой дневник изменился. Открой перенос заново. Данные не отправлены.");
      };
      if(active!==session||session.revision!==revision)fail("Дневник изменился. Открой перенос заново.");
      checkSource();
      await write(next,checkSource);
      db=next;sheet.close();render();tell("Дневники объединены");
    });
  }
  function drawStatus(){
    let status=document.getElementById("cloudMode");
    const formStatus=document.getElementById("cloudFormStatus");
    if(!active)status?.remove();
    else{
      if(!status){
        status=document.createElement("button");status.id="cloudMode";status.type="button";
        status.className="link";status.dataset.act="settings";status.style.overflowWrap="anywhere";status.style.maxWidth="100%";
        status.setAttribute("aria-live","polite");
        main.before(status);
      }
      const text=!navigator.onLine?"Нет сети · только чтение":
        active.phase==="saving"?"Сохраняем в облаке…":
        refreshPending&&sheet.open?"Обновление после закрытия формы":
        reading?.session===active?"Проверяем облако…":
        active.phase==="unknown"?"Запись не подтверждена · обнови дневник":
        active.phase==="read-error"?"Облако недоступно · обнови дневник":
        active.phase==="saved"?"Сохранено в облаке":"В облаке";
      const label=text+" · "+active.user.email;
      if(status.textContent!==label)status.textContent=label;
      if(formStatus&&formStatus.textContent!==text)formStatus.textContent=text;
    }
  }
  function draw(){
    drawStatus();
    const node=document.getElementById("account");
    if(!node)return;
    const card=html=>{node.innerHTML='<article class="chart">'+html+'</article>';};
    if(active){
      card('<h3>Облачный дневник</h3><b style="overflow-wrap:anywhere">'+esc(active.user.email)+'</b>'+
        '<p class="hint">Дневник проверяет облако при возвращении во вкладку или после подключения к сети. Открытая форма не заменяется. После перезагрузки страницы нужно войти заново.</p>'+
        btn("auth:refresh","Обновить","primary")+btn("auth:merge","Добавить гостевые записи","secondary")+
        btn("auth:logout","Выйти в гостевой режим","secondary"));
    }else if(config){
      card('<h3>Гостевой дневник</h3><p class="hint">Войди, чтобы вести отдельный дневник на разных устройствах. Гостевые записи останутся только здесь.</p>'+
        btn("auth:login","Войти по почте","primary")+btn("auth:register","Создать аккаунт","secondary"));
    }else{
      const text=!navigator.onLine?"Для входа нужен интернет.":configState==="missing"?"Не удалось проверить доступность входа.":
        configState==="disabled"?"Вход по почте пока не подключён.":"Проверяем доступность входа…";
      card('<h3>Гостевой дневник</h3><p class="hint">'+text+'</p>'+
        (configState==="missing"&&navigator.onLine?btn("auth:retry","Повторить","secondary"):""));
      if(configState==="initial"&&navigator.onLine&&location.protocol!=="file:")loadConfig();
      if(location.protocol==="file:")node.hidden=true;
    }
  }
  function info(title,text,email){
    modal(title,'<p>'+esc(text)+'</p>'+btn('auth:login','Войти','primary')+
      (email?btn('auth:verify','Отправить письмо ещё раз','secondary'):""));
  }
  async function authenticate(mode,data){
    if(busy||active)return;
    busy=true;
    try{
      if(!navigator.onLine)fail("Для работы с аккаунтом нужен интернет.");
      const {A,auth}=await services(), email=data.email.trim();
      if(mode==="reset"){
        try{await A.sendPasswordResetEmail(auth,email);}
        catch(error){if(error.code!=="auth/user-not-found")throw error;}
        info("Проверь почту","Если аккаунт существует, придёт ссылка для сброса пароля. Проверь также папку «Спам».");
        return;
      }
      const create=mode==="register";
      const {user}=await (create?A.createUserWithEmailAndPassword:A.signInWithEmailAndPassword)(auth,email,data.password);
      if(!user.emailVerified){
        const address=user.email||email;
        let message="Подтверждение нужно для "+address+". Перейди по ссылке из письма и войди снова. Если письма нет, проверь «Спам» или запроси его ещё раз.";
        if(create||mode==="verify"){
          try{
            await A.sendEmailVerification(user);
            message="Запрос на письмо для "+address+" принят. Проверь «Входящие» и «Спам». После подтверждения войди снова.";
          }catch(error){
            message="Не удалось запросить письмо для "+address+". "+friendly(error);
          }
        }
        info("Подтверди почту",message,true);
        return;
      }
      await load(user);
      tell("Открыт облачный дневник");
    }catch(error){throw new Error(friendly(error));}
    finally{
      try{if(!active&&cachedAuth?.auth.currentUser)await cachedAuth.A.signOut(cachedAuth.auth);}
      finally{busy=false;}
    }
  }
  const labels={login:"Войти",register:"Создать аккаунт",reset:"Сбросить пароль",verify:"Отправить письмо"};
  function form(mode){
    const create=mode==="register",reset=mode==="reset";
    const text=reset?"Пришлём ссылку для смены пароля.":mode==="verify"?"Введи данные аккаунта для повторного подтверждения.":
      "Это отдельный онлайн-дневник в Firebase. Гостевые записи не переносятся. Вход действует до перезагрузки страницы.";
    modal(labels[mode],'<p class="hint">'+text+'</p><label>Почта<input type="email" name="email" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="254" required></label>'+
      (reset?"":'<label>Пароль<input type="password" name="password" autocomplete="'+(create?'new-password':'current-password')+'" required maxlength="4096" '+(create?'minlength="8" placeholder="Не короче 8 символов"':'')+'></label>')+
      submit(labels[mode])+(mode==="login"?btn("auth:reset","Забыл пароль","link")+btn("auth:verify","Отправить письмо ещё раз","secondary")+btn("auth:register","Создать аккаунт","secondary"):btn("auth:login","Ко входу","secondary")),
      data=>authenticate(mode,data));
  }
  async function action(mode){
    if(busy)return;
    if(!active){
      if(mode==="retry")return loadConfig();
      if(config&&Object.hasOwn(labels,mode))form(mode);
      return;
    }
    if(mode==="refresh"){
      if(!navigator.onLine)return tell("Для обновления нужен интернет.");
      return requestRefresh(true);
    }
    if(mode==="merge"){
      try{merge();}catch(error){tell(friendly(error));}return;
    }
    busy=true;
    try{
      if(mode==="logout"){
        await cachedAuth.A.signOut(cachedAuth.auth);
        active=null;reading=null;refreshPending=false;
        switchDiary(null);
        tell("Открыт гостевой дневник");
      }
    }catch(error){tell(friendly(error));}
    finally{busy=false;}
  }
  addEventListener("online",()=>{
    if(configState==="missing")configState="initial";
    if(active)requestRefresh();
    else draw();
  });
  addEventListener("offline",()=>{if(active)drawStatus();else draw();});
  addEventListener("focus",()=>{if(!document.hidden)requestRefresh();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)requestRefresh();});
  return Object.freeze({draw,drawStatus,action,save:write,afterDialog:()=>refresh(),current:()=>active,busy:()=>busy});
})();
