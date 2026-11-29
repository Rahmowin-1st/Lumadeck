import {build} from 'esbuild';
import {buildTemplatePack} from './template-pack.mjs';
import {mkdir,readdir,cp,writeFile} from 'node:fs/promises';
import path from 'node:path';
const workDir=path.resolve(process.env.LUMADECK_WORK_DIR||'work');
await mkdir('dist',{recursive:true});
for(const file of await readdir('.'))if(/\.(html|css|js|svg)$/.test(file))await cp(file,`dist/${file}`);
// Vercel serves a filesystem index before fallback rewrites at the root.
await cp('studio.html','dist/index.html');
await cp('assets','dist/assets',{recursive:true});
await cp('artifacts','dist/artifacts',{recursive:true});
await build({entryPoints:['src/studio.mjs'],outdir:'dist/studio',bundle:true,splitting:true,format:'esm',target:['chrome110','safari16.4','firefox115'],minify:true,legalComments:'eof',metafile:true}).then(result=>writeFile('dist/build-meta.json',JSON.stringify({version:'2.1.0',outputs:Object.fromEntries(Object.entries(result.metafile.outputs).map(([k,v])=>[k,{bytes:v.bytes}]))},null,2)));
await mkdir(path.join(workDir,'edge'),{recursive:true});
await build({entryPoints:['supabase/studio-entry.ts'],outfile:path.join(workDir,'edge/index.ts'),bundle:true,format:'esm',platform:'neutral',target:'es2022',external:['npm:postgres@3.4.5','jsr:@supabase/functions-js/edge-runtime.d.ts'],legalComments:'none'});
await buildTemplatePack('dist/downloads');
console.log('Built browser app, lazy export bundles, 16 downloadable template kits and Supabase Edge function.');
