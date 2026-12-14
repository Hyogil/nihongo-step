'use client';
import {useState} from 'react';
import {storedNote} from './lib/card-notes.mjs';
import Reading from './Reading';

const requests=new Map();
function loadNote(lesson,item,token,user){
  const category=item.category==='문법'?'grammar':'expressions';
  const key=JSON.stringify([user,lesson.lesson_date,category,item.position,item.jp,item.ko,item.example]);
  if(!requests.has(key)){
    if(requests.size>=200)requests.delete(requests.keys().next().value);
    const request=fetch('/api/card-notes',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({date:lesson.lesson_date,category,position:item.position})}).then(async response=>{
      const result=await response.json().catch(()=>null);
      if(!response.ok||!result?.note)throw Error(result?.error||'추가 설명 요청 실패');
      return result.note;
    }).catch(error=>{requests.delete(key);throw error});
    requests.set(key,request);
  }
  return requests.get(key);
}
function Example({title,jp,ko,pron,kana,play}){
  if(!jp)return null;
  return <div className="study-example"><h4>{title}</h4><p lang="ja"><Reading text={jp} pron={pron}/></p>
    {kana&&<p lang="ja">{kana}</p>}{ko&&<p>{ko}</p>}
    <button className="secondary" onClick={()=>play(jp)}>예문 듣기</button></div>;
}
export default function StudyCard({item,lesson,session,play}){
  const word=item.category==='단어', grammar=item.category==='문법';
  const saved=word?null:storedNote(item);
  const src=item.source;
  const [extra,setExtra]=useState(null),[status,setStatus]=useState('idle'),[error,setError]=useState('');
  const title=item.jp;
  const rule=item.explanation||saved?.explanation||src?.[grammar?'grammar':'point'];
  const example=item.example||saved?.example;
  const translation=item.translation||(example===saved?.example?saved?.translation:null);
  async function enrich(){
    if(status==='loading')return;
    setStatus('loading');setError('');
    try{setExtra(await loadNote(lesson,item,session.access_token,session.user.id));setStatus('ready');}
    catch(e){setError(e.message);setStatus('error');}
  }
  return <article className={'study-detail '+(word?'word':grammar?'grammar':'expression')}>
    <h3 className="japanese" lang="ja"><Reading text={title} pron={item.pron}/></h3>
    {item.kana&&<p lang="ja">{item.kana}</p>}
    <p className="card-meaning">{item.ko}</p>
    <button className="secondary" onClick={()=>play(title)}>▶ 듣기</button>
    {word?<Example title="이 단어가 쓰인 문장" jp={src?.jp} pron={src?.pron} kana={src?.kana} ko={src?.ko} play={play}/>:<>
      {rule&&rule!==item.ko&&<div><h4>{grammar?'문장을 만드는 규칙':'이럴 때 써요'}</h4><p><Reading text={rule}/></p></div>}
      {saved?.usage&&<div><h4>{grammar?'형태 바꿔 보기':'말투와 뉘앙스'}</h4><p><Reading text={saved.usage}/></p></div>}
      {src&&<Example title="이번 회차 원문" jp={src.jp} ko={src.ko} pron={src.pron} kana={src.kana} play={play}/>}
      {example&&example!==src?.jp&&<Example title={grammar?'응용 예문':'회화 예문'} jp={example} ko={translation} play={play}/>}
      {extra&&<section aria-label="AI 추가 설명"><h4>AI 추가 설명</h4><p><Reading text={extra.explanation}/></p>
        <h4>{grammar?'형태 바꿔 보기':'사용 상황과 뉘앙스'}</h4><p><Reading text={extra.usage}/></p>
        <Example title="추가 응용 예문" jp={extra.example} ko={extra.translation} play={play}/></section>}
      {!extra&&<button className="secondary" disabled={status==='loading'} onClick={enrich}>{status==='loading'?'추가 설명 생성 중…':status==='error'?'다시 요청하기':'AI 추가 설명 보기'}</button>}
      {status==='error'&&<p role="status">AI 추가 설명을 가져오지 못했습니다. 저장된 학습자료는 계속 이용할 수 있습니다. ({error})</p>}
    </>}
  </article>;
}
