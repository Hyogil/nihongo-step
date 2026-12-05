import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import approved from './approved.json';

// Only an exact request explicitly approved by the repository maintainer can write.
// The private random nonce keeps a public digest from revealing the lesson content.
export async function POST(req){
  if(!req.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'json required'},{status:415});
  const bytes=Buffer.from(await req.arrayBuffer());
  if(bytes.length>256000)return Response.json({error:'too large'},{status:413});
  const digest=createHash('sha256').update(bytes).digest('hex');
  if(!Object.values(approved).includes(digest))return Response.json({error:'unapproved'},{status:403});
  const data=JSON.parse(bytes.toString('utf8')||'null');
  if(!data||!Object.hasOwn(approved,data.date)||approved[data.date]!==digest)return Response.json({error:'unapproved'},{status:403});
  const {date,content}=data;
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const {error}=await db.from('lessons').upsert({lesson_date:date,content},{onConflict:'lesson_date',ignoreDuplicates:true});
  if(error)return Response.json({error:'insert failed'},{status:503});
  const result=await db.from('lessons').select('content').eq('lesson_date',date).single();
  if(result.error)return Response.json({error:'readback failed'},{status:503});
  const expected=content.sentences.map(s=>s.jp);
  const actual=result.data.content.sentences.map(s=>s.jp);
  if(JSON.stringify(expected)!==JSON.stringify(actual))return Response.json({error:'different lesson already exists',date},{status:409});
  return Response.json({date,verified:actual.length});
}
