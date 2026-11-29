import { validateDeck } from './deck.mjs';

// Only successive edits to the same field form a typing group. Structural actions
// and navigation are boundaries, even when they happen in the same millisecond.
export function createEditHistory({limit=50,mergeMs=650,now=Date.now}={}) {
  let past=[],future=[],lastKey=null,lastAt=-Infinity;
  const encode=value=>JSON.stringify(value);
  function boundary(){lastKey=null;lastAt=-Infinity;}
  return {
    record(before,after,{key=null}={}){
      const previous=encode(before);if(previous===encode(after))return false;
      const at=now();
      if(!key||key!==lastKey||at-lastAt>mergeMs||future.length){past.push(previous);if(past.length>limit)past.shift();}
      future=[];lastKey=key;lastAt=at;return true;
    },
    undo(current){if(!past.length)return null;future.push(encode(current));boundary();return JSON.parse(past.pop());},
    redo(current){if(!future.length)return null;past.push(encode(current));boundary();return JSON.parse(future.pop());},
    clear(){past=[];future=[];boundary();},boundary,
    get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},
  };
}

export function initialiseLayout(slide,layout) {
  slide.layout=layout;
  if(['split','comparison'].includes(layout)&&!slide.columns.length)slide.columns=[{title:'First perspective',body:'Add your context.',bullets:[]},{title:'Second perspective',body:'Add the other side.',bullets:[]}];
  if(layout==='metrics'&&!slide.stats.length)slide.stats=[{value:'—',label:'Your verified number'}];
  if(['timeline','process'].includes(layout)&&!slide.steps.length)slide.steps=[{label:'The first step',body:'Describe what happens here.'}];
  if(layout==='chart'&&!slide.chart)slide.chart={type:'bar',labels:['Category one','Category two','Category three'],values:[0,0,0],caption:'Replace these placeholders with your verified data.'};
  if(layout==='table'&&!slide.table)slide.table={headers:['First column','Second column'],rows:[['Your content','Your content'],['Your content','Your content']]};
}

export function parseChartValues(value) {
  const parts=String(value).split(/[,\n]/).map(part=>part.trim());
  if(!parts.length||parts.length>8||parts.some(part=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(part)))throw new Error('Enter up to eight comma-separated numbers. Do not leave an empty value.');
  const numbers=parts.map(Number);
  if(numbers.some(n=>!Number.isFinite(n)||Math.abs(n)>=1e12))throw new Error('Chart values must be finite numbers smaller than one trillion.');
  return numbers;
}

// Keep a last-valid chart for rendering. Incomplete inputs live alongside the
// deck, survive device draft reloads, and block exports until corrected.
export function updateChartInput(slide,pending,field,value) {
  const input=pending?{...pending}:{type:slide.chart.type,labels:slide.chart.labels.join('\n'),values:slide.chart.values.join(', ')};
  if(!['type','labels','values'].includes(field))throw new Error('Unknown chart field.');
  input[field]=String(value);
  try{
    const labels=input.labels.split('\n').map(s=>s.trim()).filter(Boolean);
    if(!labels.length||labels.length>8||labels.some(s=>s.length>35))throw new Error('Use 1–8 labels, each at most 35 characters.');
    const values=parseChartValues(input.values);
    if(labels.length!==values.length)throw new Error('Match the number of values to the category labels.');
    if(!['bar','line','proportion'].includes(input.type))throw new Error('Choose a chart style.');
    if(input.type==='proportion'&&values.some(n=>n<0))throw new Error('Proportions cannot contain negative values. Choose columns or a line chart.');
    slide.chart={...slide.chart,type:input.type,labels,values};return {draft:null,error:''};
  }catch(error){return {draft:input,error:error.message};}
}

export function restoreChartDrafts(deck,value) {
  const drafts={};
  if(!value||typeof value!=='object'||Array.isArray(value))return drafts;
  for(const slide of deck.slides){
    if(slide.layout!=='chart'||!slide.chart)continue;
    const input=Object.hasOwn(value,slide.id)?value[slide.id]:null;
    if(!input||!['labels','values','type'].every(key=>typeof input[key]==='string')||input.labels.length>350||input.values.length>300||input.type.length>20)continue;
    const restored=updateChartInput(slide,{labels:input.labels,values:input.values,type:input.type},'type',input.type);
    if(restored.draft)Object.defineProperty(drafts,slide.id,{value:restored.draft,writable:true,enumerable:true,configurable:true});
  }
  return drafts;
}

export function chartDraftProblem(deck,drafts={}) {
  for(let index=0;index<deck.slides.length;index++){
    const slide=deck.slides[index];if(slide.layout!=='chart'||!Object.hasOwn(drafts,slide.id))continue;
    const result=updateChartInput(structuredClone(slide),drafts[slide.id],'type',drafts[slide.id].type);
    if(result.error)return `Slide ${index+1}: ${result.error}`;
  }
  return '';
}

export function restoreEditableDeck(value) {
  // A reload during an unfinished headline edit must still allow correction.
  const raw=structuredClone(value),blank=[];
  if(Array.isArray(raw?.slides))raw.slides.forEach((slide,index)=>{if(slide&&typeof slide.title==='string'&&!slide.title.trim()){blank.push(index);slide.title='Untitled slide';}});
  const deck=validateDeck(raw);for(const index of blank)deck.slides[index].title='';return deck;
}

function textFields(deck,includeNotes) {
  const fields=[];
  const add=(path,label,max,slideIndex=null)=>{let text=deck;for(const key of path)text=text?.[key];if(typeof text==='string')fields.push({path,label,max,slideIndex,text});};
  add(['title'],'Presentation title',160);add(['brand','name'],'Brand name',60);add(['brand','footer'],'Slide footer',90);
  deck.slides.forEach((s,i)=>{
    const base=['slides',i],field=(path,label,max)=>add([...base,...path],label,max,i);
    field(['title'],'Headline',140);field(['kicker'],'Introduction',65);
    if(['cover','section','closing','statement','metrics'].includes(s.layout))field(['body'],'Supporting thought',800);
    if(['bullets','agenda'].includes(s.layout))s.bullets.forEach((_,j)=>field(['bullets',j],`Point ${j+1}`,240));
    if(['split','comparison'].includes(s.layout))s.columns.forEach((c,j)=>{field(['columns',j,'title'],`Column ${j+1} title`,80);field(['columns',j,'body'],`Column ${j+1} text`,360);c.bullets.forEach((_,k)=>field(['columns',j,'bullets',k],`Column ${j+1} point ${k+1}`,160));});
    if(s.layout==='metrics')s.stats.forEach((_,j)=>{field(['stats',j,'value'],`Metric ${j+1}`,32);field(['stats',j,'label'],`Metric ${j+1} label`,120);});
    if(['timeline','process'].includes(s.layout))s.steps.forEach((_,j)=>{field(['steps',j,'label'],`Step ${j+1} title`,70);field(['steps',j,'body'],`Step ${j+1} detail`,220);});
    if(s.layout==='quote'){field(['quote'],'Quotation',450);field(['attribution'],'Attribution',140);}
    if(s.layout==='chart'&&s.chart){s.chart.labels.forEach((_,j)=>field(['chart','labels',j],`Chart label ${j+1}`,35));field(['chart','caption'],'Chart context',200);}
    if(s.layout==='table'&&s.table){s.table.headers.forEach((_,j)=>field(['table','headers',j],`Table heading ${j+1}`,65));s.table.rows.forEach((row,j)=>row.forEach((_,k)=>field(['table','rows',j,k],`Table row ${j+1}, column ${k+1}`,110)));}
    if(includeNotes)field(['notes'],'Speaker notes',5000);
  });
  return fields;
}
function searchPattern(query,{matchCase=false,wholeWords=false}={}) {
  if(typeof query!=='string'||!query.length)return null;
  if(query.length>120)throw new Error('Search for up to 120 characters.');
  let literal=query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  if(wholeWords)literal=`(?<![\\p{L}\\p{N}_])(?:${literal})(?![\\p{L}\\p{N}_])`;
  return new RegExp(literal,matchCase?'gu':'giu');
}
export function findDeckText(deck,query,options={}) {
  const regex=searchPattern(query,options);if(!regex)return {count:0,fields:[]};
  const fields=textFields(deck,options.includeNotes).flatMap(field=>{const matches=[...field.text.matchAll(regex)];return matches.length?[{...field,count:matches.length,firstIndex:matches[0].index}]:[];});
  return {count:fields.reduce((sum,field)=>sum+field.count,0),fields};
}
export function replaceDeckText(deck,query,replacement,options={}) {
  if(typeof replacement!=='string'||replacement.length>5000)throw new Error('Use a replacement of up to 5,000 characters.');
  const regex=searchPattern(query,options),found=findDeckText(deck,query,options),copy=structuredClone(deck);
  for(const field of found.fields){
    const next=field.text.replace(regex,()=>replacement),where=field.slideIndex===null?'Presentation':`Slide ${field.slideIndex+1}`;
    if(next.length>field.max)throw new Error(`${where}: ${field.label} would exceed ${field.max} characters. Shorten the replacement.`);
    if(field.path.at(-1)==='title'&&!next.trim())throw new Error(`${where}: keep a title after replacement.`);
    let target=copy;for(const key of field.path.slice(0,-1))target=target[key];target[field.path.at(-1)]=next;
  }
  return {deck:copy,count:found.count};
}

export function createRehearsalClock({now=()=>performance.now()}={}) {
  let elapsed=0,startedAt=null;
  return {
    start(){if(startedAt===null)startedAt=now();},
    pause(){if(startedAt!==null){elapsed+=Math.max(0,now()-startedAt);startedAt=null;}},
    reset(){elapsed=0;if(startedAt!==null)startedAt=now();},
    get running(){return startedAt!==null;},
    get seconds(){return Math.floor((elapsed+(startedAt===null?0:Math.max(0,now()-startedAt)))/1000);},
  };
}
export function formatElapsed(seconds){const total=Math.max(0,Math.floor(Number(seconds)||0));return `${Math.floor(total/60).toString().padStart(2,'0')}:${(total%60).toString().padStart(2,'0')}`;}
