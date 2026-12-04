import {createClient} from '@supabase/supabase-js';
import {GET as generate} from '../daily/route';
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
 const {error}=await db.from('lessons').upsert({lesson_date:body.lesson_date,content:c});
 return Response.json(error?{error:'저장 실패'}:{status:'saved'},{status:error?500:200});
}
