"use strict";
/* Guest records are separate. Firebase alone persists opted-in credentials. */
const RacionCloud = (() => {
  const cdn="https://www.gstatic.com/firebasejs/13.5.1/";
  let config=null, configState="initial", configRequest=null;
  let active=null, busy=false, reading=null, refreshPending=false;
  const flag="racion:auth:remember:v1", authWork={};
  const optedIn=()=>{try{return localStorage.getItem(flag)==="1";}catch{return false;}};
  let gate=optedIn()?"restoring":null, restoreTurn=0, restoreWork=false, paused=false, signingOut=false;
  const clearFlag=()=>{try{localStorage.removeItem(flag);}catch{}};
  const maxBytes=900000;
  const restoreDeadline=(task,ms=12000)=>{
    let timer;
    return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("restore-timeout")),ms);})])
      .finally(()=>clearTimeout(timer));
  };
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
  function loadConfig(){
    if(configRequest)return configRequest;
    configRequest=fetchConfig().finally(()=>{configRequest=null;});
    return configRequest;
  }
  async function fetchConfig(){
    configState="loading";
    try{
      const options={cache:"no-store",credentials:"omit",redirect:"error"};
      if(typeof AbortSignal.timeout==="function")options.signal=AbortSignal.timeout(10000);
      const response=await fetch("./firebase-config.json",options);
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
  function services(remembered=false){
    if(!config)fail("Вход по почте пока не подключён.");
    const name=remembered?"racion-device":"racion";
    return authWork[name]??=(async()=>{
    const [F,A]=await Promise.all([import(cdn+"firebase-app.js"),import(cdn+"firebase-auth.js")]);
    const app=F.initializeApp(config,name);
    // The existing auth instance remains temporary and can never consume saved credentials.
    const auth=A.initializeAuth(app,{persistence:remembered?A.indexedDBLocalPersistence:A.inMemoryPersistence});
    auth.languageCode="ru";
    const service={app,A,auth,remembered};
    A.onAuthStateChanged(auth,user=>{
      if(active?.service===service&&!signingOut&&user!==active.user)invalidate();
    });
    await auth.authStateReady();
    return service;
    })().catch(error=>{delete authWork[name];throw error;});
  }
  async function storeFor(user,service){
    if(!user?.emailVerified)fail("Подтверди почту перед входом.");
    if(!service.cachedStore){
      const S=await import(cdn+"firebase-firestore-lite.js");
      const store=S.getFirestore(service.app);
      service.cachedStore={S,store};
    }
    const {S,store}=service.cachedStore;
    return {S,store,ref:S.doc(store,"diaries",user.uid)};
  }
  function checkUser(user,service){
    if(!user?.emailVerified||service.auth.currentUser!==user)fail("Вход изменился. Данные не будут показаны в этой вкладке.");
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
  async function readDiary(user,service){
    checkUser(user,service);
    const {S,ref}=await storeFor(user,service);
    const {revision,diary}=unpack(await S.getDoc(ref));
    checkUser(user,service);
    return {revision,diary};
  }
  function openDiary(user,service,{revision,diary}){
    checkUser(user,service);
    active={user,service,revision,phase:"ready"};
    gate=null;paused=false;
    refreshPending=false;
    switchDiary(diary);
  }
  function invalidate(){
    active=null;reading=null;refreshPending=false;
    gate="changed";paused=true;++restoreTurn;
    document.getElementById("toast").hidden=true;
    switchDiary(null);
  }
  async function restore(){
    if(restoreWork||active||paused||!gate)return;
    if(!navigator.onLine){gate="offline";render();return;}
    const turn=++restoreTurn; restoreWork=true;gate="restoring";render();
    try{
      const restored=await restoreDeadline((async()=>{
        if(!config)await loadConfig();
        if(!config)fail("Конфигурация входа недоступна.");
        const service=await services(true), user=service.auth.currentUser;
        if(turn!==restoreTurn)return null;
        if(!user||!user.emailVerified)return {ended:true};
        // Ask Firebase for a fresh token before exposing an old remembered diary.
        await service.A.getIdToken(user,true);
        if(turn!==restoreTurn)return null;
        const snapshot=await readDiary(user,service);
        return {service,user,snapshot};
      })());
      if(turn===restoreTurn){
        if(!navigator.onLine){gate="offline";render();}
        else if(restored?.ended){
          clearFlag();gate="ended";render();
        }else if(restored)openDiary(restored.user,restored.service,restored.snapshot);
      }
    }catch(error){
      if(turn===restoreTurn){
        ++restoreTurn;
        if(["auth/user-token-expired","auth/invalid-user-token","auth/user-disabled","auth/user-not-found"].includes(error?.code)){
          clearFlag();gate="ended";
        }else gate=navigator.onLine?"waiting":"offline";
        render();
      }
    }finally{
      restoreWork=false;
      if(gate==="restoring"&&turn!==restoreTurn&&!paused)queueMicrotask(restore);
    }
  }
  function gateContent(){
    const texts={
      restoring:["Восстанавливаем вход…","Гостевой дневник не откроется вместо аккаунта."],
      offline:["Нет интернета","Когда сеть вернётся, продолжим восстановление входа. Прямо сейчас можно открыть отдельный гостевой дневник."],
      waiting:["Не удалось восстановить вход","Проверь интернет и повтори. Гостевой дневник хранится отдельно."],
      changed:["Вход изменился","Этот аккаунт закрыт в другой вкладке или сеанс закончился. Чтобы не смешивать данные, прежняя форма закрыта."],
      ended:["Сохранённый вход завершился","На этом устройстве больше нет действующего входа. Гостевые записи сохранены."]
    };
    const [title,text]=texts[gate];
    return '<article class="chart" id="authRestore"><h1>'+title+'</h1><p role="status">'+text+'</p>'+
      ((gate==="waiting"||gate==="changed"&&optedIn())?btn("auth:restore","Проверить вход","primary"):"")+
      btn("auth:guest","Открыть гостевой дневник","secondary")+'</article>';
  }
  async function refresh(manual=false){
    const session=active;
    if(!session||!refreshPending||busy||reading||sheet.open||!navigator.onLine||document.hidden){drawStatus();return;}
    refreshPending=false;
    const read={session,revision:session.revision};
    reading=read;drawStatus();
    try{
      const {S,ref}=await storeFor(session.user,session.service);
      checkUser(session.user,session.service);
      const {revision,diary}=unpack(await S.getDoc(ref));
      if(active!==session)return;
      checkUser(session.user,session.service);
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
      const {user,revision,service}=session;
      checkUser(user,service);
      const payload=JSON.stringify(next);
      if(new TextEncoder().encode(payload).length>maxBytes)fail("Слишком большой дневник для облака (до 900 КБ). Скачай копию. Данные не изменены.");
      const {S,store,ref}=await storeFor(user,service);
      await S.runTransaction(store,async tx=>{
        const current=unpack(await tx.get(ref));
        checkUser(user,service);
        if(session!==active||current.revision!==revision){
          refreshPending=true;
          fail("На другом устройстве есть изменения. Запись не сохранена. Закрой форму, дождись обновления и повтори действие.");
        }
        checkSource();
        tx.set(ref,{schema:1,revision:revision+1,payload,updatedAt:S.serverTimestamp()});
      });
      checkUser(user,service);
      if(session!==active)fail("Вкладка переключилась. Результат записи проверь в прежнем аккаунте.");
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
      if(active!==session)return;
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
        '<p class="hint">Дневник проверяет облако при возвращении во вкладку или после подключения к сети. Открытая форма не заменяется. '+
        (active.service.remembered?"Вход запомнен на этом устройстве. Выйди перед тем, как передать его другому человеку.":"Вход временный, до перезагрузки страницы.")+'</p>'+
        btn("auth:refresh","Обновить","primary")+btn("auth:merge","Добавить гостевые записи","secondary")+
        btn("auth:logout","Выйти в гостевой режим","secondary"));
    }else if(config){
      card('<h3>Гостевой дневник</h3><p class="hint">Войди, чтобы вести отдельный дневник на разных устройствах. Гостевые записи останутся только здесь.</p>'+
        (optedIn()?btn("auth:restore","Восстановить запомненный вход","primary"):"")+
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
  const withAuthLock=fn=>navigator.locks?navigator.locks.request("racion:auth:device:v1",fn):fn();
  async function remember(user){
    return withAuthLock(async()=>{
      if(!window.indexedDB)fail("Браузер не разрешил запомнить вход.");
      const service=await services(true), {A,auth}=service;
      const previous=auth.currentUser;
      if(previous&&previous.uid!==user.uid)
        fail("На устройстве уже запомнен другой аккаунт. Чтобы запомнить новый, сначала выйди из прежнего.");
      try{
        // The SDK handles persistence and credentials; only the consent bit belongs to Рацион.
        await A.setPersistence(auth,A.indexedDBLocalPersistence);
        await A.updateCurrentUser(auth,user);
        checkUser(auth.currentUser,service);
        localStorage.setItem(flag,"1");
        return service;
      }catch(error){
        if(!previous&&auth.currentUser?.uid===user.uid)
          await A.signOut(auth).catch(()=>{});
        throw error;
      }
    });
  }
  async function authenticate(mode,data){
    if(busy||active||gate)return;
    busy=true;let temporary=null;
    try{
      if(!navigator.onLine)fail("Для работы с аккаунтом нужен интернет.");
      temporary=await services();
      const {A,auth}=temporary, email=data.email.trim();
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
      const snapshot=await readDiary(user,temporary);
      let note="Открыт облачный дневник", service=temporary;
      if(mode==="login"&&data.remember==="yes"){
        try{service=await remember(user);note="Вход запомнен на этом устройстве";}
        catch(error){note="Вход временный. "+(error instanceof Notice?error.message:"Браузер не разрешил его запомнить.");}
      }
      const confirmed=service.auth.currentUser;
      if(confirmed?.uid!==user.uid)fail("Вход изменился. Открой аккаунт заново.");
      openDiary(confirmed,service,snapshot);
      tell(note);
    }catch(error){throw new Error(friendly(error));}
    finally{
      try{if(temporary&&active?.service!==temporary&&temporary.auth.currentUser)
        await temporary.A.signOut(temporary.auth).catch(()=>{});}
      finally{busy=false;}
    }
  }
  const labels={login:"Войти",register:"Создать аккаунт",reset:"Сбросить пароль",verify:"Отправить письмо"};
  function form(mode){
    const create=mode==="register",reset=mode==="reset";
    const text=reset?"Пришлём ссылку для смены пароля.":mode==="verify"?"Введи данные аккаунта для повторного подтверждения.":
      "Это отдельный онлайн-дневник. Гостевые записи не переносятся.";
    modal(labels[mode],'<p class="hint">'+text+'</p><label>Почта<input type="email" name="email" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="254" required></label>'+
      (reset?"":'<label>Пароль<input type="password" name="password" autocomplete="'+(create?'new-password':'current-password')+'" required maxlength="4096" '+(create?'minlength="8" placeholder="Не короче 8 символов"':'')+'></label>')+
      (mode==="login"?'<label class="checkbox"><input type="checkbox" name="remember" value="yes" aria-describedby="rememberHint">Запомнить вход на этом устройстве</label>'+
        '<p id="rememberHint" class="hint">Только на личном устройстве. После закрытия приложения вход сохранится. На общем устройстве оставь выключенным.</p>':"")+
      submit(labels[mode])+(mode==="login"?btn("auth:reset","Забыл пароль","link")+btn("auth:verify","Отправить письмо ещё раз","secondary")+btn("auth:register","Создать аккаунт","secondary"):btn("auth:login","Ко входу","secondary")),
      data=>authenticate(mode,data));
  }
  async function action(mode){
    if(busy)return;
    if(mode==="guest"&&gate){
      ++restoreTurn;paused=true;gate=null;
      switchDiary(null);return;
    }
    if(mode==="restore"&&!active&&optedIn()){
      paused=false;gate="restoring";render();return restore();
    }
    if(gate)return;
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
        const {user,service}=active;
        signingOut=true;
        const leave=async()=>{
          // Don't sign out a different account that an existing tab just opened.
          if(service.auth.currentUser!==user)fail("Аккаунт уже изменился в другой вкладке.");
          await service.A.signOut(service.auth);
          if(service.remembered)clearFlag();
        };
        try{if(service.remembered)await withAuthLock(leave);else await leave();}
        catch(error){
          if(service.auth.currentUser!==user){invalidate();return;}
          tell("Не удалось подтвердить выход. Попробуй ещё раз перед передачей устройства.");return;
        }
        active=null;reading=null;refreshPending=false;
        switchDiary(null);
        tell("Открыт гостевой дневник");
      }
    }catch(error){tell(friendly(error));}
    finally{busy=false;signingOut=false;}
  }
  addEventListener("online",()=>{
    if(configState==="missing")configState="initial";
    if(active)requestRefresh();
    else if(gate&&!paused&&optedIn())restore();
    else draw();
  });
  addEventListener("offline",()=>{
    if(gate==="restoring"||gate==="waiting"){gate="offline";render();}
    else if(active)drawStatus();else draw();
  });
  addEventListener("storage",e=>{
    if((e.key!==flag&&e.key!==null)||optedIn())return;
    if(active?.service.remembered&&!signingOut)invalidate();
  });
  addEventListener("focus",()=>{if(!document.hidden)requestRefresh();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)requestRefresh();});
  return Object.freeze({draw,drawStatus,action,save:write,afterDialog:()=>refresh(),current:()=>active,busy:()=>busy,
    blocked:()=>Boolean(gate),gateContent,start:()=>{if(gate)restore();}});
})();
