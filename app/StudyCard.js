'use client';
import {useEffect,useState} from 'react';
import {storedNote} from './lib/card-notes.mjs';
import Reading from './Reading';

const requests=new Map();
function loadNotes(lesson,item,token,user){
  const kind=item.category==='문법'?'grammar':'expressions';
  const key=JSON.stringify([user,lesson.lesson_date,kind,item.position,lesson.content]);
  if(!requests.has(key)){
    const request=fetch('/api/card-notes',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({date:lesson.lesson_date,kind,position:item.position})}).then(async response=>{
      const data=await response.json();
      if(!response.ok)throw Error(data.error||'추가 설명을 불러오지 못했습니다.');
      if(!data.note?.explanation||!data.note?.example)throw Error('추가 설명이 완성되지 않았습니다.');
      return data.note;
    }).catch(error=>{requests.delete(key);throw error});
    requests.set(key,request);
  }
  return requests.get(key);
}

function Example({title,jp,ko,pron,play}){
  if(!jp)return null;
  return <div className="study-example"><h4>{title}</h4><p lang="ja"><Reading text={jp} pron={pron}/></p>
    {ko&&<p>{ko}</p>}<button className="secondary" onClick={()=>play(jp)}>예문 듣기</button></div>;
}

export default function StudyCard({item,lesson,session,play}){
  const word=item.category==='단어', grammar=item.category==='문법';
  const saved=word?null:storedNote(item);
  const hasSaved=!!saved;
  const [notes,setNotes]=useState(null),[status,setStatus]=useState('loading'),[retry,setRetry]=useState(0),[error,setError]=useState('');
  useEffect(()=>{
    if(word||hasSaved)return;
    let active=true;
    setNotes(null);setError('');
    setStatus('loading');
    loadNotes(lesson,item,session.access_token,session.user.id).then(value=>{
      if(active){setNotes(value);setStatus('ready')}
    }).catch(e=>{if(active){setStatus('error');setError(e.message)}});
    return ()=>{active=false};
  },[word,hasSaved,lesson,item.category,item.position,session.access_token,session.user.id,retry]);
  const n=saved||notes;
  const src=item.source;
  const title=n?.title||item.jp;
  return <article className={'study-detail '+(word?'word':grammar?'grammar':'expression')}>
    <h3 className="japanese" lang="ja"><Reading text={title} pron={title===item.jp?item.pron:undefined}/></h3>
    {item.kana&&title===item.jp&&<p lang="ja">{item.kana}</p>}
    <p className="card-meaning">{n?.meaning||item.ko}</p>
    <button className="secondary" onClick={()=>play(title)}>▶ 듣기</button>
    {word?<Example title="이 단어가 쓰인 문장" jp={src?.jp} pron={src?.pron} ko={src?.ko} play={play}/>:<>
      {(n||src?.[grammar?'grammar':'point'])&&<div><h4>{grammar?'문장을 만드는 규칙':'이럴 때 써요'}</h4>
        <p><Reading text={n?.explanation||src[grammar?'grammar':'point']}/></p></div>}
      {n?.usage&&<div><h4>{grammar?'형태 바꿔 보기':'말투와 뉘앙스'}</h4><p><Reading text={n.usage}/></p></div>}
      {src&&<Example title="이번 회차 원문" jp={src.jp} ko={src.ko} pron={src.pron} play={play}/>}
      {(n?n.example!==src?.jp:!src)&&<Example title={grammar?'응용 예문':'회화 예문'} jp={n?.example||item.example} ko={n?.translation} play={play}/>}
      {!n&&status==='loading'&&<small role="status">이 항목의 설명을 불러오는 중입니다.</small>}
      {!n&&status==='error'&&<p role="status">{error||'추가 설명을 불러오지 못했습니다.'} <button className="secondary" onClick={()=>setRetry(v=>v+1)}>다시 불러오기</button></p>}
    </>}
  </article>;
}
