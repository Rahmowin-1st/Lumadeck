import { StudioError, validateSpec, validateDeck } from '../lib/deck.mjs';
import { generateDeck, MODELS } from '../lib/gemini.mjs';
export const STUDIO_VERSION='2.0.0';
const UUID=/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const MAX_BODY=2*1024*1024;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
async function bodyJson(req) {
  if(!(req.headers.get('content-type')||'').startsWith('application/json'))throw new StudioError('Send application/json.',415);
  if(Number(req.headers.get('content-length')||0)>MAX_BODY)throw new StudioError('Request is too large.',413);
  const reader=req.body?.getReader();if(!reader)throw new StudioError('A request body is required.');
  let length=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>MAX_BODY){await reader.cancel();throw new StudioError('Request is too large.',413);}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let result;try{result=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new StudioError('Invalid JSON.');}
  if(!result||typeof result!=='object'||Array.isArray(result))throw new StudioError('Send a JSON object.');return result;
}
function cookieToken(req) {
  const cookie=(req.headers.get('cookie')||'').split(';').map(p=>p.trim()).find(p=>p.startsWith('__Host-lumadeck_session='));
  if(!cookie)return '';try{return decodeURIComponent(cookie.slice(cookie.indexOf('=')+1)).slice(0,1000);}catch{return '';}
}
function route(req){const path=new URL(req.url).pathname;for(const prefix of ['/functions/v1/lumadeck-studio-api','/lumadeck-studio-api','/api/studio'])if(path.startsWith(prefix))return path.slice(prefix.length)||'/';return path;}
export function createStudioHandler({store,apiKey='',modelOverride,generate=generateDeck,waitUntil=()=>{},allowLocal=false}={}) {
  const origins=new Set(['https://lumadeck-mobile.vercel.app','https://lumadeck-mobile-shahboz.vercel.app','https://lumadeck-mobile-git-main-shahboz.vercel.app']);
  function validOrigin(origin){if(origins.has(origin))return true;if(allowLocal){try{const u=new URL(origin);return u.protocol==='http:'&&u.hostname==='127.0.0.1';}catch{}}return false;}
  async function runJob(job) {
    try{
      const claimed=await store.claim(job.id,job.userId);if(!claimed)return;
      const result=await generate(job.spec,{apiKey,modelOverride});
      await store.complete(job.id,job.userId,result.deck,result.model);
    }catch(error){await store.fail(job.id,job.userId,error instanceof StudioError?error.message:'Generation could not finish. Please try again manually.',error instanceof StudioError?error.code:'GENERATION_FAILED').catch(()=>{});}
  }
  return async req=>{
    try{
      const origin=req.headers.get('origin');
      if(origin&&!validOrigin(origin))throw new StudioError('Origin not allowed.',403,'FORBIDDEN');
      if(['POST','PATCH','DELETE'].includes(req.method)&&!validOrigin(origin))throw new StudioError('A same-origin request is required.',403,'FORBIDDEN');
      if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
      const path=route(req);
      if(path==='/status'&&req.method==='GET')return json({ok:true,version:STUDIO_VERSION,configured:!!apiKey,models:MODELS,limits:{maxSlides:40,maxSourceCharacters:60000,maxActiveJobs:2,dailyGenerations:12},templates:16});
      if(path==='/health'&&req.method==='GET'){await store.health();return json({ok:true,version:STUDIO_VERSION,storage:'ready',generation:apiKey?'configured':'key_required'});}
      const token=cookieToken(req);const user=token?await store.authenticate(token):null;
      if(!user?.id)throw new StudioError('Please sign in to your Lumadeck account.',401,'UNAUTHORIZED');
      if(path==='/decks'&&req.method==='GET')return json({decks:await store.list(user.id)});
      if(path==='/decks'&&req.method==='POST'){
        const body=await bodyJson(req),deck=validateDeck(body.deck);return json({job:await store.saveNew(user.id,deck)},201);
      }
      if(path==='/jobs'&&req.method==='POST'){
        const body=await bodyJson(req),spec=validateSpec(body.spec||body);
        if(!UUID.test(body.idempotencyKey||''))throw new StudioError('A valid idempotency key is required.');
        // Do not create a fake waiting job when no real provider has been configured.
        if(!apiKey)throw new StudioError('Gemini is not connected yet. Template editing and exports are available now.',503,'GEMINI_NOT_CONFIGURED');
        const {job,created}=await store.create(user.id,spec,body.idempotencyKey,modelOverride||MODELS[spec.quality]);
        if(created)waitUntil(runJob(job));
        return json({job,reused:!created},created?202:200);
      }
      const match=/^\/decks\/([\da-f-]+)$/.exec(path);
      if(match){
        const id=match[1];if(!UUID.test(id))throw new StudioError('Invalid presentation ID.');
        if(req.method==='GET'){const job=await store.get(id,user.id);if(!job)throw new StudioError('Presentation not found.',404,'NOT_FOUND');return json({job});}
        if(req.method==='PATCH'){
          const body=await bodyJson(req);if(!Number.isInteger(body.version)||body.version<0)throw new StudioError('A saved version is required.');
          const job=await store.save(id,user.id,validateDeck(body.deck),body.version);
          if(!job){if(!await store.get(id,user.id))throw new StudioError('Presentation not found.',404,'NOT_FOUND');throw new StudioError('This presentation changed in another tab. Your local draft is preserved. Reopen the saved version before replacing it.',409,'VERSION_CONFLICT');}
          return json({job});
        }
      }
      throw new StudioError('Not found.',404,'NOT_FOUND');
    }catch(error){const known=error instanceof StudioError;return json({error:known?error.message:'The studio backend is temporarily unavailable.',code:known?error.code:'BACKEND_UNAVAILABLE'},known?error.status:503);}
  };
}
