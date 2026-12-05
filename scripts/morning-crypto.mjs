import {createECDH,createHash,createCipheriv,createDecipheriv,hkdfSync,randomBytes} from 'node:crypto';

const info=Buffer.from('nihongo-step/morning-lessons/v1');
function recipient(){
  if(!process.env.CRON_SECRET)throw Error('CRON_SECRET missing');
  const pair=createECDH('prime256v1');
  for(let counter=0;;counter++){
    const bytes=createHash('sha256').update(info).update(String(counter)).update(process.env.CRON_SECRET).digest();
    try{pair.setPrivateKey(bytes);return pair}catch{continue}
  }
}
export const publicKey=()=>recipient().getPublicKey('base64');
const digest=value=>createHash('sha256').update(value).digest('hex');
export const sentenceHash=content=>digest(JSON.stringify(content.sentences.map(s=>s.jp)));
export const lessonHash=content=>digest(JSON.stringify(content));
function derive(pair,peer,iv){
  return hkdfSync('sha256',pair.computeSecret(Buffer.from(peer,'base64')),iv,info,32);
}
export function seal(key,date,content){
  const pair=createECDH('prime256v1');pair.generateKeys();
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',derive(pair,key,iv),iv);
  cipher.setAAD(Buffer.from(date));
  const body=Buffer.concat([cipher.update(JSON.stringify(content),'utf8'),cipher.final()]);
  return {date,hash:lessonHash(content),sentences:sentenceHash(content),peer:pair.getPublicKey('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),body:body.toString('base64')};
}
export function open(packet){
  const iv=Buffer.from(packet.iv,'base64');
  const cipher=createDecipheriv('aes-256-gcm',derive(recipient(),packet.peer,iv),iv);
  cipher.setAAD(Buffer.from(packet.date));cipher.setAuthTag(Buffer.from(packet.tag,'base64'));
  const data=JSON.parse(Buffer.concat([cipher.update(Buffer.from(packet.body,'base64')),cipher.final()]).toString());
  if(lessonHash(data)!==packet.hash||sentenceHash(data)!==packet.sentences)throw Error('Invalid lesson digest');
  return data;
}
