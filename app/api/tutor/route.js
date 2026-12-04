import {createClient} from '@supabase/supabase-js';
export async function POST(req) {
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return Response.json({error:'로그인이 필요합니다.'},{status:401});
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
  const {data:{user}} = await db.auth.getUser(auth.slice(7));
  if (!user) return Response.json({error:'다시 로그인하세요.'},{status:401});
  const body = await req.json().catch(()=>null);
  if (!body || typeof body.prompt !== 'string' || !body.prompt.trim() || body.prompt.length>6000)
    return Response.json({error:'입력 길이를 확인하세요.'},{status:400});
  const {data,error} = await db.rpc('reserve_tutor_call');
  if(error || !data) return Response.json({error:error?'사용량 조회 실패':'오늘의 AI 이용 한도는 20회입니다.'},{status:error?503:429});
  const response = await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',max_completion_tokens:650,messages:[{role:'system',content:'You are a Japanese tutor for a Korean learner. Converse briefly in Japanese and provide concise Korean feedback. For grading identify grammar errors, acceptable alternatives and a natural correction. At the end summarize expressions and recommend practice.'},{role:'user',content:body.prompt}]})});
  if(!response.ok) return Response.json({error:'AI 응답을 받을 수 없습니다.'},{status:502});
  return Response.json({reply:(await response.json()).choices[0].message.content});
}
