import {slideScene} from './scene.mjs';
const luminance=hex=>{const c=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
export function assessDeck(deck){
  const issues=[],titles=new Set();
  deck.slides.forEach((slide,index)=>{
    const add=(code,message,severity='review')=>issues.push({slideIndex:index,code,message,severity});
    if(!slide.title.trim())add('title','Add a headline.','error');
    const key=slide.title.trim().toLocaleLowerCase();if(key&&titles.has(key))add('repetition','This headline repeats another slide.');titles.add(key);
    const scene=slideScene(deck,index);for(const warning of scene.warnings)add('overflow',warning,'error');
    if(slide.design?.background){const bg=luminance(scene.background),ink=luminance(scene.template.ink),ratio=(Math.max(bg,ink)+.05)/(Math.min(bg,ink)+.05);if(ratio<4.5)add('contrast','The custom background may make text difficult to read. Reset it or choose a higher-contrast colour.','error');}
    if(slide.layout==='chart'&&slide.chart&&!slide.sourceRefs.length&&(!slide.chart.caption||/placeholder|replace/i.test(slide.chart.caption)))add('evidence','Give this chart a verified data source before presenting.');
    if(slide.bullets.some(v=>v.length>180))add('density','Shorten long bullet points or move detail into speaker notes.');
  });
  return {issues,errors:issues.filter(i=>i.severity==='error').length,review:issues.filter(i=>i.severity!=='error').length};
}
export function repairInstruction(deck){
  const {issues}=assessDeck(deck);
  return ['Review and improve this presentation. Preserve its language, verified numbers, source references, intended meaning and slide count. Keep one clear idea per slide. Improve readability and transitions; use notes for extra detail.',...issues.slice(0,20).map(i=>`Slide ${i.slideIndex+1}: ${i.message}`),'Use restrained motion only where it helps communicate. Do not invent evidence or change application settings.'].join('\n').slice(0,4000);
}
