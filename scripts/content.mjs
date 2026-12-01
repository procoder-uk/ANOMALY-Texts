import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import YAML from 'yaml';
import Ajv from 'ajv';
import formats from 'ajv-formats';
import MarkdownIt from 'markdown-it';

const digest = b => crypto.createHash('sha256').update(b).digest('hex');
const fail = (file, message) => {throw new Error(file + ': ' + message);};
export function safePath(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_./-]+$/.test(value) || value.split('/').some(x => x === '..' || x === '.') || value.includes('//')) throw new Error('Unsafe path: ' + value);
  return value.replace(/^\//, '');
}
async function walk(root) {
  const result = [];
  for (const e of await fs.readdir(root, {withFileTypes:true})) {
    if(e.isSymbolicLink()) fail(root, 'symlinks forbidden');
    const p = path.join(root,e.name);
    if(e.isDirectory()) result.push(...await walk(p)); else result.push(p);
  }
  return result;
}
export function frontmatter(text, file) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if(!match) fail(file,'missing YAML front matter');
  const doc=YAML.parseDocument(match[1],{uniqueKeys:true,customTags:[]});
  if(doc.errors.length) fail(file,doc.errors.map(e=>e.message).join('; '));
  YAML.visit(doc, (_,node)=>{if(YAML.isAlias(node) || node?.tag) fail(file,'aliases and explicit tags forbidden');});
  return {metadata:doc.toJS({maxAliasCount:0}),body:match[2]};
}
export async function generate(root, now=new Date()) {
  const ajv=new Ajv({allErrors:true,strict:false}); formats(ajv);
  const validators={};
  for(const kind of ['collection','section','article']) validators[kind]=ajv.compile(JSON.parse(await fs.readFile(path.join(root,'schemas',kind+'.schema.json'),'utf8')));
  const validate=(kind,data,file)=>{if(!validators[kind](data)) fail(file,ajv.errorsText(validators[kind].errors));};
  const readConfig=async file=>{
    const bytes=await fs.readFile(file);
    if(bytes.length>1048576) fail(file,'configuration exceeds 1 MiB');
    const data=JSON.parse(bytes);
    if(data.schema_version!==1) fail(file,'unsupported schema_version');
    return data;
  };
  const collections=(await readConfig(path.join(root,'content/collections.json'))).collections;
  if(!Array.isArray(collections)||collections.length>100) fail('collections','invalid list');
  const unique=(items,label)=>{const ids=new Set();for(const item of items){if(ids.has(item.id)) fail(label,'duplicate id '+item.id);ids.add(item.id);}return ids;};
  collections.forEach(x=>validate('collection',x,'collections'));
  const collectionIds=unique(collections,'collections');
  const files=await walk(path.join(root,'content'));
  const sections=[];
  for(const file of files.filter(p=>path.basename(p)==='sections.json')) {
    const config=await readConfig(file);
    for(const section of config.sections) {validate('section',section,file);if(!collectionIds.has(section.collection)) fail(file,'unknown collection');sections.push(section);}
  }
  for(const collection of collections) {
    const group=sections.filter(s=>s.collection===collection.id);
    unique(group,'sections/'+collection.id);
    for(const section of group){
      let current=section;const seen=new Set();
      while(current){if(seen.has(current.id)||seen.size>=5) fail(section.id,'cycle or hierarchy deeper than five');
        seen.add(current.id);
        if(!current.parent) break;
        current=group.find(s=>s.id===current.parent);if(!current) fail(section.id,'missing parent');
      }
    }
  }
  const articles=[]; const payload=new Map(); const md=new MarkdownIt({html:false});
  for(const file of files.filter(p=>p.endsWith('.md'))) {
    const bytes=await fs.readFile(file);if(bytes.length>262144) fail(file,'article exceeds 256 KiB');
    const {metadata,body}=frontmatter(bytes.toString('utf8'),file);
    validate('article',metadata,file);
    if(!sections.some(s=>s.collection===metadata.collection&&s.id===metadata.section)) fail(file,'unknown section');
    if(metadata.expires_at&&Date.parse(metadata.expires_at)<=Date.parse(metadata.published_at)) fail(file,'expiry must follow publication');
    articles.push({...metadata,body,file});
  }
  const ids=unique(articles,'articles');
  const checkLink=(url,file,image=false)=>{
    if(url.startsWith('article:')) {if(!ids.has(url.slice(8).split('#')[0])) fail(file,'missing article '+url);return;}
    if(url.startsWith('#')) return;
    if(!image&&/^https:\/\//.test(url)) return;
    const p=safePath(url);
    if(!p.startsWith('assets/')) fail(file,'only local assets and article: links allowed');
    return p;
  };
  const referenced=new Set();
  for(const article of articles) {
    for(const id of article.related||[]) if(!ids.has(id)) fail(article.file,'missing related article '+id);
    const visit=tokens=>{for(const token of tokens){
      for(const key of ['src','href']){const url=token.attrGet(key);if(url){const p=checkLink(url,article.file,token.type==='image');if(p) referenced.add(p);}}
      if(token.children) visit(token.children);
    }};
    visit(md.parse(article.body,{}));
    for(const key of ['banner','thumbnail']) if(article[key]) referenced.add(checkLink(article[key],article.file,true));
  }
  for(const item of [...collections,...sections]) for(const key of ['banner','custom_icon']) if(item[key]) referenced.add(checkLink(item[key],item.id,true));
  for(const p of referenced){
    if(!/\.(png|jpe?g|webp|gif)$/i.test(p)) fail(p,'unsupported asset type');
    const bytes=await fs.readFile(path.join(root,p));
    if(bytes.length>8388608) fail(p,'asset exceeds 8 MiB');
    payload.set(p,bytes);
  }
  const active=articles.filter(a=>a.status==='published'&&Date.parse(a.published_at)<=now.getTime()&&(!a.expires_at||Date.parse(a.expires_at)>now.getTime()));
  for(const a of active) payload.set('articles/'+a.id+'.md',Buffer.from(a.body));
  const metadata=active.map(({body,file,...a})=>({...a,path:'articles/'+a.id+'.md'}));
  const revision=digest(JSON.stringify({collections,sections,articles:metadata,files:[...payload].map(([p,b])=>[p,digest(b)])}));
  const prefix='revisions/'+revision+'/';
  const entries=[...payload].map(([p,b])=>({path:prefix+p,size:b.length,sha256:digest(b)}));
  if(entries.reduce((n,e)=>n+e.size,0)>67108864) fail('content','revision exceeds 64 MiB');
  let commit='unknown';try{commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();}catch{}
  return {manifest:{schema_version:1,revision,source_commit:commit,generated_at:now.toISOString(),collections,sections,articles:metadata.map(a=>({...a,path:prefix+a.path})),files:entries},payload,prefix};
}
export async function publish(root) {
  const result=await generate(root);
  const out=path.join(root,'dist');
  await fs.mkdir(out,{recursive:true});
  for(const [p,bytes] of result.payload){const dest=path.join(out,result.prefix,p);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);}
  await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify(result.manifest,null,2));
  return result.manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=process.cwd();
  try{const result=process.argv.includes('--build')?await publish(root):(await generate(root)).manifest;console.log('Validated revision '+result.revision+'; '+result.articles.length+' published articles');}
  catch(e){console.error(e.message);process.exitCode=1;}
}
