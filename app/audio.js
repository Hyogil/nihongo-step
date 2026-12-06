let playback;
const silentWav = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

export function stopAudio() {
  playback?.controller.abort();
  const audio = document.getElementById('lesson-audio');
  if (audio) {
    audio.onended = audio.onerror = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio.hidden = true;
  }
  if (playback?.url) URL.revokeObjectURL(playback.url);
  playback = undefined;
}

export function playAudio(lines, speed, report) {
  stopAudio();
  const audio = document.getElementById('lesson-audio');
  if (!audio || !lines.length) return;
  const state = { controller: new AbortController(), url: null };
  playback = state;
  let index = 0;
  // Start this same element within the tap, before waiting for synthesis.
  audio.src = silentWav;
  audio.play().catch(() => {});
  report('음성을 준비하고 있습니다.');

  async function next() {
    if (state !== playback || index >= lines.length) return;
    try {
      const params = new URLSearchParams({voice:'css10-ja-v2',text:lines[index++]});
      const response = await fetch('/api/speech?' + params, {signal:state.controller.signal});
      if (!response.ok) throw Error('speech');
      const blob = await response.blob();
      if (state !== playback) return;
      if (!blob.size) throw Error('empty');
      const previous = state.url;
      state.url = URL.createObjectURL(blob);
      audio.src = state.url;
      if (previous) URL.revokeObjectURL(previous);
      audio.hidden = false;
      audio.playbackRate = Number(speed) || 1;
      audio.onended = next;
      audio.onerror = () => { if (state === playback) report('일본어 음성을 재생할 수 없습니다. 듣기를 다시 눌러 주세요.'); };
      report('');
      await audio.play();
    } catch (error) {
      if (state !== playback || error.name === 'AbortError') return;
      report(error.name === 'NotAllowedError'
        ? '화면 상단 음성 플레이어의 재생 버튼을 눌러 주세요.'
        : '음성을 불러오지 못했습니다. 듣기를 다시 눌러 주세요.');
    }
  }
  next();
}
