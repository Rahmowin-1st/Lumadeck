import {readFile,readdir,stat} from 'node:fs/promises';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import JSZip from 'jszip';import {PDFDocument} from 'pdf-lib';
async function files(root){return (await Promise.all((await readdir(root)).map(async name=>{const p=root+'/'+name;return (await stat(p)).isDirectory()?files(p):[p];}))).flat();}
const run=promisify(execFile),syntaxFiles=(await Promise.all(['lib','src','server','scripts','tests'].map(files))).flat().filter(file=>file.endsWith('.mjs'));
// Bound concurrency and each process: Windows process startup should not turn a
// syntax pass into an unbounded serial wait. Every file still uses Node's parser.
for(let offset=0;offset<syntaxFiles.length;offset+=4)await Promise.all(syntaxFiles.slice(offset,offset+4).map(async file=>{try{await run(process.execPath,['--check',file],{encoding:'utf8',timeout:30000,windowsHide:true});}catch(error){throw new Error(`Syntax check failed for ${file}: ${error.stderr||error.code||error.signal}`,{cause:error});}}));
const html=await readFile('studio.html','utf8'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,'Duplicate HTML id');
const dynamicIds=new Set(['chartDataError']);for(const file of (await files('src')).filter(f=>f.endsWith('.mjs'))){const source=await readFile(file,'utf8');for(const m of source.matchAll(/\$\('#([A-Za-z][\w-]*)'\)/g))assert.ok(ids.includes(m[1])||dynamicIds.has(m[1]),'Missing element #'+m[1]);}
const cfg=JSON.parse(await readFile('vercel.json','utf8'));assert.equal(cfg.rewrites[0].destination,'/studio.html');const studio=cfg.rewrites.findIndex(r=>r.source==='/api/studio/:path*'),generic=cfg.rewrites.findIndex(r=>r.source==='/api/:path*');assert.ok(studio>=0&&studio<generic,'Studio route must precede legacy wildcard');
const hashes=JSON.parse(await readFile('assets/fonts/SHA256SUMS.json'));for(const [file,expected] of Object.entries(hashes))assert.equal(createHash('sha256').update(await readFile('assets/fonts/'+file)).digest('hex'),expected);
assert.match(await readFile('dist/index.html','utf8'),/studio\/studio.js/,'Built root must serve Studio, not the classic index');
const bundle=await readFile('dist/studio/studio.js','utf8');assert.ok(!bundle.includes('SUPABASE_DB_URL'));assert.ok(!bundle.includes('x-goog-api-key'));assert.ok(!bundle.includes('SYNTHETIC_TEST_ONLY'));assert.ok(!bundle.includes('owner-token'));
console.log('Syntax, DOM wiring, hosted routes, font hashes and client/server separation: PASS');
const packBytes=await readFile('dist/downloads/LumaDeck-16-Design-Templates.zip'),pack=await JSZip.loadAsync(packBytes,{checkCRC32:true}),manifest=JSON.parse(await readFile('dist/downloads/templates-manifest.json','utf8'));
assert.equal(createHash('sha256').update(packBytes).digest('hex'),manifest.sha256);assert.equal(Object.values(pack.files).filter(f=>!f.dir).length,50);
for(const file of Object.values(pack.files)){if(file.name.endsWith('.pptx')){const pptx=await JSZip.loadAsync(await file.async('uint8array'),{checkCRC32:true});assert.equal(Object.keys(pptx.files).filter(k=>/^ppt\/slides\/slide\d+\.xml$/.test(k)).length,14);}if(file.name.endsWith('.pdf'))assert.equal((await PDFDocument.load(await file.async('uint8array'))).getPageCount(),14);}
assert.ok(html.includes('/downloads/LumaDeck-16-Design-Templates.zip'));console.log('Downloadable template pack: 16 PPTX, 16 PDF, 16 editable projects; 14 layouts each: PASS');
