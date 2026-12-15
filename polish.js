/* Local-only UI feedback. No audio files, permission prompt, or network. */
"use strict";
const Polish = (() => {
  const preference='racion:interface:sound:v1';
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=false, audio, bus;
  try {enabled=localStorage.getItem(preference)==='on';}catch{}
  const frames={
    route:[{opacity:.68,translate:'0 6px'},{opacity:1,translate:'0 0'}],
    layer:[{opacity:.7,translate:'0 7px'},{opacity:1,translate:'0 0'}],
    toast:[{opacity:0,translate:'0 7px',scale:.97},{opacity:1,translate:'0 0',scale:1}],
    confirm:[{scale:.988},{scale:1}],
  };
  const supported=()=>Boolean(window.AudioContext||window.webkitAudioContext);
  const running=new Map();
  function animate(element,effect) {
    if(!element||motion.matches||typeof element.animate!=='function')return;
    if(running.has(element))running.get(element).cancel();
    const animation=element.animate(frames[effect],{
      duration:{route:180,layer:160,toast:220,confirm:200}[effect],
      easing:'cubic-bezier(.22,1,.36,1)',
    });
    running.set(element,animation);
    const clear=()=>{if(running.get(element)===animation)running.delete(element);};
    animation.addEventListener('finish',clear,{once:true});
    animation.addEventListener('cancel',clear,{once:true});
  }
  motion.addEventListener?.('change',()=>{if(motion.matches)for(const a of running.values())a.cancel();});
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
  return {animate,sound,unlock,toggle,supported,enabled:()=>enabled};
})();
