// node scripts/capture-generated-batch.mjs /private/source.txt /private/current-run.json /private/batch.json
// current-run.json is the actual in-progress record returned by automations.peek.
import {readFile, writeFile} from 'node:fs/promises';
import {captureSourceForRun} from '../app/lib/intensive-source.mjs';
import {validateBatch} from '../app/lib/lesson-batches.mjs';

const [input, record, output] = process.argv.slice(2);
if (!input || !record || !output) throw Error('Private source, actual run record and output paths required');
const run = JSON.parse(await readFile(record, 'utf8'));
if (run.recorded_status !== 'in_progress') throw Error('Actual in-progress run record required');
const batch = captureSourceForRun({run_id: run.id, scheduled_for: run.scheduled_for,
  content_text: await readFile(input, 'utf8'), content_truncated: false});
validateBatch(batch);
await writeFile(output, JSON.stringify(batch), {flag: 'wx', mode: 0o600});
