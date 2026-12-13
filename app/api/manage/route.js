import {createClient} from '@supabase/supabase-js';
import {GET as generate} from '../daily/route';
import {compareAndSaveDay} from '../../lib/batch-store.mjs';
function database(){return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});}
async function authorized(req,db){
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
 if(!token)return false;
 const {data:{user}}=await db.auth.getUser(token);
 return user?.app_metadata?.role==='admin';
}
export async function GET(req){
 const db=database();
 if(!await authorized(req,db))return Response.json({error:'관리자 권한 필요'},{status:403});
 const {data,error}=await db.from('generation_logs').select('*').order('started_at',{ascending:false}).limit(50);
 return Response.json(error?{error:'실행 기록 조회 실패'}:{logs:data,configured:!!process.env.OPENAI_API_KEY},{status:error?503:200});
}
export async function POST(req){
 const db=database();
 if(!await authorized(req,db))return Response.json({error:'관리자 권한 필요'},{status:403});
 const body=await req.json().catch(()=>null);
 if(body?.action==='generate')return generate(new Request(req.url,{headers:{Authorization:'Bearer '+process.env.CRON_SECRET}}));
 if(!/^\d{4}-\d{2}-\d{2}$/.test(body?.lesson_date||''))return Response.json({error:'날짜를 확인하세요.'},{status:400});
 const c=body.content;
 const valid=c&&['sentences','expressions','grammar','quizzes'].every(k=>Array.isArray(c[k]))&&c.sentences.every(s=>s?.jp&&s.ko&&Array.isArray(s.words)&&s.words.every(w=>w?.jp&&w.ko))&&[...c.expressions,...c.grammar].every(x=>x?.jp&&x.ko)&&c.quizzes.every(q=>q?.question&&Array.isArray(q.options)&&Number.isInteger(q.correct)&&typeof q.options[q.correct]==='string');
 if(!valid)return Response.json({error:'학습 자료 형식을 확인하세요.'},{status:400});
 // Legacy editing changes the daily lesson while preserving imported batch sources.
 try{
  for(let attempt=0;attempt<8;attempt++){
   const previous=await db.from('lessons').select('content').eq('lesson_date',body.lesson_date).maybeSingle();
   if(previous.error)throw Error();
   const {batches,batch_revision,...lesson}=c;
   if(previous.data){
    const next={...lesson,batches:previous.data.content.batches||[]};
    if(!await compareAndSaveDay(db,body.lesson_date,previous.data.content,next))continue;
   }else{
    const inserted=await db.from('lessons').insert({lesson_date:body.lesson_date,content:lesson});
    if(inserted.error?.code==='23505')continue;
    if(inserted.error)throw Error();
   }
   return Response.json({status:'saved'});
  }
  return Response.json({error:'동시 변경으로 저장하지 못했습니다. 다시 시도하세요.'},{status:409});
 }catch{return Response.json({error:'저장 실패'},{status:503});}
}
