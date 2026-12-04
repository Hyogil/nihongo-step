import {readings} from '../../lib/japanese';
export async function POST(req){
  const list=await req.json().catch(()=>null);
  if(!Array.isArray(list)||list.length>80||list.some(t=>typeof t!=='string'||t.length>4000))return new Response(null,{status:400});
  const rows=await Promise.all(list.map(readings));
  return Response.json(new URL(req.url).searchParams.get('format')==='both'?rows:rows.map(row=>row.pron));
}
