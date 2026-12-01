import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL, fileURLToPath} from 'node:url';
import YAML from 'yaml';
import Ajv from 'ajv';
import formats from 'ajv-formats';
import MarkdownIt from 'markdown-it';
import footnotes from 'markdown-it-footnote';
import {imageInfo} from './images.mjs';
import {blockProblems, ICONS} from './markdown.mjs';
import {articlePage} from './pages.mjs';

// These limits mirror the checks made by the application before it activates a revision.
const LIMITS = {manifest: 1048576, article: 262144, asset: 8388608, revision: 67108864, entries: 2000, pixels: 40000000, markdownDepth: 24};
const SCHEMAS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'schemas');

const digest = b => crypto.createHash('sha256').update(b).digest('hex');
const fail = (file, message) => {throw new Error(file + ': ' + message);};
/** The application reads UTC timestamps only, so offsets and other spellings are converted. */
function normaliseTimes(item, file) {
  for (const key of ['published_at', 'expires_at', 'updated_at']) {
    if (item[key] === undefined) continue;
    if (Number.isNaN(Date.parse(item[key]))) fail(file, key + ' is not a valid time');
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,9})?Z$/.test(item[key])) item[key] = new Date(item[key]).toISOString();
  }
}
export function safePath(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_./-]+$/.test(value) || value.split('/').some(x => x === '..' || x === '.') || value.includes('//')) throw new Error('Unsafe path: ' + value);
  return value.replace(/^\//, '');
}
/** Anchor identifier for a heading; must match headingSlug in the application. */
export function headingSlug(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{Nd} -]/gu, '').trim().replace(/ /g, '-');
}
async function walk(root) {
  const result = [];
  for (const e of (await fs.readdir(root, {withFileTypes: true})).sort((a, b) => a.name < b.name ? -1 : 1)) {
    if (e.isSymbolicLink()) fail(root, 'symlinks forbidden');
    const p = path.join(root, e.name);
    if (e.isDirectory()) result.push(...await walk(p)); else result.push(p);
  }
  return result;
}
async function readAsset(root, relative) {
  let current = root;
  for (const part of relative.split('/')) {
    current = path.join(current, part);
    const stat = await fs.lstat(current).catch(() => fail(relative, 'missing asset'));
    if (stat.isSymbolicLink()) fail(relative, 'symlinks forbidden');
  }
  const bytes = await fs.readFile(current);
  if (bytes.length > LIMITS.asset) fail(relative, 'asset exceeds 8 MiB');
  const info = imageInfo(relative, bytes);
  if (!info) fail(relative, 'file is not a supported image matching its extension');
  if (info.width < 1 || info.height < 1 || info.width * info.height > LIMITS.pixels) fail(relative, 'image dimensions out of range');
  return bytes;
}
export function frontmatter(text, file) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) fail(file, 'missing YAML front matter');
  const doc = YAML.parseDocument(match[1], {uniqueKeys: true, customTags: []});
  if (doc.errors.length) fail(file, doc.errors.map(e => e.message).join('; '));
  YAML.visit(doc, (_, node) => {if (YAML.isAlias(node) || node?.tag) fail(file, 'aliases and explicit tags forbidden');});
  return {metadata: doc.toJS({maxAliasCount: 0}), body: match[2]};
}
/** Collects link and image destinations and heading anchors, enforcing a bounded nesting depth. */
function inspect(markdown, body, file) {
  const links = [];
  const anchors = new Set();
  const counts = new Map();
  const tokens = markdown.parse(body, {});
  const visit = (list, depth) => {
    for (let i = 0; i < list.length; i++) {
      const token = list[i];
      if (depth + token.level > LIMITS.markdownDepth) fail(file, 'Markdown is nested too deeply');
      if (token.type === 'heading_open') {
        const text = (list[i + 1].children || []).filter(c => c.type === 'text' || c.type === 'code_inline').map(c => c.content).join('');
        const base = headingSlug(text);
        const count = counts.get(base) || 0;
        counts.set(base, count + 1);
        anchors.add(count ? base + '-' + count : base);
      }
      if (token.type === 'link_open') links.push({url: token.attrGet('href'), image: false});
      if (token.type === 'image') links.push({url: token.attrGet('src'), image: true});
      if (token.children) visit(token.children, depth + token.level);
    }
  };
  visit(tokens, 0);
  for (const problem of blockProblems(tokens)) fail(file, problem);
  return {links, anchors};
}
export async function generate(root, now = new Date()) {
  const ajv = new Ajv({allErrors: true, strict: false}); formats(ajv);
  const validators = {};
  for (const kind of ['collection', 'section', 'article', 'manifest']) validators[kind] = ajv.compile(JSON.parse(await fs.readFile(path.join(SCHEMAS, kind + '.schema.json'), 'utf8')));
  const validate = (kind, data, file) => {if (!validators[kind](data)) fail(file, ajv.errorsText(validators[kind].errors));};
  const checkRanges = (item, file) => {
    normaliseTimes(item, file);
    if (item.published_at && item.expires_at && Date.parse(item.expires_at) <= Date.parse(item.published_at)) fail(file, 'expiry must follow publication');
    if (item.min_app_version && item.max_app_version && item.max_app_version < item.min_app_version) fail(file, 'max_app_version is below min_app_version');
  };
  const readConfig = async (file, key) => {
    const bytes = await fs.readFile(file);
    if (bytes.length > LIMITS.manifest) fail(file, 'configuration exceeds 1 MiB');
    let data;
    try {data = JSON.parse(bytes);} catch (e) {fail(file, 'invalid JSON: ' + e.message);}
    if (data.schema_version !== 1) fail(file, 'unsupported schema_version');
    if (!Array.isArray(data[key]) || data[key].length > LIMITS.entries) fail(file, 'invalid ' + key + ' list');
    return data[key];
  };
  const unique = (items, label) => {const ids = new Set(); for (const item of items) {if (ids.has(item.id)) fail(label, 'duplicate id ' + item.id); ids.add(item.id);} return ids;};
  const collections = await readConfig(path.join(root, 'content/collections.json'), 'collections');
  collections.forEach(x => {validate('collection', x, 'collections'); checkRanges(x, 'collections/' + x.id);});
  const collectionIds = unique(collections, 'collections');
  const files = await walk(path.join(root, 'content'));
  const sections = [];
  for (const file of files.filter(p => path.basename(p) === 'sections.json')) {
    for (const section of await readConfig(file, 'sections')) {
      validate('section', section, file); checkRanges(section, file);
      if (!collectionIds.has(section.collection)) fail(file, 'unknown collection');
      sections.push(section);
    }
  }
  for (const collection of collections) {
    const group = sections.filter(s => s.collection === collection.id);
    unique(group, 'sections/' + collection.id);
    for (const section of group) {
      let current = section; const seen = new Set();
      while (current) {
        if (seen.has(current.id) || seen.size >= 5) fail(section.id, 'cycle or hierarchy deeper than five');
        seen.add(current.id);
        if (!current.parent) break;
        current = group.find(s => s.id === current.parent); if (!current) fail(section.id, 'missing parent');
      }
    }
  }
  const articles = []; const markdown = new MarkdownIt({html: false, linkify: false}).use(footnotes);
  for (const file of files.filter(p => p.endsWith('.md'))) {
    const bytes = await fs.readFile(file); if (bytes.length > LIMITS.article) fail(file, 'article exceeds 256 KiB');
    let text;
    try {text = new TextDecoder('utf-8', {fatal: true}).decode(bytes);} catch {fail(file, 'article is not valid UTF-8');}
    // Line endings are normalised so that every checkout produces the same checksums.
    const {metadata, body} = frontmatter(text.replace(/\r\n/g, '\n'), file);
    validate('article', metadata, file); checkRanges(metadata, file);
    if (!sections.some(s => s.collection === metadata.collection && s.id === metadata.section)) fail(file, 'unknown section');
    articles.push({...metadata, body, file});
  }
  if (articles.length > LIMITS.entries) fail('content', 'too many articles');
  unique(articles, 'articles');
  const byId = new Map(articles.map(a => [a.id, a]));
  const live = a => a.status === 'published' && Date.parse(a.published_at) <= now.getTime() && (!a.expires_at || Date.parse(a.expires_at) > now.getTime());
  const shipped = articles.filter(live);
  if (!shipped.length) fail('content', 'no published articles; refusing to publish an empty revision');

  // Every reference is checked, including drafts, but only published content ships its assets.
  const warnings = [];
  const assets = new Map();
  const asset = async (url, file, ships) => {
    const p = safePath(url);
    if (!p.startsWith('assets/')) fail(file, 'only local assets and article: links allowed');
    if (!/\.(png|jpe?g|webp|gif)$/i.test(p)) fail(p, 'unsupported asset type');
    const bytes = await readAsset(root, p);
    if (ships) assets.set(p, bytes);
  };
  const reference = (from, id) => {
    const target = byId.get(id);
    if (!target) fail(from.file, 'missing article ' + id);
    if (from.status === 'published' && target.status !== 'published') fail(from.file, `published article links to ${target.status} article ${id}`);
    if (live(from) && !live(target)) warnings.push(`${from.id} links to ${id}, which is not visible at this time`);
  };
  for (const article of articles) {
    const ships = live(article);
    for (const id of article.related || []) reference(article, id);
    const {links, anchors} = inspect(markdown, article.body, article.file);
    for (const {url, image} of links) {
      if (!url) fail(article.file, 'empty link');
      if (!image && url.startsWith('article:')) {reference(article, url.slice(8).split('#')[0]); continue;}
      if (!image && url.startsWith('#')) {
        const anchor = decodeURIComponent(url.slice(1));
        if (!anchors.has(anchor) && !/^fn(ref)?\d/.test(anchor)) fail(article.file, 'missing heading anchor ' + url);
        continue;
      }
      if (!image && /^https:\/\//.test(url)) continue;
      await asset(url, article.file, ships);
    }
    for (const key of ['banner', 'thumbnail']) if (article[key]) await asset(article[key], article.file, ships);
  }
  for (const item of [...collections, ...sections]) {
    if (item.icon && !ICONS.includes(item.icon)) fail(item.id, 'unknown icon ' + item.icon);
    for (const key of ['banner', 'custom_icon']) if (item[key]) await asset(item[key], item.id, true);
  }

  const payload = new Map([...assets].sort(([a], [b]) => a < b ? -1 : 1));
  for (const a of shipped) payload.set('articles/' + a.id + '.md', Buffer.from(a.body));
  const metadata = shipped.map(({body, file, ...a}) => ({
    ...a, ...(a.related ? {related: a.related.filter(id => live(byId.get(id)))} : {}), path: 'articles/' + a.id + '.md'
  }));
  const revision = digest(JSON.stringify({collections, sections, articles: metadata, files: [...payload].map(([p, b]) => [p, digest(b)])}));
  const prefix = 'revisions/' + revision + '/';
  const entries = [...payload].map(([p, b]) => ({path: prefix + p, size: b.length, sha256: digest(b)}));
  if (entries.reduce((n, e) => n + e.size, 0) > LIMITS.revision) fail('content', 'revision exceeds 64 MiB');
  let commit = 'unknown'; try {commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim();} catch {}
  const manifest = {schema_version: 1, revision, source_commit: commit, generated_at: now.toISOString(), collections, sections, articles: metadata.map(a => ({...a, path: prefix + a.path})), files: entries};
  validate('manifest', manifest, 'manifest');
  if (Buffer.byteLength(serialise(manifest)) > LIMITS.manifest) fail('manifest', 'manifest exceeds 1 MiB');
  // Share pages live at stable addresses outside the revision and are not part of the application payload.
  const pages = new Map(shipped.map(a => ['articles/' + a.id + '/index.html', Buffer.from(articlePage(markdown, a, prefix))]));
  return {manifest, payload, prefix, warnings, pages};
}
const serialise = manifest => JSON.stringify(manifest, null, 2) + '\n';
/** Writes the manifest and its revision files beneath [out]. */
export async function write(result, out, {pages = false} = {}) {
  const put = async (dest, bytes) => {await fs.mkdir(path.dirname(dest), {recursive: true}); await fs.writeFile(dest, bytes);};
  for (const [p, bytes] of result.payload) await put(path.join(out, result.prefix, p), bytes);
  if (pages) for (const [p, bytes] of result.pages) await put(path.join(out, p), bytes);
  await fs.mkdir(out, {recursive: true});
  await fs.writeFile(path.join(out, 'manifest.json'), serialise(result.manifest));
}
export async function publish(root) {
  const result = await generate(root);
  const out = path.join(root, 'dist');
  await fs.rm(out, {recursive: true, force: true});
  await write(result, out, {pages: true});
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.cwd();
  try {
    const result = process.argv.includes('--build') ? await publish(root) : await generate(root);
    for (const warning of result.warnings) console.warn('Warning: ' + warning);
    console.log('Validated revision ' + result.manifest.revision + '; ' + result.manifest.articles.length + ' published articles');
  } catch (e) {console.error(e.message); process.exitCode = 1;}
}
