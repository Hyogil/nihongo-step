const compact = text => (text || '').normalize('NFKC').replace(/[\s\p{P}]/gu, '');

export function lessonCards(content) {
  if (!content) return [];
  const cards = new Map();
  function add(category, item, source, position) {
    const id = category + ':' + item.jp.normalize('NFKC').trim();
    if (!cards.has(id)) cards.set(id, {...item, id, category, source, position});
  }
  for (const sentence of content.sentences) {
    for (const word of sentence.words) add('단어', word, sentence);
  }
  for (const [category, items] of [['표현',content.expressions], ['문법',content.grammar]]) {
    items.forEach((item, position) => {
      const example = compact(item.example);
      const term = compact(item.jp);
      const source = content.sentences.find(s => example && compact(s.jp) === example)
        || content.sentences.find(s => term && compact(s.jp).includes(term));
      add(category, item, source, position);
    });
  }
  return [...cards.values()];
}
