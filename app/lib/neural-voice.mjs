import * as ort from 'onnxruntime-node';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let initialization;
async function loadVoice() {
  const dir = path.join(process.cwd(), 'voice-assets');
  const runtime = name => import(/* webpackIgnore: true */ pathToFileURL(path.join(dir, name)).href);
  const [module, shortText, wasm, configText, session] = await Promise.all([
    runtime('phonemizer.mjs'), runtime('short-text.mjs'),
    readFile(path.join(dir, 'phonemizer.wasm')),
    readFile(path.join(dir, 'japanese.onnx.json'), 'utf8'),
    ort.InferenceSession.create(path.join(dir, 'japanese.onnx'), {intraOpNumThreads: 2, interOpNumThreads: 1})
  ]);
  await module.default({module_or_path: wasm});
  return {phonemizer: new module.WasmPhonemizer(configText), session, config: JSON.parse(configText), shortText};
}
function integers(values, shape) {
  return new ort.Tensor('int64', BigInt64Array.from(values, BigInt), shape);
}
export async function synthesize(text) {
  initialization ??= loadVoice().catch(error => { initialization = undefined; throw error; });
  const {phonemizer, session, config, shortText} = await initialization;
  const result = phonemizer.phonemize(text, 'ja');
  let ids, prosody;
  try {
    ids = Array.from(result.phonemeIds);
    const flat = result.prosodyFeatures;
    prosody = ids.map((_, i) => Array.from(flat.subarray(i * 3, i * 3 + 3)));
  } finally { result.free(); }
  const {noiseScale,noiseW} = shortText.adjustScalesForShortInput(ids.length, 0.45, 0.55);
  const padded = shortText.padPhonemeIds(ids, prosody);
  const count = padded.phonemeIds.length;
  const output = await session.run({
    speaker_embedding: new ort.Tensor("float32", new Float32Array(256), [1,256]),
    speaker_embedding_mask: integers([0], [1,1]),
    input: integers(padded.phonemeIds, [1,count]), input_lengths: integers([count], [1]),
    lid: integers([config.language_id_map.ja], [1]),
    scales: new ort.Tensor('float32', Float32Array.of(noiseScale,1.14,noiseW), [3]),
    prosody_features: integers(padded.prosodyFeatures.flat(), [1,count,3])
  });
  let samples = output.output.data;
  const durations = output.durations?.data;
  if (durations) {
    const hop = config.audio.hop_size || 256;
    samples = padded.wasPadded ? shortText.trimPaddingByDurations(samples,durations,padded.frontPad,padded.backPad,hop)
                               : shortText.trimEosRegion(samples,durations,hop);
  }
  const pcm = Buffer.alloc(samples.length * 2);
  for (let i=0; i<samples.length; i++) pcm.writeInt16LE(Math.round(Math.max(-1,Math.min(1,samples[i])) * 32767), i*2);
  return {pcm,rate:config.audio.sample_rate};
}
