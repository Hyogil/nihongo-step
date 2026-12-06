export function wavResponse(wav, range) {
  const headers={'Content-Type':'audio/wav','Accept-Ranges':'bytes','Cache-Control':'private, max-age=86400'};
  const match=range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) {
    return new Response(wav,{headers:{...headers,'Content-Length':String(wav.length)}});
  }
  const start=match[1]?Number(match[1]):Math.max(0,wav.length-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),wav.length-1):wav.length-1;
  if(start>end || start>=wav.length) return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+wav.length}});
  return new Response(wav.subarray(start,end+1),{status:206,headers:{...headers,
    'Content-Range':`bytes ${start}-${end}/${wav.length}`,'Content-Length':String(end-start+1)}});
}
