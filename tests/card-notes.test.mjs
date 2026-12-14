import test from 'node:test';
import assert from 'node:assert/strict';
import {storedNote} from '../app/lib/card-notes.mjs';
import {cardNoteInput,generateCardNote,cardNoteFailure} from '../app/lib/generate-card-note.mjs';

const note={title:'靴底がすり減る',meaning:'밑창이 닳다',explanation:'오래 신은 신발을 설명합니다.',usage:'이미 닳은 상태에 씁니다.',example:'靴底がすり減っています。',translation:'밑창이 닳아 있어요.'};
const content={sentences:[{jp:'靴底がすり減っています。',ko:'밑창이 닳아 있어요.'},{jp:'傘を買いました。',ko:'우산을 샀어요.'}],
 expressions:[{jp:'靴底がすり減る',ko:'밑창이 닳다',example:'靴底がすり減っています。'},{jp:'傘を買う',ko:'우산을 사다'}],grammar:[]};

test('the reported expression has complete saved teaching material without generation',()=>{
 const saved=storedNote({...content.expressions[0],category:'표현'});
 assert.ok(saved.explanation.includes('신발'));
 assert.ok(saved.usage.includes('すり減'));
 assert.ok(saved.example.includes('靴底'));
 assert.ok(saved.translation.includes('밑창'));
 assert.equal(storedNote({jp:'아직 저장하지 않은 표현',category:'표현'}),null);
});
test('imported rules and translated examples are usable without an optional usage field',()=>{
 const original={category:'문법',jp:'～てから',ko:'~한 뒤에',explanation:'동사의 て형에 から를 붙여 행동의 순서를 나타냅니다.',example:'手を洗ってから食べます。',translation:'손을 씻은 뒤에 먹습니다.'};
 const saved=storedNote(original);
 assert.equal(saved.explanation,original.explanation);
 assert.equal(saved.example,original.example);
 assert.equal(saved.translation,original.translation);
 assert.equal(saved.usage,'');
 assert.equal(storedNote({...original,translation:'',source:{jp:original.example,ko:original.translation}}).translation,original.translation);
 assert.equal(storedNote({...original,translation:'',source:{jp:'違います。',ko:'다릅니다.'}}).example,'違います。');
 assert.equal(storedNote({...original,translation:''}),null);
});
test('the reported grammar has a rule, worked substitution and translated example',()=>{
 const saved=storedNote({category:'문법',jp:'～に余裕がある',ko:'~에 여유가 있다'});
 assert.ok(saved.explanation.includes('명사'));
 assert.ok(saved.usage.includes('時間＋に余裕がある'));
 assert.ok(saved.translation.includes('시간에 여유'));
});
test('only the selected entry and its relevant source are sent upstream',async()=>{
 const input=cardNoteInput(content,'expressions',0);
 assert.deepEqual(JSON.parse(JSON.stringify(input.sentences)),[content.sentences[0]]);
 const output=await generateCardNote(input,{apiKey:'test-key',fetchImpl:async(url,options)=>{
   const body=JSON.parse(options.body);
   assert.deepEqual(JSON.parse(body.messages[1].content),JSON.parse(JSON.stringify(input)));
   assert.ok(!body.messages[1].content.includes('傘'));
   assert.equal(body.response_format.json_schema.schema.type,'object');
   return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(note)}}]})};
 }});
 assert.deepEqual(output,note);
});
test('invalid positions and categories cannot select unrelated lesson data',()=>{
 for(const [kind,position] of [['expressions',-1],['expressions',2],['expressions','0'],['unknown',0]])assert.equal(cardNoteInput(content,kind,position),null);
});
test('upstream failure and incomplete output remain retryable errors',async()=>{
 await assert.rejects(generateCardNote({}, {apiKey:'test-key',fetchImpl:async()=>({ok:false,status:429})}),/upstream_429/);
 await assert.rejects(generateCardNote({}, {apiKey:'test-key',fetchImpl:async()=>({ok:true,json:async()=>({choices:[{finish_reason:'length',message:{content:'{}'}}]})})}),/incomplete/);
 await assert.rejects(generateCardNote({}, {apiKey:'test-key',fetchImpl:async()=>({ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({...note,usage:''})}}]})})}),/incomplete/);
});
test('a stalled generation is aborted rather than holding the card indefinitely',async()=>{
 await assert.rejects(generateCardNote({}, {apiKey:'test-key',timeoutMs:5,fetchImpl:async(url,{signal})=>new Promise((resolve,reject)=>{
   signal.addEventListener('abort',()=>reject(new DOMException('Timed out','AbortError')),{once:true});
 })}),{name:'AbortError'});
});
test('billing and authentication failures are distinguished from transient delays without exposing provider details',async()=>{
 let caught;
 try{await generateCardNote({}, {apiKey:'test-key',fetchImpl:async()=>({ok:false,status:429,json:async()=>({error:{code:'insufficient_quota',message:'private provider details'}})})});}catch(error){caught=error;}
 assert.equal(cardNoteFailure(caught).code,'quota');
 assert.ok(!JSON.stringify(cardNoteFailure(caught)).includes('private provider details'));
 assert.equal(cardNoteFailure(Error('upstream_401')).code,'configuration');
 assert.equal(cardNoteFailure(Error('upstream_429')).code,'rate_limit');
 assert.equal(cardNoteFailure(new DOMException('timeout','AbortError')).code,'timeout');
});
