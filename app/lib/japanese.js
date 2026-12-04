import kuromoji from 'kuromoji';
import path from 'node:path';
let dictionary;
export async function readings(text) {
  dictionary ??= new Promise((resolve,reject)=>kuromoji.builder({
    dicPath:path.join(process.cwd(),'node_modules/kuromoji/dict')
  }).build((err,value)=>err?reject(err):resolve(value))).catch(err=>{dictionary=null;throw err});
  const tokens=(await dictionary).tokenize(text);
  const kana=tokens.map(t=>t.reading||t.surface_form).join('').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const pron=hangul(tokens.map(t=>t.pronunciation||t.reading||t.surface_form).join(''));
  return {kana,pron};
}
const kana='あいうえおかきくけこがぎぐげござじずぜぞさしすせそたちつてとだぢづでどなにぬねのはひふへほばびぶべぼぱぴぷぺぽまみむめもやゆよらりるれろわゐゑをゔぁぃぅぇぉゃゅょ';
const syllables='아이우에오카키쿠케코가기구게고자지즈제조사시스세소타치츠테토다지즈데도나니누네노하히후헤호바비부베보파피푸페포마미무메모야유요라리루레로와이에오부아이우에오야유요';
const sounds=Object.fromEntries([...kana].map((c,i)=>[c,syllables[i]]));
const pairs={しゃ:'샤',しゅ:'슈',しょ:'쇼',じゃ:'자',じゅ:'주',じょ:'조',ちゃ:'차',ちゅ:'추',ちょ:'초',ふぁ:'파',ふぃ:'피',ふぇ:'페',ふぉ:'포',てぃ:'티',でぃ:'디',しぇ:'셰',ちぇ:'체',じぇ:'제',つぁ:'차',うぃ:'위',うぇ:'웨',うぉ:'워'};
for(const [k,vals] of Object.entries({き:'캬큐쿄',ぎ:'갸규교',に:'냐뉴뇨',ひ:'햐휴효',び:'뱌뷰뵤',ぴ:'퍄퓨표',み:'먀뮤묘',り:'랴류료'}))
  [...'ゃゅょ'].forEach((c,i)=>pairs[k+c]=vals[i]);
export function hangul(value){
  const chars=[...value.normalize('NFKC')].map(c=>/[ァ-ヶ]/.test(c)?String.fromCharCode(c.charCodeAt(0)-96):c);
  let result='';
  for(let i=0;i<chars.length;i++){
    const c=chars[i], next=chars[i+1]||'', pair=pairs[c+next];
    if(pair){result+=pair;i++;continue}
    if(c==='ん'||c==='っ'){
      const prev=result.charCodeAt(result.length-1);
      const final=c==='ん'?4:/[か-ご]/.test(next)?1:/[ぱ-ぽ]/.test(next)?17:19;
      if(prev>=44032&&prev<=55203&&(prev-44032)%28===0)result=result.slice(0,-1)+String.fromCharCode(prev+final);
      else result+=c==='ん'?'응':'';
    }else result+=sounds[c]??(c==='ー'?'ー':c);
  }
  return result;
}
