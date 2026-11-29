import {validateDeck} from './deck.mjs';
import {getTemplate} from './templates.mjs';
const templateSlides=[
 {layout:'cover',title:'Your presentation starts here.',kicker:'YOUR NEXT GREAT IDEA',body:'A considered design. A clear story. Make it yours.'},
 {layout:'agenda',title:'A clear way forward',bullets:['Set the scene','Make your point','Choose the next step']},
 {layout:'section',title:'A new chapter.',body:'Introduce the next part of your story.'},
 {layout:'statement',title:'One idea worth remembering.',body:'Replace this with the thought your audience should take away.'},
 {layout:'bullets',title:'Make the important things clear',bullets:['A useful point in your own words','The evidence that makes it matter','What your audience can do next']},
 {layout:'split',title:'Two sides of a useful story',columns:[{title:'The context',body:'Describe the situation your audience knows.'},{title:'The opportunity',body:'Explain what could change and why it matters.'}]},
 {layout:'comparison',title:'Choose a clear direction',columns:[{title:'Where we are',body:'Describe the current experience.'},{title:'Where we could go',body:'Describe the change you want to make.'}]},
 {layout:'metrics',title:'Numbers with a source',body:'Add verified numbers and explain their context.',stats:[{value:'—',label:'Replace with your verified metric'},{value:'—',label:'Replace with your verified metric'},{value:'—',label:'Replace with your verified metric'}]},
 {layout:'quote',title:'A voice that adds perspective',quote:'Add your real quotation here.',attribution:'Add the real source or speaker'},
 {layout:'timeline',title:'A sensible sequence',steps:[{label:'First',body:'Introduce the starting point.'},{label:'Next',body:'Describe the milestone.'},{label:'Then',body:'Explain the next chapter.'}]},
 {layout:'process',title:'From idea to action',steps:[{label:'Discover',body:'Understand what matters.'},{label:'Create',body:'Make something useful.'},{label:'Deliver',body:'Choose a clear next step.'}]},
 {layout:'chart',title:'Let your verified data speak',chart:{type:'bar',labels:['Category A','Category B','Category C'],values:[0,0,0],caption:'Placeholder data. Replace with your verified figures and source.'}},
 {layout:'table',title:'The details, together',table:{headers:['Topic','Your context','Next step'],rows:[['First topic','Add your supporting information','Add an action'],['Second topic','Add your supporting information','Add an action'],['Third topic','Add your supporting information','Add an action']]}},
 {layout:'closing',title:'Let’s make it happen.',kicker:'THE NEXT CHAPTER',body:'Add your clear next step, invitation or contact details.'},
].map((s,i)=>({...s,id:'template-'+(i+1),notes:'Editable design template. All content is placeholder text, not AI-generated research. Replace it with your own words and verified evidence.'}));

export function createTemplateKit(template='studio'){return validateDeck({title:getTemplate(template).name+' — template kit',template,brand:{name:'Your brand'},slides:structuredClone(templateSlides)});}
