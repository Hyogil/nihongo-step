'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import Reading,{ReadingContext,HiraganaContext} from './Reading';
import {playAudio,stopAudio} from './audio';
import {buildReviewQuizzes} from './lib/review-quizzes.mjs';
import StudyCard from './StudyCard';
import LessonPager from './LessonPager';
import {lessonCards} from './lib/study-cards.mjs';
import Workspace from './Workspace';
import {expandLessons} from './lib/lesson-batches.mjs';
const tabs=['대시보드','오늘의 학습','단어','표현','문법','복습 퀴즈','오답 복습','학습 기록','문장 연습','듣기','AI 회화','즐겨찾기','설정','관리자'];
export default function Home(){
 const db=useMemo(()=>{const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;return url&&key?createClient(url,key):null},[]);
 const [session,S]=useState(null),[email,E]=useState(''),[notice,N]=useState(''),[lessons,L]=useState([]),[progress,P]=useState([]),[attempts,A]=useState([]),[tab,T]=useState(tabs[0]),[date,D]=useState(''),[idx,I]=useState(0),[busy,B]=useState(false);
 const viewVersion=useRef(0);
 const [roundSlot,setRoundSlot]=useState(null);
 const [showPron,setShowPron]=useState(true),[speed,setSpeed]=useState(1);
 useEffect(()=>stopAudio,[]);
 async function loadProgress(){
   const data=[];
   for(let offset=0;;offset+=500){
     const page=await db.from('progress').select('*').order('item_id').range(offset,offset+499);
     if(page.error)return page;
     data.push(...page.data);
     if(page.data.length<500)return {data};
   }
 }
 async function load(){if(!db)return;const [l,p,a]=await Promise.all([db.from('lessons').select('*').order('lesson_date',{ascending:false}),loadProgress(),db.from('quiz_attempts').select('*').order('created_at',{ascending:false}).limit(1000)]);if(l.error||p.error||a.error){N('데이터 조회 실패: '+(l.error||p.error||a.error).message);return;} const rounds=expandLessons(l.data);L(rounds);P(p.data);A(a.data);D(current=>{
   let saved='';
   try{saved=localStorage.getItem('nihongo-step:active-round:'+session.user.id)}catch{}
   return [current,saved].find(day=>rounds.some(row=>row.lesson_date===day))||rounds[0]?.lesson_date||'';
 });}
 useEffect(()=>{if(!db)return;db.auth.getSession().then(({data})=>S(data.session));const {data}=db.auth.onAuthStateChange((_,s)=>S(s));return()=>data.subscription.unsubscribe();},[db]);
 useEffect(()=>{if(session)load();else{L([]);P([]);A([]);D('');}},[session?.user?.id]);
 const lesson=lessons.find(l=>l.lesson_date===date);
 const activeLessons=useMemo(()=>lesson?[lesson]:[],[lesson]);
 const all=useMemo(()=>lessonCards(lesson?.content),[lesson]);
 const quizzes=useMemo(()=>buildReviewQuizzes(activeLessons),[activeLessons]);
 const [quizType,setQuizType]=useState('문장복습'),[quizKana,setQuizKana]=useState(false),[quizPron,setQuizPron]=useState(null);
 const [answers,setAnswers]=useState(()=>new Map());
 const [reviewedMistake,setReviewedMistake]=useState(null);
 const pm=new Map(progress.map(p=>[p.item_id,p])); const due=all.filter(x=>pm.has(x.id)&&new Date(pm.get(x.id).due_at)<=new Date()); const wrong=[...all,...quizzes].filter(x=>pm.has(x.id)&&pm.get(x.id).correct<pm.get(x.id).attempts&&pm.get(x.id).level<5); const items=tab==='오답 복습'?wrong:tab==='복습 퀴즈'?quizzes.filter(q=>quizType==='단어퀴즈'?q.type==='단어 빈칸':q.type!=='단어 빈칸'):all.filter(x=>x.category===tab);
 const mistakes=tab==='오답 복습';
 const page=mistakes?idx%Math.max(items.length,1):Math.min(idx,Math.max(items.length-1,0));
 const item=reviewedMistake?.item||items[page];
 const chosen=mistakes?(reviewedMistake?.ok??null):(answers.get(item?.id)??null);
 const ids=new Set([...all,...quizzes].map(item=>item.id));
 for(const sentence of lesson?.content.sentences||[])ids.add('문장:'+sentence.jp);
 const roundProgress=progress.filter(p=>ids.has(p.item_id));
 const roundAttempts=attempts.filter(a=>ids.has(a.item_id));
 function selectRound(day){
   D(day);
   try{localStorage.setItem('nihongo-step:active-round:'+session.user.id,day)}catch{}
   go(tab);
 }
 function go(t){
   viewVersion.current++;
   setReviewedMistake(null);
   setAnswers(new Map());
   stopAudio();T(t);I(0);N('');
 }
 async function answer(ok){
   if(busy||chosen!==null||!item)return;
   const version=viewVersion.current;
   B(true);
   try{
     const {error}=await db.rpc('record_answer',{p_item_id:item.id,p_category:item.category,p_correct:ok});
     if(error)throw error;
     if(version===viewVersion.current){
       if(mistakes)setReviewedMistake({item,ok});
       else setAnswers(previous=>new Map(previous).set(item.id,ok));
     }
     await load();
   }catch(error){
     if(version===viewVersion.current)N(error.message);
   }finally{B(false);}
 }
 function turnPage(target){
   stopAudio();
   N('');
   I(target);
 }
 function nextMistake(){
   if(items.some(x=>x.id===item.id))turnPage(idx+1);
   setReviewedMistake(null);
 }
 async function login(e){e.preventDefault();const {error}=await db.auth.signInWithOtp({email,options:{emailRedirectTo:window.location.origin,shouldCreateUser:true}});N(error?error.message:'이메일로 전송한 로그인 링크를 확인하세요.');}
 const total=roundProgress.reduce((s,p)=>s+p.attempts,0),correct=roundProgress.reduce((s,p)=>s+p.correct,0),mastered=roundProgress.filter(p=>p.level===5).length;
 if(!db)return <main><h1>NIHONGO STEP</h1><p>Supabase 공개 환경변수를 등록한 후 재배포하세요.</p></main>;
 if(!session)return <main className="login"><h1>NIHONGO STEP</h1><p>누구나 이메일 인증으로 시작하는 일본어 학습 공간</p><form onSubmit={login}><input type="email" required placeholder="이메일 주소" value={email} onChange={e=>E(e.target.value)}/><button>로그인 · 가입 링크 보내기</button></form><p>{notice}</p></main>;
 return <ReadingContext.Provider value={showPron}><div className="shell"><aside><h1>NIHONGO<br/>STEP <span>日</span></h1><nav>{tabs.filter(t=>t!=='관리자'||session.user.app_metadata?.role==='admin').map(t=><button key={t} className={tab===t?'active':''} onClick={()=>go(t)}>{t}</button>)}</nav><button className="secondary" onClick={()=>db.auth.signOut()}>로그아웃</button></aside><div className="round-slot" ref={setRoundSlot}/><main><header><div><small>NIHONGO STEP · LEARNING JOURNEY</small><h2>{tab}</h2>{lesson&&<label>학습 회차
   <select aria-label="학습 회차" value={date} onChange={e=>selectRound(e.target.value)}>
     {lessons.slice().reverse().map((l,i)=><option key={l.lesson_date} value={l.lesson_date}>{i+1}회차{l.run_id?' · '+l.source_date+' '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(l.scheduled_for)):''}</option>)}
   </select></label>}</div><small>{session.user.email}</small></header><audio id="lesson-audio" aria-label="일본어 음성 플레이어" controls hidden preload="none" />{notice&&<p role="alert">{notice}</p>}
 {tab==='대시보드'&&<><div className="step-hero"><div><div className="step-eyebrow">YOUR JAPANESE JOURNEY</div><h3 lang="ja">一歩ずつ、日本語。</h3><p>한 걸음씩, 일본어를 나의 것으로.</p><button onClick={()=>go('오늘의 학습')} disabled={!lesson}>이어서 학습하기 →</button></div><div className="step-emblem" aria-hidden="true">歩</div></div><div className="step-quick">{[['단어','어휘력 쌓기'],['표현','생활 회화 익히기'],['문법','문장 구조 이해하기'],['듣기','일본어 음성 연습'],['복습 퀴즈','기억한 내용 확인'],['오답 복습','틀린 항목 다시 학습']].map(([name,desc])=><button key={name} onClick={()=>go(name)}>{name}<span>{desc}</span></button>)}</div><div className="metrics">{[['회차 문장',lesson?.content.sentences.length||0],['회차 단어·표현·문법',all.length],['회차 응답 정답률',total?Math.round(correct/total*100)+'%':'기록 없음'],['암기 완료',mastered],['오늘 복습 대상',due.length],['오답 복습 대상',wrong.length]].map(([k,v])=><section key={k}><small>{k}</small><strong>{v}</strong></section>)}</div><section><h3>영역별 숙련도</h3>{['단어','표현','문법','복습 퀴즈'].map(cat=>{const list=cat==='복습 퀴즈'?quizzes:all.filter(x=>x.category===cat);const n=list.filter(x=>pm.get(x.id)?.level===5).length;return <div key={cat} className="barrow"><span>{cat} · {n}/{list.length}</span><progress value={n} max={list.length||1}/></div>})}</section><section><h3>최근 학습 활동</h3>{roundAttempts.slice(0,10).map(a=><p key={a.id}>{new Date(a.created_at).toLocaleString('ko-KR')} · {a.category} · {a.is_correct?'정답':'오답'}</p>)}{!roundAttempts.length&&<p>아직 학습 기록이 없습니다.</p>}</section></>}
 <Workspace key={session.user.id} lesson={lesson} setDate={selectRound} attempts={roundAttempts} roundSlot={roundSlot} openStudy={()=>go('오늘의 학습')} {...{tab,db,session,lessons,load,showPron,setShowPron,setSpeed}}/>
 {tab==='복습 퀴즈'&&<div role="tablist" aria-label="복습 퀴즈 유형" className="quiz-tabs">
   {['문장복습','단어퀴즈'].map((type,i)=><button key={type} id={'review-tab-'+i} role="tab" aria-selected={quizType===type}
     aria-controls="review-panel" tabIndex={quizType===type?0:-1} disabled={busy}
     onClick={()=>{go(tab);setQuizType(type)}} onKeyDown={e=>{
       if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
       e.preventDefault();const target=e.key==='Home'?0:e.key==='End'?1:1-i;
       const button=e.currentTarget.parentElement.children[target];button.focus();button.click();
     }}>{type}</button>)}
 </div>}
 {['단어','표현','문법','복습 퀴즈','오답 복습'].includes(tab)&&<section className="study" {...(tab==='복습 퀴즈'?{id:'review-panel',role:'tabpanel','aria-labelledby':'review-tab-'+(quizType==='문장복습'?0:1)}:{})}>
 {tab==='복습 퀴즈'&&<div className="quiz-readings">
   <label><input type="checkbox" checked={quizKana} onChange={e=>setQuizKana(e.target.checked)}/>히라가나</label>
   <label><input type="checkbox" checked={quizPron??showPron} onChange={e=>setQuizPron(e.target.checked)}/>한글발음</label>
 </div>}
 <HiraganaContext.Provider value={tab==='복습 퀴즈'&&quizKana}><ReadingContext.Provider value={tab==='복습 퀴즈'?(quizPron??showPron):showPron}>{!item?<p>학습할 항목이 없습니다.</p>:<>
   {mistakes?<small>{items.length>0&&<>{page+1} / {items.length} · </>}{item.type||item.category}{pm.has(item.id)&&' · 누적 오답 '+(pm.get(item.id).attempts-pm.get(item.id).correct)+'회'}</small>:
     <LessonPager index={page} count={items.length} label={item.type||item.category} onChange={turnPage} disabled={busy}/>}
   {item.options?<><h3><Reading text={item.question} kana={item.kana} pron={item.pron}/></h3>{item.hint&&<p>{item.hint}</p>}{item.options.map((o,i)=><button className="option" key={i} disabled={busy||chosen!==null} onClick={()=>answer(i===item.correct)}><Reading text={o}/></button>)}{chosen!==null&&<p>{chosen?'정답':'오답'} · 정답: <Reading text={item.options[item.correct]}/><br/><Reading text={item.explanation}/></p>}</>:<><StudyCard key={date+item.id} item={item} lesson={lesson} session={session} play={text=>playAudio([text],speed,N)}/><div className="actions"><button disabled={busy||chosen!==null} onClick={()=>answer(false)}>다시 공부</button><button disabled={busy||chosen!==null} onClick={()=>answer(true)}>알고 있어요</button></div></>}{mistakes&&chosen!==null&&<button disabled={busy} onClick={nextMistake}>다음 문제</button>}</>}</ReadingContext.Provider></HiraganaContext.Provider></section>}
 </main></div></ReadingContext.Provider>
}
