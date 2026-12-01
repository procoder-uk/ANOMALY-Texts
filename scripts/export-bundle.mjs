/**
 * Writes the current published revision into the application's packaged offline fallback.
 * Usage: npm run bundle -- <path-to>/app/src/main/assets/content
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {generate, write} from './content.mjs';

const target = process.argv[2] && path.resolve(process.argv[2]);
if (!target || path.basename(target) !== 'content' || path.basename(path.dirname(target)) !== 'assets') {
  console.error('Provide the application assets/content directory.');
  process.exit(1);
}
const result = await generate(process.cwd());
await fs.rm(path.join(target, 'revisions'), {recursive: true, force: true});
await write(result, target);
console.log('Bundled revision ' + result.manifest.revision + ' from ' + result.manifest.source_commit);
