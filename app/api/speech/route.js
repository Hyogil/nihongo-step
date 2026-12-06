import {synthesize} from '../../lib/neural-voice.mjs';
import {wavResponse} from '../../lib/wav-response.mjs';
export const runtime='nodejs';
export async function GET(req){
  return speech(new URL(req.url).searchParams.get('text'),req.headers.get('range'));
}
export async function POST(req){
  const body=await req.json().catch(()=>null);
  return speech(body?.text);
}
const recent=new Map();
async function speech(text,range){
  if(typeof text!=='string'||!text.trim()||text.length>500)return new Response(null,{status:400});
  let wav=recent.get(text);
  if(!wav){
    wav=render(text);
    recent.set(text,wav);
    if(recent.size>16)recent.delete(recent.keys().next().value);
  }
  try{return wavResponse(await wav,range)}catch(error){if(recent.get(text)===wav)recent.delete(text);throw error}
}
async function render(text){
  const {pcm,rate}=await synthesize(text);
  const header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);
  header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  return Buffer.concat([header,pcm]);
}
