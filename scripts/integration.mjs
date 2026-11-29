import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import {startServer} from './dev.mjs';import {createTemplateDeck} from '../lib/deck.mjs';
const s=await startServer({port:0,fixture:true});const checks=[];
const api=(route,{method='GET',token='owner-token',body}={})=>fetch(s.url+route,{method,headers:{origin:s.url,cookie:'__Host-lumadeck_session='+token,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
try{
  const home=await fetch(s.url);assert.equal(home.status,200);assert.match(await home.text(),/studio\/studio.js/);checks.push('built HTML and module entry');
  for(const asset of ['/studio/studio.js','/studio.css','/assets/fonts/NotoSans-Regular.ttf','/v4.html','/app.js'])assert.equal((await fetch(s.url+asset)).status,200);checks.push('browser bundle, fonts and classic assets');
  const pack=await fetch(s.url+'/downloads/LumaDeck-16-Design-Templates.zip');assert.equal(pack.status,200);assert.match(pack.headers.get('content-type'),/application\/zip/);assert.ok((await pack.arrayBuffer()).byteLength>500000);checks.push('real downloadable template pack over HTTP');
  assert.equal((await api('/api/studio/decks',{token:'unknown'})).status,401);checks.push('HTTP authentication');
  const created=await api('/api/studio/decks',{method:'POST',body:{deck:createTemplateDeck()}});assert.equal(created.status,201);const job=(await created.json()).job;
  assert.equal((await api('/api/studio/decks/'+job.id,{token:'other-token'})).status,404);checks.push('two-user ownership isolation');
  const deck=createTemplateDeck();deck.title='HTTP saved revision';assert.equal((await api('/api/studio/decks/'+job.id,{method:'PATCH',body:{deck,version:0}})).status,200);
  assert.equal((await api('/api/studio/decks/'+job.id,{method:'PATCH',body:{deck,version:0}})).status,409);checks.push('real HTTP cloud save and optimistic conflict');
  const body={spec:{prompt:'Explain renewable energy clearly with verified sources.',slideCount:12},idempotencyKey:crypto.randomUUID()};
  const first=await api('/api/studio/jobs',{method:'POST',body});assert.equal(first.status,202);const generated=(await first.json()).job;
  assert.equal((await api('/api/studio/jobs',{method:'POST',body})).status,200);await Promise.all([...s.tasks]);const done=(await (await api('/api/studio/decks/'+generated.id)).json()).job;assert.equal(done.status,'ready');assert.equal(done.deck.slides.length,12);checks.push('background generation fixture and idempotent submit');
  assert.equal((await fetch(s.url+'/api/studio/decks',{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);checks.push('cross-origin write rejection');
  assert.equal((await api('/api/auth-signout',{method:'POST',body:{}})).status,200);assert.equal((await api('/api/auth-session')).status,401);assert.equal((await api('/api/studio/decks')).status,401);checks.push('synthetic sign-out revokes fixture session and library access');
  const report={ok:true,checkedAt:new Date().toISOString(),provider:'SYNTHETIC_TEST_ONLY',persistence:'isolated ephemeral test store',checks,realGeminiInference:false};const dir=path.resolve(process.env.LUMADECK_WORK_DIR||'work','verification');await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'http-integration.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await s.close();}
