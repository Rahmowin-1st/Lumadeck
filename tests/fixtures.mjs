import {createTemplateDeck,validateDeck} from '../lib/deck.mjs';
export function allLayouts(){const deck=createTemplateDeck();deck.title='O‘zbekcha — Презентация café';deck.slides=[
  ...deck.slides,
  {layout:'section',title:'A new chapter',body:'Make the transition clear.'},
  {layout:'bullets',title:'The key points',bullets:['One useful idea','Another useful idea']},
  {layout:'comparison',title:'Two paths',columns:[{title:'Today',body:'Current experience'},{title:'Tomorrow',body:'A better experience'}]},
  {layout:'metrics',title:'Verified numbers',stats:[{value:'42',label:'Supplied by this test fixture'},{value:'18',label:'Synthetic example'}]},
  {layout:'quote',title:'An attributed thought',quote:'Clarity makes ideas useful.',attribution:'Synthetic test fixture'},
  {layout:'timeline',title:'A sensible sequence',steps:[{label:'First',body:'Discover'},{label:'Next',body:'Deliver'}]},
  {layout:'chart',title:'Positive and negative values',chart:{type:'bar',labels:['A','B','C'],values:[40,-20,30],caption:'Synthetic fixture data'}},
  {layout:'chart',title:'A real zero baseline',chart:{type:'line',labels:['A','B','C'],values:[-20,30,-40],caption:'Synthetic fixture data'}},
  {layout:'chart',title:'Proportions',chart:{type:'proportion',labels:['A','B','C','D','E','F','G','H'],values:[8,7,6,5,4,3,2,1],caption:'Synthetic fixture data'}},
  {layout:'table',title:'Details at a glance',table:{headers:['Topic','Context','Next step'],rows:[['Plan','','Discover'],['Delivery','A considered approach','Review']]}},
];return validateDeck(deck);}
export function generationFixture(spec){if(spec.operation==='revise'){const copy=structuredClone(spec.baseDeck);for(const slide of copy.slides)if(spec.targetIds.includes(slide.id))slide.title=('Synthetic revision: '+slide.title).slice(0,140);return validateDeck(copy);}const deck=createTemplateDeck(spec.template);deck.title='Synthetic integration fixture';deck.slides=Array.from({length:spec.slideCount},(_,i)=>({...structuredClone(deck.slides[i%6]),id:'test-'+i,title:`Synthetic slide ${i+1}`}));return deck;}
export function memoryStore(){
  const jobs=new Map(),sessions=new Map([['owner-token',{id:'11111111-1111-4111-8111-111111111111',email:'owner@example.test'}],['other-token',{id:'22222222-2222-4222-8222-222222222222',email:'other@example.test'}]]);
  return {jobs,sessions,async health(){},async authenticate(token){return sessions.get(token)||null;},async list(userId){return [...jobs.values()].filter(j=>j.userId===userId);},
    async create(userId,spec,key,model){const existing=[...jobs.values()].find(j=>j.userId===userId&&j.key===key);if(existing)return {job:existing,created:false};const job={id:crypto.randomUUID(),key,userId,spec,model,status:'queued',progress:5,title:spec.prompt,version:0,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};jobs.set(job.id,job);return {job,created:true};},
    async claim(id,userId){const j=jobs.get(id);if(j?.userId!==userId||j.status!=='queued')return false;j.status='generating';j.progress=20;return true;},
    async complete(id,userId,deck,model){const j=jobs.get(id);if(j?.userId===userId){Object.assign(j,{deck,model,title:deck.title,status:'ready',progress:100,version:j.version+1});}},
    async fail(id,userId,error,errorCode){const j=jobs.get(id);if(j?.userId===userId)Object.assign(j,{status:'failed',error,errorCode});},
    async get(id,userId){const j=jobs.get(id);return j?.userId===userId?j:null;},
    async save(id,userId,deck,version){const j=jobs.get(id);if(j?.userId!==userId||j.version!==version||j.status!=='ready')return null;Object.assign(j,{deck,title:deck.title,version:version+1});return j;},
    async saveNew(userId,deck){const job={id:crypto.randomUUID(),userId,deck,title:deck.title,status:'ready',version:0,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};jobs.set(job.id,job);return job;},
  };
}
