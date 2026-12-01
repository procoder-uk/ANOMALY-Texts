import test from 'node:test';
import assert from 'node:assert/strict';
import {frontmatter,safePath,generate} from '../scripts/content.mjs';
test('reject traversal and encoded paths',()=>{for(const p of ['../secret','assets/../secret','assets/%2e%2e/a','https://evil/a']) assert.throws(()=>safePath(p));});
test('reject duplicate YAML keys',()=>assert.throws(()=>frontmatter('---\nid: a\nid: b\n---\nbody','fixture')));
test('reject YAML aliases',()=>assert.throws(()=>frontmatter('---\na: &x [1]\nb: *x\n---\nbody','fixture')));
test('parse markdown body without interpreting it',()=>assert.equal(frontmatter('---\nid: a\n---\n<script>alert(1)</script>','fixture').body,'<script>alert(1)</script>'));
test('draft migration remains excluded',async()=>{const {manifest}=await generate(process.cwd());assert.equal(manifest.articles.length,0);assert.equal(manifest.collections.length,2);});
