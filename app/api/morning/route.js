import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import approved from './approved.json';
import {importBatch, inspectBatches} from '../../lib/batch-store.mjs';
import {validateBatch} from '../../lib/lesson-batches.mjs';

export const maxDuration=60;

// Only an exact request explicitly approved by the repository maintainer can write.
// The private random nonce keeps a public digest from revealing the lesson content.
export async function POST(req){
  if(!req.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'json required'},{status:415});
  const bytes=Buffer.from(await req.arrayBuffer());
  if(bytes.length>1000000)return Response.json({error:'too large'},{status:413});
  const digest=createHash('sha256').update(bytes).digest('hex');
  if(!Object.values(approved).includes(digest))return Response.json({error:'unapproved'},{status:403});
  let data;
  try{data=JSON.parse(bytes.toString('utf8'));}catch{return Response.json({error:'invalid json'},{status:400});}
  const key=data?.action==='inspect'?'inspect:'+data.inspection_id:data?.run_id?'run:'+data.run_id:data?.date;
  if(!data||!Object.hasOwn(approved,key)||approved[key]!==digest)return Response.json({error:'unapproved'},{status:403});
  const {date,content}=data;
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  if(data.action==='inspect'){
    if(!Array.isArray(data.run_ids))return Response.json({error:'run_ids required'},{status:400});
    try{return Response.json(await inspectBatches(db,data.run_ids));}
    catch{return Response.json({error:'inspection failed, retry'},{status:503});}
  }
  if(data.run_id){
    try{validateBatch(data);}catch(error){return Response.json({error:error.message},{status:400});}
    try{const {httpStatus=200,...result}=await importBatch(db,data);return Response.json(result,{status:httpStatus});}
    catch{return Response.json({error:'batch storage or readback failed, retry original request',date,run_id:data.run_id},{status:503});}
  }
  const {error}=await db.from('lessons').upsert({lesson_date:date,content},{onConflict:'lesson_date',ignoreDuplicates:true});
  if(error)return Response.json({error:'insert failed'},{status:503});
  const result=await db.from('lessons').select('content').eq('lesson_date',date).single();
  if(result.error)return Response.json({error:'readback failed'},{status:503});
  const expected=content.sentences.map(s=>s.jp);
  const actual=result.data.content.sentences.map(s=>s.jp);
  if(JSON.stringify(expected)!==JSON.stringify(actual))return Response.json({error:'different lesson already exists',date},{status:409});
  return Response.json({date,verified:actual.length});
}
