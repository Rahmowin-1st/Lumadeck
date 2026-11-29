import { TEMPLATES, LAYOUTS } from './templates.mjs';
import {normaliseMotion,normaliseDesign,normaliseSettings,normaliseAi,MOTIONS} from './studio-settings.mjs';
export class StudioError extends Error { constructor(message,status=400,code='INVALID_REQUEST'){super(message);this.status=status;this.code=code;} }
const text=(value,max=2000)=>typeof value==='string'?value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').trim().slice(0,max):'';
const choices=(value,list,fallback)=>list.includes(value)?value:fallback;
const list=(value,max=6,length=240)=>Array.isArray(value)?value.slice(0,max).map(v=>text(v,length)).filter(Boolean):[];
export const LANGUAGES={en:'English',uz:'Uzbek',ru:'Russian',es:'Spanish',fr:'French',de:'German',it:'Italian',pt:'Portuguese',tr:'Turkish'};
export function validateSpec(input={}) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new StudioError('Presentation settings must be an object.');
  const prompt=text(input.prompt,12001);
  if(prompt.length<10||prompt.length>12000)throw new StudioError('Describe your presentation in 10–12,000 characters.');
  const baseDeck=input.operation==='revise'?validateDeck(input.baseDeck):null;
  const targetIds=baseDeck&&Array.isArray(input.targetIds)?[...new Set(input.targetIds)]:[];
  if(baseDeck&&(!targetIds.length||targetIds.some(id=>!baseDeck.slides.some(s=>s.id===id))))throw new StudioError('Select valid slides to revise.');
  const slideCount=baseDeck?targetIds.length:Number(input.slideCount??12);
  if(!Number.isInteger(slideCount)||slideCount<(baseDeck?1:3)||slideCount>40)throw new StudioError('Choose between 3 and 40 slides.');
  if(input.sourceText&&String(input.sourceText).length>60000)throw new StudioError('Source material is limited to 60,000 characters.');
  if(typeof input.instructions==='string'&&input.instructions.length>4000)throw new StudioError('AI instructions are limited to 4,000 characters.');
  const spec={
    prompt, slideCount, template:choices(input.template,TEMPLATES.map(t=>t.id),'studio'),
    language:choices(input.language,Object.keys(LANGUAGES),'en'),
    audience:text(input.audience,120)||'General audience',
    purpose:choices(input.purpose,['pitch','report','lesson','keynote','strategy','workshop','portfolio'],'pitch'),
    tone:choices(input.tone,['professional','inspiring','academic','conversational','persuasive'],'professional'),
    density:choices(input.density,['concise','balanced','detailed'],'balanced'),
    quality:choices(input.quality,['maximum','balanced','fast'],'maximum'),
    duration:Math.max(3,Math.min(90,Number(input.duration)||10)),
    notes:input.notes!==false, citations:input.citations!==false,
    aspect:choices(input.aspect,['wide','standard'],'wide'),
    sourceText:text(input.sourceText,60000),
    instructions:text(input.instructions,4000),selfReview:input.selfReview!==false,preserveData:input.preserveData!==false,
    motionPolicy:choices(input.motionPolicy,['auto','subtle','dynamic','none','preserve'],'subtle'),
    brand:{name:text(input.brand?.name,60),accent:/^#[\da-f]{6}$/i.test(input.brand?.accent||'')?input.brand.accent:'',footer:text(input.brand?.footer,90)},
  };
  if(baseDeck)Object.assign(spec,{operation:'revise',baseDeck,targetIds,template:baseDeck.template,brand:baseDeck.brand,aspect:baseDeck.aspect,language:baseDeck.language});
  return spec;
}
function normalizeSlide(value,index) {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new StudioError(`Slide ${index+1} is invalid.`,422,'INVALID_DECK');
  const title=text(value.title,140);
  if(!title)throw new StudioError(`Slide ${index+1} needs a title.`,422,'INVALID_DECK');
  const slide={id:text(value.id,70)||`slide-${index+1}`,layout:choices(value.layout,LAYOUTS,index===0?'cover':'bullets'),title,
    kicker:text(value.kicker,65),body:text(value.body,800),bullets:list(value.bullets,6,240),
    columns:Array.isArray(value.columns)?value.columns.slice(0,3).map(c=>({title:text(c?.title,80),body:text(c?.body,360),bullets:list(c?.bullets,4,160)})):[],
    stats:Array.isArray(value.stats)?value.stats.slice(0,4).map(s=>({value:text(s?.value,32),label:text(s?.label,120)})):[],
    steps:Array.isArray(value.steps)?value.steps.slice(0,5).map(s=>({label:text(s?.label,70),body:text(s?.body,220)})):[],
    quote:text(value.quote,450),attribution:text(value.attribution,140),notes:text(value.notes,5000),sourceRefs:list(value.sourceRefs,6,250)};
  if(value.chart&&typeof value.chart==='object'){
    const labels=list(value.chart.labels,8,35), values=Array.isArray(value.chart.values)?value.chart.values.slice(0,8).map(Number):[];
    if(labels.length&&labels.length===values.length&&values.every(Number.isFinite)&&values.every(v=>Math.abs(v)<1e12)){
      const type=choices(value.chart.type,['bar','line','proportion'],'bar');
      if(type==='proportion'&&values.some(v=>v<0))throw new StudioError('Proportions cannot contain negative values. Use a column or line chart.',422,'INVALID_CHART');
      slide.chart={type,labels,values,caption:text(value.chart.caption,200)};
    }
  }
  if(value.table&&typeof value.table==='object'){
    const headers=Array.isArray(value.table.headers)?value.table.headers.slice(0,5).map(v=>text(v,65)):[], rows=Array.isArray(value.table.rows)?value.table.rows.slice(0,6).map(r=>headers.map((_,i)=>text(Array.isArray(r)?r[i]:'',110))):[];
    if(headers.length&&rows.length)slide.table={headers,rows};
  }
  slide.motion=normaliseMotion(value.motion);slide.design=normaliseDesign(value.design,TEMPLATES.map(t=>t.id));
  // Empty specialised layouts degrade to a useful content layout, never fake data.
  if(slide.layout==='chart'&&!slide.chart)slide.layout='bullets';
  if(slide.layout==='table'&&!slide.table)slide.layout='bullets';
  if(slide.layout==='metrics'&&!slide.stats.length)slide.layout='statement';
  if(slide.layout==='quote'&&!slide.quote)slide.quote=slide.body;
  if(['timeline','process'].includes(slide.layout)&&!slide.steps.length)slide.layout='bullets';
  return slide;
}
export function validateDeck(value,{expectedSlides}={}) {
  if(!value||typeof value!=='object'||!Array.isArray(value.slides)||value.slides.length<1||value.slides.length>40)throw new StudioError('The presentation must contain 1–40 valid slides.',422,'INVALID_DECK');
  if(expectedSlides&&value.slides.length!==expectedSlides)throw new StudioError(`Gemini returned ${value.slides.length} slides; ${expectedSlides} were requested. Please revise the request and try again.`,422,'INCOMPLETE_DECK');
  const slides=value.slides.map(normalizeSlide), ids=new Set();
  for(let i=0;i<slides.length;i++){let suffix=i;while(ids.has(slides[i].id))slides[i].id=`slide-${i+1}-${suffix++}`;ids.add(slides[i].id);}
  return {schemaVersion:1,title:text(value.title,160)||slides[0].title,subtitle:text(value.subtitle,240),summary:text(value.summary,800),language:choices(value.language,Object.keys(LANGUAGES),'en'),template:choices(value.template,TEMPLATES.map(t=>t.id),'studio'),brand:{name:text(value.brand?.name,60),accent:/^#[\da-f]{6}$/i.test(value.brand?.accent||'')?value.brand.accent:'',footer:text(value.brand?.footer,90)},aspect:choices(value.aspect,['wide','standard'],'wide'),settings:normaliseSettings(value.settings),ai:normaliseAi(value.ai),slides};
}
export function deckSchema(count) {
  const string={type:'string'},strings={type:'array',items:string};
  return {type:'object',properties:{title:string,subtitle:string,summary:string,slides:{type:'array',minItems:count,maxItems:count,items:{type:'object',properties:{layout:{type:'string',enum:LAYOUTS},motion:{type:'object',properties:{preset:{type:'string',enum:MOTIONS},duration:{type:'integer',minimum:150,maximum:1600},delay:{type:'integer',minimum:0,maximum:1000},advance:{type:'integer',minimum:0,maximum:120}},required:['preset','duration','delay','advance']},title:string,kicker:string,body:string,bullets:strings,columns:{type:'array',items:{type:'object',properties:{title:string,body:string,bullets:strings},required:['title','body','bullets']}},stats:{type:'array',items:{type:'object',properties:{value:string,label:string},required:['value','label']}},steps:{type:'array',items:{type:'object',properties:{label:string,body:string},required:['label','body']}},quote:string,attribution:string,notes:string,sourceRefs:strings,chart:{type:'object',properties:{type:{type:'string',enum:['bar','line','proportion']},labels:strings,values:{type:'array',items:{type:'number'}},caption:string},required:['type','labels','values','caption']},table:{type:'object',properties:{headers:strings,rows:{type:'array',items:strings}},required:['headers','rows']}},required:['layout','title','kicker','body','bullets','notes']}}},required:['title','subtitle','summary','slides']};
}
export function createTemplateDeck(template='studio') {
  return validateDeck({title:'A story worth sharing',subtitle:'Your next great presentation',template,slides:[
    {layout:'cover',title:'A story worth sharing.',kicker:'YOUR PRESENTATION',body:'A clear idea. A considered design. Make it yours.',notes:'This is an editable template, not AI-generated research.'},
    {layout:'agenda',title:'A clear way forward',kicker:'THE BIG PICTURE',bullets:['Start with the problem','Make the idea tangible','Show what comes next']},
    {layout:'split',title:'Bring your idea into focus',kicker:'YOUR OPPORTUNITY',columns:[{title:'Where we are',body:'Describe the challenge your audience recognises.'},{title:'Where we could go',body:'Explain the change you want to make possible.'}]},
    {layout:'process',title:'One step at a time',kicker:'THE PLAN',steps:[{label:'Discover',body:'Understand what matters.'},{label:'Create',body:'Turn the idea into something tangible.'},{label:'Deliver',body:'Make the next step clear.'}]},
    {layout:'statement',title:'Clarity makes ideas move.',body:'Replace this thought with the one thing your audience should remember.'},
    {layout:'closing',title:'Let’s make it happen.',kicker:'THE NEXT CHAPTER',body:'A clear next step starts a useful conversation.'},
  ]});
}
