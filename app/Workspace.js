'use client';
import {useEffect,useState} from 'react';
import Reading from './Reading';
import {createPortal} from 'react-dom';
import RoundPanel from './RoundPanel';
import {playAudio,stopAudio} from './audio';
const scenarios=['일상 회화','식당 주문','일본 여행','호텔 체크인','쇼핑','비즈니스 회의','자유 대화'];
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'');
function localDay(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());}
export default function Workspace({lesson,setDate,roundSlot,openStudy,tab,db,session,lessons,attempts,load,showPron,setShowPron,setSpeed}){
 const date=lesson?.lesson_date;
 const [ix,index]=useState(0),[message,note]=useState('');
 const [marks,mark]=useState([]),[settings,config]=useState({speed:1,dark:false,goal:10}),[hidden,hide]=useState([]),[repeat,loop]=useState(false);
 const [text,input]=useState(''),[mode,select]=useState('한국어 → 일본어'),[scenario,scene]=useState(scenarios[0]),[chats,setChats]=useState({}),[busy,lock]=useState(false),[logs,log]=useState(null);
 const rows=lesson?.content.sentences||[], s=rows[ix%Math.max(rows.length,1)];
 const chat=chats[date]||[];
 const talk=lines=>setChats(prev=>({...prev,[date]:lines}));
 const user=session.user.id;
 useEffect(()=>{let active=true;Promise.all([db.from('learner_cards').select('*').eq('user_id',user),db.from('learner_settings').select('*').eq('user_id',user).maybeSingle()]).then(([a,b])=>{if(!active)return;if(a.error||b.error)note('개인 설정을 불러오지 못했습니다.');if(a.data)mark(a.data);if(b.data){config(b.data);setShowPron(b.data.show_pronunciation!==false);setSpeed(b.data.speed);document.documentElement.dataset.theme=b.data.dark?'dark':'light';}});return()=>{active=false;stopAudio();};},[db,user]);
 useEffect(()=>{index(0);input('');note('');stopAudio();},[tab,date,mode]);
 async function api(path,body){const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();if(!r.ok)throw Error(j.error||'요청 실패');return j;}
 async function run(fn){if(busy)return;lock(true);note('');try{await fn();}catch(e){note(e.message||'요청 실패');}finally{lock(false);}}
 async function toggle(item,kind){const found=marks.some(x=>x.item===item&&x.kind===kind),row={user_id:user,item,kind};const q=db.from('learner_cards');const {error}=await(found?q.delete().match(row):q.upsert(row));if(error)throw error;mark(found?marks.filter(x=>!(x.item===item&&x.kind===kind)):[...marks,{...row,created_at:new Date().toISOString()}]);}
 function turnPage(page){stopAudio();note('');index(page);}
 function play(lines){playAudio(repeat?[...lines,...lines]:lines,settings.speed,note);}
 async function save(){const {error}=await db.from('learner_settings').upsert({...settings,show_pronunciation:showPron,user_id:user});if(error)throw error;document.documentElement.dataset.theme=settings.dark?'dark':'light';setSpeed(settings.speed);note('설정을 저장했습니다.');}
 async function grade(){const expected=tab==='듣기'?(mode==='듣고 뜻 맞히기'?s.ko:s.jp):(mode==='일본어 → 한국어'?s.ko:s.jp);
 let ok=normalize(expected)===normalize(text);let feedback='';
 if(!ok&&tab==='문장 연습'){const result=await api('tutor',{prompt:JSON.stringify({task:'Evaluate translation. Start with PASS or RETRY on its own line. Explain briefly in Korean.',source:s.jp,meaning:s.ko,expected,answer:text})});ok=/^PASS\b/.test(result.reply);feedback=result.reply;}
 const {error}=await db.rpc('record_answer',{p_item_id:'문장:'+s.jp,p_category:tab,p_correct:ok});if(error)throw error;note((ok?'정답':'다시 연습')+' · '+expected+' '+feedback);await load();}
 const sentenceSet=new Set(rows.map(s=>s.jp));
 const roundMarks=marks.filter(m=>sentenceSet.has(m.item));
 const button=(label,fn)=><button disabled={busy} onClick={()=>run(fn)}>{label}</button>;
 const marked=(item,kind)=>marks.some(x=>x.item===item&&x.kind===kind);
 return <>{roundSlot&&createPortal(<RoundPanel lessons={lessons} marks={marks} user={user} activeDate={(!['대시보드','설정','관리자'].includes(tab)&&lesson?.lesson_date)||''} onSelect={day=>{setDate(day);openStudy()}}/>,roundSlot)}<div aria-live="polite"><Reading text={message}/></div>
 {tab==='오늘의 학습'&&<><section className="lesson-options"> {[['jp','일본어'],['pron','한글 발음'],['kana','히라가나'],['ko','뜻']].map(([key,label])=>
   <label key={key}><input type="checkbox"
     checked={key==='pron'?showPron:!hidden.includes(key)}
     onChange={e=>{
       const enabled=e.target.checked;
       if(key==='pron')setShowPron(enabled);
       else hide(previous=>enabled?previous.filter(x=>x!==key):[...previous,key]);
     }}/>{label}</label>)}</section>{s?<section className="lesson-card" aria-label="학습 문장">
   <div className="lesson-pager">
     <button disabled={ix===0} onClick={()=>turnPage(ix-1)}>‹ 이전</button>
     <strong aria-live="polite">{ix+1} / {rows.length} 문장</strong>
     <button disabled={ix>=rows.length-1} onClick={()=>turnPage(ix+1)}>다음 ›</button>
   </div>
   <progress className="lesson-progress" aria-label="현재 문장 위치" value={ix+1} max={rows.length}/>
   <div key={s.jp} className="lesson-copy">
     {!hidden.includes('jp')&&<h3 lang="ja"><Reading text={s.jp} pron={s.pron}/></h3>}
     {!hidden.includes('kana')&&<p lang="ja">{s.kana}</p>}
     {!hidden.includes('ko')&&<p>{s.ko}</p>}
     <p className="lesson-words">{s.words.map((w,i)=><span key={i}>{i?' / ':''}<Reading text={w.jp} pron={w.pron}/> · {w.ko}</span>)}</p>
     {s.point&&<p><Reading text={s.point}/></p>}
     {s.grammar&&<p><Reading text={s.grammar}/></p>}
   </div>
   <div className="lesson-actions">
     <button onClick={()=>play([s.jp])}>▶ 듣기</button>
     {button(marked(s.jp,'favorite')?'★ 즐겨찾기 해제':'☆ 즐겨찾기',()=>toggle(s.jp,'favorite'))}
     {button(marked(s.jp,'complete')?'✓ 완료 취소':'학습 완료',()=>toggle(s.jp,'complete'))}
   </div>
 </section>:<p>등록된 문장이 없습니다.</p>}
 {lesson&&<section className="lesson-summary"><details><summary>오늘의 핵심</summary>{[...lesson.content.expressions,...lesson.content.grammar].map(v=><p key={v.jp}><Reading text={v.jp} pron={v.pron}/> · {v.ko}</p>)}{lesson.content.source_notes?.includes('복습 퀴즈')&&<details><summary>원문 복습 퀴즈</summary><p style={{whiteSpace:'pre-line'}}><Reading text={lesson.content.source_notes.split('복습 퀴즈')[1].split(/✍|오늘은 /)[0].trim()}/></p></details>}{lesson.content.memory&&<p>암기 문장 · <Reading text={lesson.content.memory}/></p>}{lesson.source&&<details><summary>학습 원문</summary><p>{lesson.source_date} · 실행 {lesson.run_id}</p><pre style={{whiteSpace:'pre-wrap'}}>{lesson.source.text}</pre></details>}</details></section>}</>}
 {tab==='즐겨찾기'&&<section>{roundMarks.filter(x=>x.kind==='favorite').length===0&&<p>저장한 문장이 없습니다.</p>}{roundMarks.filter(x=>x.kind==='favorite').map(x=><p key={x.item}><Reading text={x.item} pron={rows.find(s=>s.jp===x.item)?.pron}/> <button onClick={()=>play([x.item])}>듣기</button>{button('해제',()=>toggle(x.item,'favorite'))}</p>)}</section>}
 {tab==='설정'&&<section><h3>학습 설정</h3><label><input type="checkbox" checked={showPron} onChange={e=>setShowPron(e.target.checked)}/>일본어에 한글 발음 표시</label><label>일일 목표 <input type="number" min="1" max="100" value={settings.goal} onChange={e=>config({...settings,goal:Number(e.target.value)})}/></label><label>음성 속도 <select value={settings.speed} onChange={e=>config({...settings,speed:Number(e.target.value)})}>{[0.5,0.75,1,1.25].map(x=><option key={x} value={x}>{x}배</option>)}</select></label><label><input type="checkbox" checked={settings.dark} onChange={e=>config({...settings,dark:e.target.checked})}/>다크 모드</label>{button('설정 저장',save)}</section>}
 {['듣기','문장 연습'].includes(tab)&&<section><select value={mode} onChange={e=>select(e.target.value)}>{(tab==='듣기'?['받아쓰기','듣고 뜻 맞히기']:['한국어 → 일본어','일본어 → 한국어']).map(x=><option key={x}>{x}</option>)}</select>{s?<><h3>{tab==='듣기'?'음성을 듣고 답을 입력하세요.':mode==='일본어 → 한국어'?<Reading text={s.jp} pron={s.pron}/>:s.ko}</h3><button onClick={()=>play([s.jp])}>▶ 듣기</button><button onClick={()=>play(rows.map(x=>x.jp))}>전체 재생</button><button onClick={stopAudio}>정지</button><label><input type="checkbox" checked={repeat} onChange={e=>loop(e.target.checked)}/>두 번 재생</label><input value={text} onChange={e=>input(e.target.value)} placeholder="답 입력"/>{button('채점',grade)}<button onClick={()=>{stopAudio();index(ix+1);input('');note('');}}>다음 문장</button></>:<p>등록된 문장이 없습니다.</p>}</section>}
 {tab==='학습 기록'&&<section>{!attempts.length&&<p>아직 학습 기록이 없습니다.</p>}{attempts.map(a=><p key={a.id}>{new Date(a.created_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} · {a.category} · {a.is_correct?'정답':'오답'}</p>)}</section>}
 {tab==='AI 회화'&&<section><select value={scenario} onChange={e=>{scene(e.target.value);talk([]);}}>{scenarios.map(x=><option key={x}>{x}</option>)}</select>{chat.map((x,i)=><p key={i}><b>{x.role}</b> <Reading text={x.text}/></p>)}<textarea value={text} onChange={e=>input(e.target.value)} maxLength={1000} placeholder="일본어로 대화해 보세요"/>{['전송','대화 평가'].map(label=><button key={label} disabled={busy||(label==='전송'?!text.trim():!chat.length)} onClick={()=>run(async()=>{const line={role:'나',text:label==='전송'?text:'대화를 마치고 학습 피드백을 주세요.'};const r=await api('tutor',{prompt:JSON.stringify({scenario,lessonSentences:rows.map(s=>s.jp),learned:roundMarks.filter(m=>m.kind==='complete').slice(-5).map(m=>m.item),history:chat.slice(-4),line}).slice(0,5900)});talk([...chat,line,{role:'선생님',text:r.reply}]);input('');})}>{label}</button>)}</section>}
 {tab==='관리자'&&session.user.app_metadata?.role==='admin'&&<section><h3>자료 관리</h3>{button('선택한 회차 편집',async()=>input(JSON.stringify(lesson,null,2)))}<textarea rows={12} value={text} onChange={e=>input(e.target.value)} placeholder="lesson_date 및 content JSON"/>{button('자료 저장',async()=>{await api('manage',JSON.parse(text));await load();note('저장했습니다.');})}{button('오늘 자료 생성',async()=>{const r=await api('manage',{action:'generate'});note(r.status);await load();})}{button('실행 기록',async()=>log(await api('manage')))}{logs&&<pre>{JSON.stringify(logs,null,2)}</pre>}</section>}
 {tab==='대시보드'&&(()=>{const today=marks.filter(x=>x.kind==='complete'&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date(x.created_at))===localDay()).length;const goal=Math.max(1,Number(settings.goal)||10);return <section className="step-goal"><div className="step-eyebrow">DAILY GOAL</div><h3>오늘의 학습 목표 · {today} / {goal}문장</h3><progress aria-label="오늘의 학습 목표" value={Math.min(today,goal)} max={goal}/><p>{today>=goal?'오늘의 목표를 달성했어요!':goal-today+'문장 남았어요.'} · 전체 회차 기준</p><button className="secondary" onClick={openStudy}>문장 학습하기</button></section>})()}
 </>;
}
