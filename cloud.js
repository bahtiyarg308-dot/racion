"use strict";
/* Optional online diary. Guest records, credentials and Firebase state never share persistence. */
const RacionCloud = (() => {
  const cdn="https://www.gstatic.com/firebasejs/13.5.1/";
  let config=null, configState="initial", cachedAuth=null, cachedStore=null;
  let active=null, busy=false;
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
    active={user,revision};
    switchDiary(diary);
  }
  async function save(next){
    const session=active;
    if(!session||busy)throw new Error("Дождись завершения предыдущего действия.");
    busy=true;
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
        if(session!==active||current.revision!==revision)
          fail("На другом устройстве есть изменения. Запись не сохранена. Закрой форму, нажми «Обновить» в настройках и повтори действие.");
        tx.set(ref,{schema:1,revision:revision+1,payload,updatedAt:S.serverTimestamp()});
      });
      session.revision++;
    }catch(error){
      throw new Error(error instanceof Notice?error.message:
        "Нет подтверждения записи. "+friendly(error)+" Обнови дневник перед повтором.");
    }finally{busy=false;}
  }
  function draw(){
    const node=document.getElementById("account");
    let status=document.getElementById("cloudMode");
    if(!active)status?.remove();
    else{
      if(!status){
        status=document.createElement("button");status.id="cloudMode";status.type="button";
        status.className="link";status.dataset.act="settings";status.style.overflowWrap="anywhere";status.style.maxWidth="100%";
        main.before(status);
      }
      status.textContent=(navigator.onLine?"В облаке":"Нет сети · только чтение")+" · "+active.user.email;
    }
    if(!node)return;
    const card=html=>{node.innerHTML='<article class="chart">'+html+'</article>';};
    if(active){
      card('<h3>Облачный дневник</h3><b style="overflow-wrap:anywhere">'+esc(active.user.email)+'</b>'+
        '<p class="hint">Записи сохраняются через интернет. Для загрузки изменений с другого устройства нажми «Обновить». После перезагрузки страницы нужно войти заново.</p>'+
        btn("auth:refresh","Обновить","primary")+btn("auth:logout","Выйти в гостевой режим","secondary"));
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
        let message="Перейди по ссылке из письма и войди снова. До подтверждения облачный дневник закрыт.";
        if(create||mode==="verify"){
          try{await A.sendEmailVerification(user);}
          catch{message="Аккаунт создан, но отправить письмо не удалось. Попробуй отправить его ещё раз позже.";}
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
      submit(labels[mode])+(mode==="login"?btn("auth:reset","Забыл пароль","link")+btn("auth:register","Создать аккаунт","secondary"):btn("auth:login","Ко входу","secondary")),
      data=>authenticate(mode,data));
  }
  async function action(mode){
    if(busy)return;
    if(!active){
      if(mode==="retry")return loadConfig();
      if(config&&Object.hasOwn(labels,mode))form(mode);
      return;
    }
    busy=true;
    try{
      if(mode==="logout"){
        await cachedAuth.A.signOut(cachedAuth.auth);
        active=null;
        switchDiary(null);
        tell("Открыт гостевой дневник");
      }else if(mode==="refresh"){
        if(!navigator.onLine)fail("Для обновления нужен интернет.");
        await load(active.user);
        tell("Изменения загружены");
      }
    }catch(error){tell(friendly(error));}
    finally{busy=false;}
  }
  addEventListener("online",()=>{if(configState==="missing")configState="initial";draw();});
  addEventListener("offline",draw);
  return Object.freeze({draw,action,save,current:()=>active,busy:()=>busy});
})();
