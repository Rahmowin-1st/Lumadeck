const origin='https://lumadeck-mobile.vercel.app';
const routes=['/','/studio/studio.js','/assets/fonts/NotoSans-Regular.ttf','/downloads/LumaDeck-16-Design-Templates.zip','/api/studio/health','/api/auth-session'];
const failures=[];
for(const route of routes){
  try{const r=await fetch(origin+route,{method:route==='/'||route.startsWith('/api/')?'GET':'HEAD',signal:AbortSignal.timeout(25000),redirect:'error',headers:{'Cache-Control':'no-cache'}});const expected=route==='/api/auth-session'?401:200;if(r.status!==expected)throw new Error('HTTP '+r.status);
    if(route==='/api/studio/health'){const data=await r.json();if(!data.ok||data.storage!=='ready')throw new Error('Storage health failed');console.log(`Studio ${data.version}: storage ready; generation ${data.generation}`);}else if(route==='/'){if(!(await r.text()).includes('/studio/studio.js'))throw new Error('Studio root entry missing');}else await r.arrayBuffer();console.log('PASS '+route);
  }catch(error){failures.push(route+': '+error.message);}
}
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
