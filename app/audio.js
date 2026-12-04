let queueId = 0;

function player() {
  return document.getElementById('lesson-audio');
}

export function stopAudio() {
  queueId++;
  const audio = player();
  if (!audio) return;
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  audio.hidden = true;
}

export function playAudio(lines, speed, report) {
  stopAudio();
  const audio = player();
  if (!audio || !lines.length) return;
  const id = queueId;
  let position = 0;
  audio.hidden = false;
  report('');

  function next() {
    if (id !== queueId || position === lines.length) return;
    audio.src = '/api/speech?' + new URLSearchParams({voice:'css10-ja-v1',text: lines[position++]});
    audio.playbackRate = Number(speed) || 1;
    audio.play().catch(error => {
      if (id !== queueId || error.name === 'AbortError') return;
      report(error.name === 'NotAllowedError'
        ? '아래 음성 플레이어의 재생 버튼을 눌러 주세요.'
        : '음성을 불러오지 못했습니다. 듣기를 다시 눌러 주세요.');
    });
  }

  audio.onerror = () => {
    if (id === queueId) report('일본어 음성을 불러오지 못했습니다. 듣기를 다시 눌러 주세요.');
  };
  audio.onended = next;
  next();
}
