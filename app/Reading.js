'use client';
import {createContext,useContext,useEffect,useState} from 'react';
export const ReadingContext=createContext(true);
export const HiraganaContext=createContext(false);
const cache=new Map(), pending=new Map();
let scheduled=false;
async function flush(){
  scheduled=false;
  const batch=[...pending.keys()].slice(0,80),callbacks=batch.map(t=>pending.get(t));
  batch.forEach(t=>pending.delete(t));
  if(pending.size)schedule();
  try{
    const r=await fetch('/api/pronunciation?format=both',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(batch)});
    if(!r.ok)throw Error();
    const values=await r.json();
    values.forEach((v,i)=>{cache.set(batch[i],v);callbacks[i].forEach(cb=>cb(v))});
  }catch{callbacks.forEach(list=>list.forEach(cb=>cb('')))}
}
function schedule(){if(!scheduled){scheduled=true;setTimeout(flush,0)}}
function FragmentReading({text,pron,kana,showPron,showKana}){
  const [reading,set]=useState(null);
  const lookup=(showPron&&!pron)||(showKana&&!kana);
  useEffect(()=>{
    if(!lookup)return;
    let active=true;
    if(cache.has(text)){set(cache.get(text));return}
    set('');const listeners=pending.get(text)||[];
    listeners.push(v=>{if(active)set(v)});pending.set(text,listeners);schedule();
    return ()=>{active=false};
  },[text,lookup]);
  const hiragana=kana||reading?.kana, korean=pron||reading?.pron;
  return <>{text}{showKana&&hiragana&&<small className="pronunciation" lang="ja"> 〔{hiragana}〕</small>}{showPron&&korean&&<small className="pronunciation" lang="ko"> ({korean})</small>}</>;
}
export default function Reading({text,pron,kana}){
  const showPron=useContext(ReadingContext), showKana=useContext(HiraganaContext);
  if((!showPron&&!showKana)||!text)return text||null;
  const props={showPron,showKana};
  if(pron||kana)return <FragmentReading text={text} pron={pron} kana={kana} {...props}/>;
  return String(text).split(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+(?:[ 、。！？・～〜]+[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+)*)/gu).map((part,i)=>i%2?<FragmentReading key={part+i} text={part} {...props}/>:part);
}
