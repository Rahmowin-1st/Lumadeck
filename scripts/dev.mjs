import http from 'node:http';import path from 'node:path';import {readFile,stat} from 'node:fs/promises';import {pathToFileURL} from 'node:url';
import {createStudioHandler} from '../server/handler.mjs';import {memoryStore,generationFixture} from '../tests/fixtures.mjs';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.ttf':'font/ttf','.png':'image/png','.jpg':'image/jpeg','.pdf':'application/pdf','.pptx':'application/vnd.openxmlformats-officedocument.presentationml.presentation','.zip':'application/zip'};
export async function startServer({port=4888,fixture=false}={}){
  const root=path.resolve('dist'),store=memoryStore(),tasks=new Set(),handler=createStudioHandler({store,apiKey:fixture?'SYNTHETIC_TEST_ONLY':'',allowLocal:true,waitUntil:task=>{tasks.add(task);task.finally(()=>tasks.delete(task));},generate:async spec=>{await new Promise(resolve=>setTimeout(resolve,150));return {deck:generationFixture(spec),model:'SYNTHETIC_TEST_ONLY'};}});
  let fixtureSignedIn=true;
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://127.0.0.1'),chunks=[];let size=0;
      if(req.method!=='GET'&&req.method!=='HEAD')for await(const chunk of req){size+=chunk.length;if(size>2*1024*1024){res.writeHead(413);res.end();return;}chunks.push(chunk);}
      const headers=new Headers(req.headers),origin=`http://127.0.0.1:${server.address().port}`;
      if(fixture&&(headers.get('cookie')||'').includes('lumadeck_fixture=owner-token'))headers.set('cookie','__Host-lumadeck_session=owner-token');
      if(fixture&&!fixtureSignedIn)headers.delete('cookie');
      let response;
      if(url.pathname.startsWith('/api/studio/'))response=await handler(new Request(origin+url.pathname,{method:req.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})}));
      else if(url.pathname==='/api/auth-signout'&&fixture&&req.method==='POST'){if(headers.get('origin')!==origin)response=Response.json({error:'Origin rejected.'},{status:403});else{fixtureSignedIn=false;response=Response.json({ok:true},{headers:{'Set-Cookie':'lumadeck_fixture=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'}});}}
      else if(url.pathname==='/api/auth-session')response=fixture&&fixtureSignedIn?Response.json({user:{userId:'11111111-1111-4111-8111-111111111111',email:'synthetic@example.test'}},{headers:{'Set-Cookie':'lumadeck_fixture=owner-token; Path=/; HttpOnly; SameSite=Strict'}}):Response.json({error:'Sign in to the hosted workspace to use your account.'},{status:401});
      else if(url.pathname.startsWith('/api/auth-'))response=Response.json({error:'Authentication is available on the hosted workspace.'},{status:503});
      else if(url.pathname.startsWith('/api/'))response=Response.json({error:'Not found.'},{status:404});
      else{
        const decoded=decodeURIComponent(url.pathname),file=path.resolve(root,'.'+(decoded==='/'?'/studio.html':decoded));
        if(!file.startsWith(root+path.sep)||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return;}
        try{if(!(await stat(file)).isFile())throw new Error();const data=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?'':data);return;}catch{res.writeHead(404);res.end('Not found');return;}
      }
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
    }catch{res.writeHead(500);res.end('Local preview unavailable.');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {server,store,tasks,url:`http://127.0.0.1:${server.address().port}`,async close(){await Promise.allSettled([...tasks]);await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const fixture=process.argv.includes('--fixture');const s=await startServer({port:Number(process.env.PORT)||4888,fixture});console.log(`LumaDeck local preview: ${s.url}${fixture?' (SYNTHETIC integration fixture — no Google calls)':''}`);process.on('SIGINT',async()=>{await s.close();process.exit(0);});}
