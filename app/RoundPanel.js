'use client';
import {useEffect,useRef,useState} from 'react';

const labels=['학습중','학습완료','미학습'];

export default function RoundPanel({lessons,marks,user,activeDate,onSelect}){
  const [open,setOpen]=useState(false);
  const key='nihongo-step:visited-rounds:'+user;
  const [visited,setVisited]=useState(()=>{
    try{return new Set(JSON.parse(localStorage.getItem(key)||'[]'))}
    catch{return new Set()}
  });
  const trigger=useRef(null);
  useEffect(()=>{
    if(!activeDate||visited.has(activeDate))return;
    const next=new Set(visited).add(activeDate);
    setVisited(next);
    try{localStorage.setItem(key,JSON.stringify([...next]))}catch{}
  },[activeDate,key,visited]);
  const completed=new Set(marks.filter(m=>m.kind==='complete').map(m=>m.item));
  const groups=labels.map(()=>[]);
  lessons.slice().reverse().forEach((lesson,i)=>{
    const day=lesson.lesson_date, sentences=lesson.content.sentences;
    const done=sentences.filter(s=>completed.has(s.jp)).length;
    const total=sentences.length;
    const group=total>0&&done===total?1:done||visited.has(day)||day===activeDate?0:2;
    const batchLabel=lesson.run_id?lesson.source_date+' '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(lesson.scheduled_for)):'';
    groups[group].push({day,number:i+1,percent:total?Math.floor(done*100/total):0,batchLabel});
  });
  function close(){setOpen(false);trigger.current?.focus()}
  return <div className="round-panel" onKeyDown={e=>{if(open&&e.key==='Escape')close()}}>
    <button className="round-trigger" ref={trigger} aria-controls="round-list" aria-expanded={open} onClick={()=>setOpen(!open)}>
      학습 회차 <span aria-hidden="true">{open?'▴':'▾'}</span>
    </button>
    <div className="round-list" id="round-list" hidden={!open} aria-label="학습 회차 목록" role="region">
      {labels.map((label,i)=><div key={label} className="round-group">
        <h3>{label} <small>{groups[i].length}개</small></h3>
        {groups[i].length===0?<p>해당 회차가 없습니다.</p>:groups[i].map(({day,number,percent,batchLabel})=>
          <button key={day} aria-current={day===activeDate?'page':undefined} onClick={()=>{close();onSelect(day)}}>
            <span>{number}회차{batchLabel&&<small> · {batchLabel}</small>}</span>{i===0&&<strong>{percent}%</strong>}
          </button>)}
      </div>)}
    </div>
  </div>
}
