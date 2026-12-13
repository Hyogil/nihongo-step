// node scripts/capture-completed-batch.mjs /private/latest-result.json /private/batch.json
import {readFile, writeFile} from 'node:fs/promises';
import {captureCompletedResult} from '../app/lib/intensive-source.mjs';
import {validateBatch} from '../app/lib/lesson-batches.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw Error('Private input and output paths required');
const result = JSON.parse(await readFile(input, 'utf8'));
const batch = captureCompletedResult(result);
validateBatch(batch);
await writeFile(output, JSON.stringify(batch), {flag: 'wx', mode: 0o600});
