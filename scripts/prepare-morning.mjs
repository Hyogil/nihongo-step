// Usage: node scripts/prepare-morning.mjs YYYY-MM-DD /private/lesson.json /private/request.json
// Commit ONLY app/api/morning/approved.json. After production deployment, POST the exact
// private request file with Content-Type: application/json to /api/morning and check verified=10.
import {createHash,randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
const [date,input,output]=process.argv.slice(2);
if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!output)throw Error('Missing date or private paths');
const content=JSON.parse(await readFile(input,'utf8'));
if(content.sentences?.length!==10||new Set(content.sentences.map(s=>s.jp)).size!==10||content.sentences.some(s=>!s.jp||!s.kana||!s.pron||!s.ko||!s.words?.length||s.words.some(w=>!w.jp||!w.ko))||['expressions','grammar','quizzes'].some(k=>!Array.isArray(content[k])))throw Error('Incomplete lesson');
const path='app/api/morning/approved.json',manifest=JSON.parse(await readFile(path,'utf8'));
const payload=JSON.stringify({date,nonce:randomBytes(32).toString('hex'),content});
await writeFile(output,payload,{flag:'wx',mode:0o600});
manifest[date]=createHash('sha256').update(payload).digest('hex');
await writeFile(path,JSON.stringify(manifest,null,2)+'\n');
