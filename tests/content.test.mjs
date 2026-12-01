import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {frontmatter, safePath, generate, publish, headingSlug} from '../scripts/content.mjs';
import {imageInfo} from '../scripts/images.mjs';

const repository = process.cwd();
const ANN = 'content/news/announcements/ann-1.md';
// No other article links to this one, so tests can withdraw it.
const EQUIP = 'content/news/equipment-news/equip-1.md';
const CHARTS = 'content/knowledgebase/measurement-guides/reading-charts.md';
const DIAGRAM = 'assets/diagrams/measurement-axes.png';

/** Runs [body] against a disposable copy of the repository content. */
async function fixture(body) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'anomaly-content-test-'));
  try {
    for (const dir of ['content', 'assets']) await fs.cp(path.join(repository, dir), path.join(root, dir), {recursive: true});
    const edit = async (file, change) => {
      const target = path.join(root, file);
      const before = (await fs.readFile(target, 'utf8')).replace(/\r\n/g, '\n');
      const after = change(before);
      assert.notEqual(after, before, 'fixture edit had no effect on ' + file);
      await fs.writeFile(target, after);
    };
    await body(root, edit);
  } finally { await fs.rm(root, {recursive: true, force: true}); }
}
const append = text => before => before + '\n' + text + '\n';
const meta = line => before => before.replace('status: published', 'status: published\n' + line);
const rejects = (file, change, pattern) => fixture(async (root, edit) => {
  await edit(file, change);
  await assert.rejects(generate(root), pattern);
});

test('reject traversal and encoded paths', () => {for (const p of ['../secret', 'assets/../secret', 'assets/%2e%2e/a', 'https://evil/a']) assert.throws(() => safePath(p));});
test('reject duplicate YAML keys', () => assert.throws(() => frontmatter('---\nid: a\nid: b\n---\nbody', 'fixture')));
test('reject YAML aliases', () => assert.throws(() => frontmatter('---\na: &x [1]\nb: *x\n---\nbody', 'fixture')));
test('parse markdown body without interpreting it', () => assert.equal(frontmatter('---\nid: a\n---\n<script>alert(1)</script>', 'fixture').body, '<script>alert(1)</script>'));
test('heading anchors match the application', () => assert.equal(headingSlug('Reading: the Charts, v2'), 'reading-the-charts-v2'));

test('published migration and chart guide are complete', async () => {
  const {manifest, payload} = await generate(repository);
  for (const id of ['release-1.0.0', 'tip-1', 'equip-1', 'ann-1', 'intro-1', 'inst-paraorb', 'tech-baseline', 'eq-emf', 'enc-residual', 'spir-texts', 'reading-measurement-charts']) {
    assert.ok(manifest.articles.some(a => a.id === id), id);
  }
  assert.equal(manifest.collections.length, 2);
  assert.ok(manifest.sections.some(s => s.id === 'reading-charts' && s.parent === 'measurement-guides'));
  assert.ok(manifest.files.some(f => f.path.endsWith('/' + DIAGRAM)));
  for (const entry of manifest.files) {
    const bytes = payload.get(entry.path.slice(('revisions/' + manifest.revision + '/').length));
    assert.equal(bytes.length, entry.size);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), entry.sha256);
  }
});

// Identifiers are stable because saved bookmarks and read state refer to them.
test('migrated articles keep identifiers, categories, dates and attribution', async () => {
  const {manifest} = await generate(repository);
  const expected = {
    'release-1.0.0': ['latest-release', '2026-11-30', 'ANØMALY Core Team'], 'tip-1': ['investigation-tips', '2026-11-29', 'Field Operations'],
    'equip-1': ['equipment-news', '2026-11-28', 'Engineering Dept'], 'ann-1': ['announcements', '2026-11-25', 'Privacy Engineering'],
    'intro-1': ['getting-started', '2026-11-30', 'ANØMALY Documentation v1.0'], 'inst-paraorb': ['instrument-guides', '2026-11-30', 'Module Registry Spec'],
    'tech-baseline': ['techniques', '2026-11-30', 'Field Operations Manual'], 'eq-emf': ['equipment', '2026-11-30', 'Sensor Reference Library'],
    'enc-residual': ['encyclopedia', '2026-11-30', 'Paranormal Encyclopedia'], 'spir-texts': ['spiritual-texts', '2026-11-30', 'Historical Archives']
  };
  for (const [id, [section, date, source]] of Object.entries(expected)) {
    const article = manifest.articles.find(a => a.id === id);
    assert.deepEqual([article.section, article.published_at.slice(0, 10), article.source], [section, date, source], id);
  }
});

test('checksums do not depend on the line endings of a checkout', () => fixture(async root => {
  const first = (await generate(root)).manifest.revision;
  const file = path.join(root, ANN);
  await fs.writeFile(file, (await fs.readFile(file, 'utf8')).replace(/\r?\n/g, '\r\n'));
  assert.equal((await generate(root)).manifest.revision, first);
}));

test('draft content is excluded', () => fixture(async (root, edit) => {
  await edit(EQUIP, t => t.replace('status: published', 'status: draft'));
  const {manifest} = await generate(root);
  assert.equal(manifest.articles.length, (await generate(repository)).manifest.articles.length - 1);
  assert.ok(!manifest.articles.some(a => a.id === 'equip-1'));
}));

test('assets of unpublished articles are not deployed', () => fixture(async (root, edit) => {
  await edit(CHARTS, t => t.replace('status: published', 'status: draft'));
  const {manifest} = await generate(root);
  assert.ok(!manifest.files.some(f => f.path.endsWith('/' + DIAGRAM)));
}));

test('scheduled and expired articles are withheld until due', () => fixture(async (root, edit) => {
  await edit(ANN, t => t.replace('published_at: "2026-11-25T12:00:00Z"', 'published_at: "2029-01-01T00:00:00Z"\nexpires_at: "2031-01-01T00:00:00Z"'));
  const visible = async date => (await generate(root, new Date(date))).manifest.articles.map(a => a.id);
  const before = await visible('2028-01-01T00:00:00Z');
  assert.ok(before.includes('tip-1') && !before.includes('ann-1'));
  assert.ok((await visible('2030-01-01T00:00:00Z')).includes('ann-1'));
  const after = await visible('2031-01-02T00:00:00Z');
  assert.ok(after.includes('tip-1') && !after.includes('ann-1'));
}));

test('times with offsets are published as UTC', () => fixture(async (root, edit) => {
  await edit(ANN, t => t.replace('published_at: "2026-11-25T12:00:00Z"', 'published_at: "2026-11-25T13:00:00+01:00"'));
  const {manifest} = await generate(root);
  assert.equal(manifest.articles.find(a => a.id === 'ann-1').published_at, '2026-11-25T12:00:00.000Z');
  // Times already in UTC form are left exactly as written, so unchanged content keeps its revision.
  assert.equal(manifest.articles.find(a => a.id === 'tip-1').published_at, '2026-11-29T12:00:00Z');
}));

test('reject an empty publication', () => assert.rejects(generate(repository, new Date('2000-01-01T00:00:00Z')), /empty revision/));
test('reject expiry before publication', () => rejects(ANN, meta('expires_at: "2000-01-01T00:00:00Z"'), /expiry/));
test('reject unknown properties', () => rejects(ANN, meta('pined: true'), /additional properties/));
test('reject duplicate identifiers', () => rejects(ANN, t => t.replace('id: ann-1', 'id: tip-1'), /duplicate id/));
test('reject unknown sections', () => rejects(ANN, t => t.replace('section: announcements', 'section: nowhere'), /unknown section/));
test('reject missing article links', () => rejects(ANN, append('[x](article:nowhere)'), /missing article/));
test('reject missing related articles', () => rejects(ANN, meta('related: [nowhere]'), /missing article/));
test('reject missing heading anchors', () => rejects(ANN, append('[x](#nowhere)'), /missing heading anchor/));
test('accept present heading anchors and footnotes', () => fixture(async (root, edit) => {
  await edit(ANN, append('## Local data\n\nSee [above](#local-data) and a note.[^a]\n\n[^a]: Ibid.\n\n- [x] Done\n- [ ] Pending'));
  await generate(root);
}));
test('reject remote images', () => rejects(ANN, append('![x](https://example.com/a.png)'), /Unsafe path|local assets/));
test('reject insecure links', () => rejects(ANN, append('[x](http://example.com/)'), /Unsafe path|local assets/));
test('reject traversal image paths', () => rejects(ANN, append('![x](assets/../package.json)'), /Unsafe path/));
test('reject missing assets', () => rejects(ANN, append('![x](/assets/absent.png)'), /missing asset/));
test('reject excessive nesting', () => rejects(ANN, append('>'.repeat(40) + ' deep'), /nested too deeply/));
test('reject links to drafts', () => fixture(async (root, edit) => {
  await edit(ANN, t => t.replace('status: published', 'status: draft'));
  await edit(CHARTS, append('[x](article:ann-1)'));
  await assert.rejects(generate(root), /links to draft article/);
}));
test('reject damaged images', () => fixture(async root => {
  await fs.writeFile(path.join(root, DIAGRAM), 'not an image');
  await assert.rejects(generate(root), /not a supported image/);
}));
test('reject oversized image dimensions', () => fixture(async root => {
  const file = path.join(root, DIAGRAM);
  const bytes = await fs.readFile(file);
  bytes.writeUInt32BE(100000, 16); bytes.writeUInt32BE(100000, 20);
  await fs.writeFile(file, bytes);
  await assert.rejects(generate(root), /dimensions/);
}));
test('reject oversized articles', () => rejects(ANN, append('x'.repeat(262144)), /256 KiB/));
test('reject invalid UTF-8', () => fixture(async root => {
  await fs.appendFile(path.join(root, ANN), Buffer.from([0xc3, 0x28]));
  await assert.rejects(generate(root), /UTF-8/);
}));
test('reject section cycles', () => fixture(async (root, edit) => {
  await edit('content/knowledgebase/sections.json', t => t.replace('"id": "measurement-guides",', '"id": "measurement-guides",\n      "parent": "reading-charts",'));
  await assert.rejects(generate(root), /cycle/);
}));
test('read image dimensions', async () => {
  assert.ok(imageInfo('a.png', await fs.readFile(path.join(repository, DIAGRAM))).width > 0);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x20, 0x00, 0x40, 0x03]);
  assert.deepEqual(imageInfo('a.jpg', jpeg), {width: 64, height: 32});
  assert.equal(imageInfo('a.png', jpeg), null);
});
test('build writes exactly the manifest and its files', () => fixture(async root => {
  const {manifest} = await publish(root);
  for (const entry of manifest.files) assert.equal((await fs.stat(path.join(root, 'dist', entry.path))).size, entry.size);
  assert.equal(JSON.parse(await fs.readFile(path.join(root, 'dist/manifest.json'), 'utf8')).revision, manifest.revision);
}));

// Extended Markdown blocks.
const block = body => append(body);
test('accept every extended block', () => fixture(async (root, edit) => {
  await edit(ANN, block(['> [!DETAILS] More', '> Hidden.', '', '> [!STEPS]', '> 1. One', '> 2. Two', '', '> [!GALLERY] Pictures',
    '> ![a](/' + DIAGRAM + ')', '> ![b](/' + DIAGRAM + ')', '', '> [!FEATURE] Card', '> Text.', '', '> [!VIDEO] Clip',
    '> [Watch](https://example.org/v)', '', '`status:Planned` and `version:1.0.0`'].join('\n')));
  await generate(root);
}));
test('reject unknown block markers', () => rejects(ANN, block('> [!NOTICE]\n> x'), /unknown block marker/));
test('reject details without a title', () => rejects(ANN, block('> [!DETAILS]\n> x'), /DETAILS needs a title/));
test('reject steps without a list', () => rejects(ANN, block('> [!STEPS]\n> x'), /STEPS needs a list/));
test('reject a gallery of one image', () => rejects(ANN, block('> [!GALLERY]\n> ![a](/' + DIAGRAM + ')'), /at least two images/));
test('reject a video without a secure link', () => rejects(ANN, block('> [!VIDEO]\n> nothing'), /exactly one https link/));
test('reject unknown icons', () => fixture(async (root, edit) => {
  await edit('content/news/sections.json', t => t.replace('"id": "announcements",', '"id": "announcements",\n      "icon": "unicorn",'));
  await assert.rejects(generate(root), /unknown icon/);
}));
test('reject archived targets and hide archived articles', () => fixture(async (root, edit) => {
  await edit(EQUIP, t => t.replace('status: published', 'status: archived'));
  assert.ok(!(await generate(root)).manifest.articles.some(a => a.id === 'equip-1'));
  await edit(CHARTS, append('[x](article:equip-1)'));
  await assert.rejects(generate(root), /links to archived article/);
}));

test('share pages are static, escaped and limited to published articles', () => fixture(async (root, edit) => {
  await edit(ANN, t => t.replace(/^title: .*$/m, 'title: "<script>alert(1)</script>"') + '\n<img src=x onerror=alert(1)>\n\n[bad](javascript:alert(1))\n');
  await edit('content/news/investigation-tips/tip-1.md', t => t.replace('status: published', 'status: draft'));
  await publish(root);
  const page = await fs.readFile(path.join(root, 'dist/articles/ann-1/index.html'), 'utf8');
  assert.ok(!/<script|onerror=|href="javascript/i.test(page.replace(/&lt;.*?&gt;/g, '')));
  assert.ok(page.includes("default-src 'none'") && page.includes('anomaly://article/ann-1'));
  await assert.rejects(fs.access(path.join(root, 'dist/articles/tip-1/index.html')));
}));
test('share pages point at revision images and sibling articles', async () => {
  const {pages, prefix} = await generate(repository);
  const page = pages.get('articles/reading-measurement-charts/index.html').toString();
  assert.ok(page.includes(`src="../../${prefix}${DIAGRAM}"`));
  assert.ok(page.includes('href="../eq-emf/"'));
  assert.ok(!page.includes('[!WARNING]') && page.includes('<strong>Warning</strong>'));
});

test('ANØMALY Link is never described as working', async () => {
  const {manifest, payload} = await generate(repository);
  const text = [...payload].filter(([p]) => p.endsWith('.md')).map(([, b]) => b.toString()).join('\n') +
    manifest.articles.map(a => a.title + ' ' + a.summary).join('\n');
  assert.ok(!/mesh network|multi-device|operates over local secure transports|entirely offline/i.test(text));
  for (const line of text.split('\n').filter(l => l.includes('ANØMALY Link'))) assert.match(line, /Planned/);
});

// Every fenced "markdown" example in the authoring guide must publish as written.
test('authoring examples are valid', async () => {
  const guide = (await fs.readFile(path.join(repository, 'docs/AUTHORING.md'), 'utf8')).replace(/\r\n/g, '\n');
  const examples = [...guide.matchAll(/^(````?)markdown\n([\s\S]*?)^\1$/gm)].map(m => m[2]);
  assert.ok(examples.length >= 10, 'found ' + examples.length + ' examples');
  for (const [index, example] of examples.entries()) {
    await fixture(async (root, edit) => {
      await edit(ANN, append('## Reading the axes\n\n' + example));
      await generate(root).catch(e => assert.fail(`example ${index + 1}: ${e.message}`));
    });
  }
});
test('templates publish once their placeholders are filled', () => fixture(async root => {
  const read = async file => (await fs.readFile(path.join(repository, file), 'utf8')).replace(/\r\n/g, '\n');
  const collections = JSON.parse(await read('content/collections.json'));
  collections.collections.push(...JSON.parse(await read('templates/collections.json')).collections);
  await fs.writeFile(path.join(root, 'content/collections.json'), JSON.stringify(collections));
  await fs.mkdir(path.join(root, 'content/new'), {recursive: true});
  const sections = (await read('templates/sections.json')).replace('"knowledgebase"', '"replace-with-collection-id"');
  await fs.writeFile(path.join(root, 'content/new/sections.json'), sections);
  const article = (await read('templates/article.md')).replace('status: draft', 'status: published')
    .replace('collection: knowledgebase', 'collection: replace-with-collection-id')
    .replace('section: getting-started', 'section: replace-with-section-id').replace('2027-01-01', '2026-01-01');
  await fs.writeFile(path.join(root, 'content/new/article.md'), article);
  assert.ok((await generate(root)).manifest.articles.some(a => a.id === 'replace-with-permanent-id'));
}));
