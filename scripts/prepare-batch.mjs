// node scripts/prepare-batch.mjs /private/batch.json /private/request.json
// Input contains date, run_id, scheduled_for, content and the complete source.
// Inspection input: {action:'inspect',run_ids:[...]}.
// Commit only approved.json. POST the exact private request bytes to /api/morning.
import {createHash, randomBytes, randomUUID} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {validateBatch} from '../app/lib/lesson-batches.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw Error('Private input and output paths required');
const data = JSON.parse(await readFile(input, 'utf8'));
let key;
if (data.action === 'inspect') {
  if (!Array.isArray(data.run_ids) || data.run_ids.some(id => !/^[0-9a-f-]{36}$/.test(id))) throw Error('Run IDs required');
  data.inspection_id = randomUUID();
  key = 'inspect:' + data.inspection_id;
} else {
  validateBatch(data);
  key = 'run:' + data.run_id;
}
const path = 'app/api/morning/approved.json';
const manifest = JSON.parse(await readFile(path, 'utf8'));
if (Object.hasOwn(manifest, key)) throw Error('Already approved. Reuse the original private request');
const payload = JSON.stringify({...data, nonce: randomBytes(32).toString('hex')});
await writeFile(output, payload, {flag: 'wx', mode: 0o600});
manifest[key] = createHash('sha256').update(payload).digest('hex');
await writeFile(path, JSON.stringify(manifest, null, 2) + '\n');
