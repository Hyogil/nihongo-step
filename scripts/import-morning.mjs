import {readFile,readdir} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import {open,sentenceHash} from './morning-crypto.mjs';

if(process.env.VERCEL_ENV==='production'){
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const files=await readdir('morning').catch(e=>{if(e.code==='ENOENT')return [];throw e});
  for(const file of files.filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()){
    const packet=JSON.parse(await readFile('morning/'+file,'utf8'));
    if(file!==packet.date+'.json')throw Error('Morning lesson date mismatch');
    async function read(){
      const {data,error}=await db.from('lessons').select('content').eq('lesson_date',packet.date).maybeSingle();
      if(error)throw error;
      return data?.content;
    }
    const existing=await read();
    if(!existing){
      const content=open(packet);
      const {error}=await db.from('lessons').upsert({lesson_date:packet.date,content},{onConflict:'lesson_date',ignoreDuplicates:true});
      if(error)throw error;
    }
    const stored=existing||await read();
    if(!stored||sentenceHash(stored)!==packet.sentences)throw Error('Morning lesson verification failed for '+packet.date);
    console.log('Verified morning lesson',packet.date,stored.sentences.length);
  }
}
