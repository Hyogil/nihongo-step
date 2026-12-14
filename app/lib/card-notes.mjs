const expressions={
  '靴底がすり減る':['오래 신어서 신발 밑창이 얇아지거나 무늬가 없어졌을 때 씁니다. 신발 가게에서 수선이나 교체가 필요한 이유를 설명할 수 있습니다.','すり減る는 마찰로 조금씩 닳는다는 뜻입니다. 이미 닳아 있는 상태는「靴底がすり減っています」라고 합니다.','靴底がすり減っているので、雨の日は滑りやすいです。','밑창이 닳아 있어서 비 오는 날에는 미끄러지기 쉬워요.'],
  'そろそろ':['자리를 떠나거나 다음 일을 시작할 때가 가까워졌음을 상대에게 알릴 때 씁니다.','시간을 딱 잘라 말하지 않고 부드럽게 전환을 예고합니다.','そろそろ出発しましょうか。','슬슬 출발할까요?'],
  'ついでに':['이미 하려던 일에 다른 볼일 하나를 덧붙일 때 씁니다.','첫 번째 일이 주된 목적입니다. 가는 길에 부탁할 일이 있을 때도 자연스럽습니다.','駅に行くついでに、手紙を出してきます。','역에 가는 김에 편지를 부치고 올게요.'],
  'あいにく':['예약이 다 찼거나 약속에 참석하기 어려울 때, 기대에 어긋나는 소식을 꺼내는 말입니다.','문장 앞에 놓아 아쉬움을 먼저 전합니다. 손님에게 사정을 설명할 때도 쓸 수 있습니다.','あいにく、本日は満席です。','공교롭게도 오늘은 자리가 모두 찼습니다.'],
  '思い切って':['비용이나 결과 때문에 망설이다가 결심한 행동을 이야기할 때 씁니다.','결심하기까지 망설임이 있었다는 느낌이 담깁니다.','思い切って先生に相談しました。','큰맘 먹고 선생님께 상담했습니다.']
};
const grammar={
  'に余裕がある':['명사 뒤에「に余裕がある」를 붙여 시간·돈·공간 등에 여유가 있음을 나타냅니다. 정중하게는「に余裕があります」라고 합니다.','時間＋に余裕がある → 時間に余裕があります. 시간이 충분하다는 뜻입니다. 여유가 없으면「時間に余裕がありません」이라고 합니다.','時間に余裕があるので、歩いて行きましょう。','시간에 여유가 있으니 걸어서 갑시다.'],
  'ないといけない':['동사의 ない형 뒤에 といけない를 붙여 해야 할 일을 나타냅니다. 정중하게 말할 때는 といけません을 씁니다.','帰る → 帰らない → 帰らないといけません. 돌아가야 한다는 뜻입니다.','明日は早く起きないといけません。','내일은 일찍 일어나야 합니다.'],
  'ばほど':['같은 동사를 ば형과 사전형으로 반복하고 뒤에 ほど를 붙입니다. 한쪽이 변할수록 다른 쪽도 변한다는 뜻입니다.','読む → 読めば読むほど. 읽는 양이 늘어날수록 생기는 변화를 뒤에 붙입니다.','この本は読めば読むほど面白くなります。','이 책은 읽으면 읽을수록 재미있어집니다.'],
  '分だけ':['동사의 보통형 뒤에 分だけ를 붙여 행동의 양이나 정도에 비례하는 결과를 나타냅니다.','練習する → 練習した分だけ. 이미 들인 연습량에 초점을 둡니다.','歩いた分だけ、目的地に近づきました。','걸은 만큼 목적지에 가까워졌습니다.']
};
export function storedNote(item){
  const bank=item.category==='문법'?grammar:expressions;
  const lines=bank[item.jp.replace(/[～〜~\s]/g,'')];
  const clean=value=>typeof value==='string'?value.trim():'';
  const same=(a,b)=>clean(a).normalize('NFKC').replace(/[\s\p{P}]/gu,'')===clean(b).normalize('NFKC').replace(/[\s\p{P}]/gu,'');
  const explanation=clean(item.explanation)||lines?.[0]||clean(item.source?.[item.category==='문법'?'grammar':'point']);
  const usage=clean(item.usage)||lines?.[1]||'';
  let example=clean(item.example),translation=clean(item.translation);
  if(example&&!translation&&same(example,item.source?.jp))translation=clean(item.source?.ko);
  if(!example||!translation){
    if(lines){example=lines[2];translation=lines[3];}
    else if(item.source?.jp&&item.source?.ko){example=item.source.jp;translation=item.source.ko;}
  }
  // Imported grammar already has a rule and a translated example. Usage is optional;
  // its absence must not discard the original teaching material or trigger generation.
  if(!explanation||!example||!translation)return null;
  return {title:item.jp,meaning:item.ko,explanation,usage,example,translation};
}
