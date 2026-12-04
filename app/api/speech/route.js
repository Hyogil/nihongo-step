import init from '@echogarden/espeak-ng-emscripten';
import {readKana} from '../../lib/japanese';
let engine;
export async function GET(req){
  return speech(new URL(req.url).searchParams.get('text'));
}
export async function POST(req){
  const body=await req.json().catch(()=>null);
  return speech(body?.text);
}
async function speech(text){
  if(typeof text!=='string'||!text.trim()||text.length>500)return new Response(null,{status:400});
  const kana=await readKana(text);
  engine ??= init().then(module=>new module.eSpeakNGWorker()).catch(error=>{engine=null;throw error});
  const voice=await engine;
  voice.set_voice('ja');
  voice.set_rate(155);
  const chunks=[];
  voice.synthesize(kana,data=>{if(data.length)chunks.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength));return false});
  const pcm=Buffer.concat(chunks),header=Buffer.alloc(44),rate=voice.get_samplerate();
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);
  header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  return new Response(Buffer.concat([header,pcm]),{headers:{'Content-Type':'audio/wav','Cache-Control':'private, max-age=86400'}});
}
