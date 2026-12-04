import {readKana,hangul} from '../../lib/japanese';
export async function POST(req){
  const list=await req.json().catch(()=>null);
  if(!Array.isArray(list)||list.length>80||list.some(t=>typeof t!=='string'||t.length>4000))return new Response(null,{status:400});
  return Response.json(await Promise.all(list.map(async t=>hangul(await readKana(t)))));
}
