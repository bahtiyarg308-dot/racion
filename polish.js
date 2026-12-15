/* Local-only UI feedback. No audio files, permission prompt, or network. */
"use strict";
const Polish = (() => {
  const preference='racion:interface:sound:v1';
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=false, audio, bus;
  try {enabled=localStorage.getItem(preference)==='on';}catch{}
  const motionTokens={
    route:[190,'cubic-bezier(.18,.75,.22,1)'],
    day:[160,'cubic-bezier(.2,.8,.2,1)'],
    layer:[150,'cubic-bezier(.18,.75,.22,1)'],
    'sheet-out':[115,'cubic-bezier(.55,0,.8,.5)'],
    toast:[175,'cubic-bezier(.18,.75,.22,1)'],
    'toast-out':[130,'ease-in'],
    confirm:[180,'cubic-bezier(.18,.75,.22,1)'],
  };
  const supported=()=>Boolean(window.AudioContext||window.webkitAudioContext);
  const running=new Map(), openers=new WeakMap();
  function animate(element,effect,direction=1) {
    if(!element||motion.matches||typeof element.animate!=='function'||!motionTokens[effect])return;
    if(running.has(element))running.get(element).cancel();
    const [duration,easing]=motionTokens[effect];
    const x=direction>=0?1:-1;
    const enter={opacity:1,transform:'none'};
    const frames={
      route:[{opacity:.52,transform:'translate3d('+x*7+'px,5px,0)'},enter],
      day:[{opacity:.8,transform:'translate3d('+x*8+'px,0,0)'},enter],
      layer:[{opacity:.56,transform:'translate3d(0,7px,0)'},enter],
      'sheet-out':[enter,{opacity:0,transform:'translate3d(0,24px,0)'}],
      // Use individual transforms for the toast so its existing centering transform is untouched.
      toast:[{opacity:0,translate:'0 7px',scale:.978},{opacity:1,translate:'0 0',scale:1}],
      'toast-out':[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 7px'}],
      confirm:[{scale:.988},{scale:1}],
    };
    const animation=element.animate(frames[effect],{duration,easing});
    running.set(element,animation);
    const clear=()=>{if(running.get(element)===animation)running.delete(element);};
    animation.addEventListener('finish',clear,{once:true});
    animation.addEventListener('cancel',clear,{once:true});
    return animation;
  }
  motion.addEventListener?.('change',()=>{if(motion.matches)for(const a of running.values())a.cancel();});
  function openSheet(sheet,form){
    if(sheet.open){
      sheet.querySelector('#sheetTitle')?.focus({preventScroll:true});
      animate(form,'layer');
      return;
    }
    const previous=document.activeElement;
    const action=previous instanceof HTMLElement?previous.dataset.act:undefined;
    openers.set(sheet,{previous,action});
    delete sheet.dataset.closing;
    sheet.showModal();
  }
  function restoreFocus(sheet){
    const opener=openers.get(sheet);
    openers.delete(sheet);
    delete sheet.dataset.closing;
    if(!opener)return;
    // Render/refresh may have replaced the opener, so fall back to its stable action.
    requestAnimationFrame(()=>{
      if(sheet.open || (document.activeElement!==document.body && document.activeElement!==sheet))return;
      let target=opener.previous?.isConnected?opener.previous:null;
      if(!target&&opener.action)target=[...document.querySelectorAll('button[data-act]')].find(x=>x.dataset.act===opener.action);
      if(!target||target.disabled)target=document.querySelector('nav [aria-current=page]');
      target?.focus({preventScroll:true});
    });
  }
  function closeSheet(sheet){
    if(!sheet.open||sheet.dataset.closing||sheet.querySelector('form')?.dataset.busy)return;
    const close=()=>{if(sheet.open&&sheet.dataset.closing)sheet.close();};
    const animation=animate(sheet,'sheet-out');
    if(!animation){sheet.close();return;}
    sheet.dataset.closing='1';
    animation.finished.then(close,close);
  }
  const unlock=()=>{
    if(!enabled||!supported())return;
    try{
      if(!audio||audio.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext;
        audio=new Audio();
        bus=audio.createGain();bus.gain.value=.5;bus.connect(audio.destination);
      }
      bus.gain.setValueAtTime(.5,audio.currentTime);
      if(audio.state!=='running')audio.resume()?.catch(()=>{});
    }catch{}
  };
  async function sound(effect) {
    if(!enabled||!audio||document.hidden)return;
    if(audio.state!=='running'){
      try{await audio.resume();}catch{return;}
    }
    if(!enabled||audio.state!=='running'||document.hidden)return;
    try{
      const tones=effect==='confirm'?[[523.25,0,.115,.085],[659.25,.071,.15,.07]]:[[440,0,.077,.032]];
      for(const [hz,offset,length,volume] of tones) {
        const at=audio.currentTime+offset+.006;
        const osc=audio.createOscillator(), envelope=audio.createGain();
        osc.type='sine';osc.frequency.setValueAtTime(hz,at);
        envelope.gain.setValueAtTime(.0001,at);
        envelope.gain.exponentialRampToValueAtTime(volume,at+.013);
        envelope.gain.exponentialRampToValueAtTime(.0001,at+length);
        osc.connect(envelope);envelope.connect(bus);
        osc.start(at);osc.stop(at+length+.02);
        osc.onended=()=>{osc.disconnect();envelope.disconnect();};
      }
    }catch{}
  }
  function toggle() {
    const next=!enabled;
    try{localStorage.setItem(preference,next?'on':'off');}catch{return false;}
    enabled=next;
    if(!enabled&&audio&&bus)bus.gain.setValueAtTime(0,audio.currentTime);
    if(enabled){
      unlock();
      if(audio?.state==='running')sound('confirm');
      else audio?.resume()?.then(()=>sound('confirm')).catch(()=>{});
    }
    return true;
  }
  return {animate,openSheet,closeSheet,restoreFocus,sound,unlock,toggle,supported,enabled:()=>enabled};
})();
