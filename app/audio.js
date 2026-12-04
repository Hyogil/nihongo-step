let generation=0,source,utterance,context,request,timer;
export function stopAudio(){
  generation++;clearTimeout(timer);request?.abort();request=null;
  if(source){source.onended=null;source.stop();source=null}
  if(utterance){utterance.onend=null;utterance.onerror=null;utterance=null}
  window.speechSynthesis?.cancel();
}
export function playAudio(lines,speed,onError){
  stopAudio();
  const id=generation, synth=window.speechSynthesis, voice=synth?.getVoices().find(v=>/^ja(?:[-_]|$)/i.test(v.lang));
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(AudioContext){context??=new AudioContext();context.resume().catch(()=>{})}
  let index=0;
  async function render(text){
    if(id!==generation)return;
    try{
      if(!context)throw Error();
      request=new AbortController();
      const r=await fetch('/api/speech',{method:'POST',signal:request.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
      if(!r.ok)throw Error();
      const buffer=await context.decodeAudioData(await r.arrayBuffer());
      if(id!==generation)return;
      source=context.createBufferSource();source.buffer=buffer;source.playbackRate.value=speed;
      source.connect(context.destination);source.onended=()=>{source=null;next()};source.start();
    }catch{if(id===generation)onError('음성을 재생하지 못했습니다. 네트워크 연결을 확인하고 다시 눌러 주세요.')}
  }
  function next(){
    if(id!==generation||index>=lines.length)return;
    const text=lines[index++];
    if(!voice){render(text);return}
    const u=new SpeechSynthesisUtterance(text);utterance=u;u.lang='ja-JP';u.voice=voice;u.rate=speed;
    const fallback=()=>{clearTimeout(timer);u.onend=null;u.onerror=null;synth.cancel();render(text)};
    timer=setTimeout(fallback,1800);u.onstart=()=>clearTimeout(timer);u.onerror=fallback;
    u.onend=()=>{clearTimeout(timer);next()};synth.resume();synth.speak(u);
  }
  next();
}
