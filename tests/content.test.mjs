import test from 'node:test';
import assert from 'node:assert/strict';
import {frontmatter,safePath,generate} from '../scripts/content.mjs';
test('reject traversal and encoded paths',()=>{for(const p of ['../secret','assets/../secret','assets/%2e%2e/a','https://evil/a']) assert.throws(()=>safePath(p));});
test('reject duplicate YAML keys',()=>assert.throws(()=>frontmatter('---\nid: a\nid: b\n---\nbody','fixture')));
test('reject YAML aliases',()=>assert.throws(()=>frontmatter('---\na: &x [1]\nb: *x\n---\nbody','fixture')));
test('parse markdown body without interpreting it',()=>assert.equal(frontmatter('---\nid: a\n---\n<script>alert(1)</script>','fixture').body,'<script>alert(1)</script>'));
test('published migration and chart guide are complete',async()=>{const {manifest}=await generate(process.cwd());assert.equal(manifest.articles.length,11);assert.equal(manifest.collections.length,2);assert.ok(manifest.sections.some(s=>s.id==='reading-charts'&&s.parent==='measurement-guides'));assert.ok(manifest.files.some(f=>f.path.endsWith('/assets/diagrams/measurement-axes.png')));});
test('draft content is excluded',async()=>{
  const fs=await import('node:fs/promises');const os=await import('node:os');const path=await import('node:path');
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'anomaly-content-test-'));
  try {
    await fs.cp('content',path.join(root,'content'),{recursive:true});
    await fs.cp('schemas',path.join(root,'schemas'),{recursive:true});
    await fs.cp('assets',path.join(root,'assets'),{recursive:true});
    const file=path.join(root,'content/news/announcements/ann-1.md');
    await fs.writeFile(file,(await fs.readFile(file,'utf8')).replace('status: published','status: draft'));
    const {manifest}=await generate(root);
    assert.equal(manifest.articles.length,10);
    assert.ok(!manifest.articles.some(a=>a.id==='ann-1'));
  } finally { await fs.rm(root,{recursive:true,force:true}); }
});
