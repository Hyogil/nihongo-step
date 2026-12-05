import {createClient} from '@supabase/supabase-js';
import {timingSafeEqual} from 'node:crypto';
export const runtime='nodejs';
export const maxDuration=60;
const str={type:'string'};
const obj=(properties)=>({type:'object',additionalProperties:false,properties,required:Object.keys(properties)});
const arr=(items)=>({type:'array',items});
const learningCard=obj({jp:str,ko:str,explanation:str,usage:str,example:str,translation:str});
const schema=obj({memory:str,sentences:arr(obj({jp:str,kana:str,pron:str,ko:str,point:str,grammar:str,words:arr(obj({jp:str,kana:str,ko:str}))})),expressions:arr(learningCard),grammar:arr(learningCard),quizzes:arr(obj({question:str,options:arr(str),correct:{type:'integer'},explanation:str}))});
const normalize=s=>s.normalize('NFKC').replace(/[\p{P}\s]/gu,'');
export async function GET(req){
 const secret=process.env.CRON_SECRET, auth=req.headers.get('authorization')||'';
 if(!secret||Buffer.byteLength(auth)!==Buffer.byteLength('Bearer '+secret)||!timingSafeEqual(Buffer.from(auth),Buffer.from('Bearer '+secret))) return Response.json({error:'Unauthorized'},{status:401});
 let db,runId;
 try{
 db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const {data:existing,error:readError}=await db.from('lessons').select('lesson_date').eq('lesson_date',date).maybeSingle();if(readError)throw readError;
 if(existing)return Response.json({status:'already_exists',date});
 const cutoff=new Date(Date.now()-10*60*1000).toISOString();
 const {error:cleanup}=await db.from('generation_logs').update({status:'failed',detail:'expired'}).eq('day',date).eq('status','running').lt('started_at',cutoff);
 if(cleanup)throw cleanup;
 const claim=await db.from('generation_logs').insert({day:date,status:'running'}).select('id').single();
 if(claim.error?.code==='23505')return Response.json({status:'running',date});
 if(claim.error)throw claim.error;
 runId=claim.data.id;
 let past=[];for(let offset=0;;offset+=500){const {data,error}=await db.from('lessons').select('content').order('lesson_date').range(offset,offset+499);if(error)throw error;past.push(...data.flatMap(x=>x.content.sentences.map(s=>s.jp)));if(data.length<500)break;}
 let result,content,lastError;
 for(let attempt=0;attempt<2;attempt++){try{
 const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',messages:[{role:'system',content:'Generate exactly 10 natural beginner/intermediate Japanese sentences for a Korean learner. Include full kana, Korean pronunciation, natural Korean translation, at least 3 vocabulary items per sentence, 4 useful expressions, 3 grammar items and 5 unique four-choice quizzes with zero-based correct index and Korean explanation. For expressions give a natural phrase from the lesson, a concrete situation and listener in Korean (explanation), and register or nuance in Korean (usage). For grammar give the construction as jp, its attachment rule in Korean (explanation), and a worked substitution in Japanese explained in Korean (usage). For both supply one complete Japanese example sentence and its exact Korean translation. Avoid all prior sentences and close paraphrases. Vary settings; verify Japanese and keys.'},{role:'user',content:JSON.stringify({date,priorSentences:past.slice(-2500)})}],response_format:{type:'json_schema',json_schema:{name:'daily_lesson',strict:true,schema}}})});
 if(!response.ok)throw Error('OpenAI request failed '+response.status);
 result=await response.json(); content=JSON.parse(result.choices[0].message.content);
 const keys=content.sentences.map(s=>normalize(s.jp));const old=new Set(past.map(normalize));
 if(keys.length!==10||new Set(keys).size!==10||keys.some(k=>!k||old.has(k))||content.sentences.some(s=>!s.kana||!s.pron||!s.ko||s.words.length<3)||content.expressions.length!==4||content.grammar.length!==3||content.quizzes.length!==5||content.quizzes.some(q=>q.options.length!==4||new Set(q.options).size!==4||!Number.isInteger(q.correct)||q.correct<0||q.correct>3))throw Error('Content validation failed');
 lastError=null;break;
 }catch(err){lastError=err;}}
 if(lastError)throw lastError;
 const {error}=await db.from('lessons').insert({lesson_date:date,content});if(error&&error.code!=='23505')throw error;
 const logged=await db.from('generation_logs').update({status:error?'already_exists':'created',tokens:result.usage}).eq('id',runId);if(logged.error)throw logged.error;
 return Response.json({status:error?'already_exists':'created',date});
 }catch(e){if(db&&runId)await db.from('generation_logs').update({status:'failed',detail:'generation_or_storage_failed'}).eq('id',runId);return Response.json({error:'Generation failed; inspect server logs'},{status:500});}
}
