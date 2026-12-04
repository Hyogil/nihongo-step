'use client';
import {createContext,useContext,useEffect,useState} from 'react';
export const ReadingContext=createContext(true);
const cache=new Map(), pending=new Map();
let scheduled=false;
async function flush(){
  scheduled=false;
  const batch=[...pending.keys()].slice(0,80),callbacks=batch.map(t=>pending.get(t));
  batch.forEach(t=>pending.delete(t));
  if(pending.size)schedule();
  try{
    const r=await fetch('/api/pronunciation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(batch)});
    if(!r.ok)throw Error();
    const values=await r.json();
    values.forEach((v,i)=>{cache.set(batch[i],v);callbacks[i].forEach(cb=>cb(v))});
  }catch{callbacks.forEach(list=>list.forEach(cb=>cb('')))}
}
function schedule(){if(!scheduled){scheduled=true;setTimeout(flush,0)}}
function FragmentReading({text,pron}){
  const [reading,set]=useState('');
  useEffect(()=>{
    if(pron)return;
    let active=true;
    if(cache.has(text)){set(cache.get(text));return}
    set('');const listeners=pending.get(text)||[];
    listeners.push(v=>{if(active)set(v)});pending.set(text,listeners);schedule();
    return ()=>{active=false};
  },[text,pron]);
  return <>{text}{(pron||reading)&&<small className="pronunciation" lang="ko"> ({pron||reading})</small>}</>;
}
export default function Reading({text,pron}){
  const enabled=useContext(ReadingContext);
  if(!enabled||!text)return text||null;
  if(pron)return <FragmentReading text={text} pron={pron}/>;
  return String(text).split(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+(?:[ 、。！？・～〜]+[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+)*)/gu).map((part,i)=>i%2?<FragmentReading key={part+i} text={part}/>:part);
}
