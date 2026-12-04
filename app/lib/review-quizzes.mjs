const category = '복습 퀴즈';

function seedFor(text) {
  let seed = 2166136261;
  for (const ch of text) seed = Math.imul(seed ^ ch.codePointAt(0), 16777619);
  return seed >>> 0;
}

function makeQuestion(id, type, question, hint, answer, alternatives, explanation) {
  const pool = [...new Set(alternatives)].filter(value => value && value !== answer);
  if (!pool.length) return null;
  const seed = seedFor(id);
  const start = seed % pool.length;
  const options = Array.from({length:Math.min(3, pool.length)}, (_, i) => pool[(start+i)%pool.length]);
  const correct = (seed >>> 8) % (options.length+1);
  options.splice(correct, 0, answer);
  return {id, type, category, question, hint, options, correct, explanation};
}

export function buildReviewQuizzes(lessons) {
  const sentences = lessons.flatMap(l => l.content.sentences);
  const words = sentences.flatMap(s => s.words || []);
  const quizzes = [];
  for (const lesson of lessons) {
    const {sentences:rows, quizzes:original=[]} = lesson.content;
    const localWords = rows.flatMap(s => s.words || []);
    for (const s of rows) {
      const id = lesson.lesson_date + ':' + s.jp;
      const translations = [...rows, ...sentences].filter(other => other.jp !== s.jp).map(other => other.ko);
      const meaning = makeQuestion('meaning:'+id, '문장 복습', s.jp, '문장의 뜻을 고르세요.', s.ko, translations, s.jp+' · '+s.ko);
      if (meaning) quizzes.push({...meaning,kana:s.kana,pron:s.pron});

      const target = (s.words || []).filter(w => w.jp && w.ko && s.jp.includes(w.jp))
        .sort((a,b) => b.jp.length-a.jp.length)[0];
      if (!target) continue;
      const choices = [...localWords, ...words].filter(w => w.jp && w.ko !== target.ko && !s.jp.includes(w.jp)).map(w => w.jp);
      const cloze = makeQuestion('cloze:'+id+':'+target.jp, '단어 빈칸', s.jp.replaceAll(target.jp,'（　　）'),
        s.ko+' · 빈칸에 들어갈 단어를 고르세요.', target.jp, choices, s.jp+' · '+target.jp+' ('+target.ko+')');
      if (cloze) quizzes.push(cloze);
    }
    original.forEach((q,i) => quizzes.push({...q, id:'quiz:'+lesson.lesson_date+':'+i, type:'기존 퀴즈', category}));
  }
  return quizzes;
}
