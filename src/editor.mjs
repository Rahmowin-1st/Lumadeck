import { $, $$, escapeHtml as e, toast, hydrateIcons } from './ui.mjs';
import { TEMPLATES, LAYOUTS, getTemplate } from '../lib/templates.mjs';
import { validateDeck, createTemplateDeck } from '../lib/deck.mjs';
import { slideScene, sceneSvg } from '../lib/scene.mjs';
const names={cover:'Opening / cover',section:'Section divider',statement:'Big idea',bullets:'Key points',split:'Two perspectives',comparison:'Comparison',metrics:'Numbers that matter',quote:'Quotation',timeline:'Timeline',process:'A clear process',chart:'Data & charts',table:'A simple table',agenda:'Agenda',closing:'Closing / next step'};
const clone=value=>structuredClone(value);
const input=(label,path,value,{area=false,rows=3,max=800,help=''}={})=>`<label>${label}${area?`<textarea data-field="${path}" rows="${rows}" maxlength="${max}">${e(value)}</textarea>`:`<input data-field="${path}" value="${e(value)}" maxlength="${max}">`}</label>${help?`<p class="field-help">${help}</p>`:''}`;
export function createEditor({onChange,onBack,onSave,onConflictReload}={}) {
  let current=null,selected=0,undo=[],redo=[],lastCheckpoint=0,exporting=false,designOpen=false,invalidChartValues=false;
  const slide=()=>current?.deck.slides[selected];
  const snapshot=()=>{const now=Date.now();if(now-lastCheckpoint>650){undo.push(JSON.stringify(current.deck));if(undo.length>35)undo.shift();redo=[];lastCheckpoint=now;}};
  function changed(){current.updatedAt=new Date().toISOString();current.dirty=true;$('#saveState').textContent='Saving on this device…';$('#saveState').classList.remove('warning');onChange?.(current);}
  function mutate(fn,{full=false}={}){if(!current)return;snapshot();fn(current.deck,slide());if(full)renderAll();else renderPreview();changed();}
  function renderPreview(){
    if(!current)return;
    const scene=slideScene(current.deck,selected);$('#slidePreview').innerHTML=sceneSvg(scene);
    $('#layoutWarning').textContent=scene.warnings.join(' ');$('#layoutWarning').classList.toggle('hidden',!scene.warnings.length);
    const total=current.deck.slides.length;$('#canvasPage').textContent=`${selected+1} / ${total}`;$('#canvasSlideLabel').textContent=`SLIDE ${String(selected+1).padStart(2,'0')} / ${String(total).padStart(2,'0')}`;
    $('#editorSlideCount').textContent=total;$('#previousSlide').disabled=selected===0;$('#nextSlide').disabled=selected===total-1;$('#moveSlideUp').disabled=selected===0;$('#moveSlideDown').disabled=selected===total-1;$('#removeSlide').disabled=total===1;$('#addSlide').disabled=total===40;
    const thumbnails=$('#slideThumbnails');thumbnails.innerHTML=current.deck.slides.map((s,i)=>`<button class="slide-thumbnail ${i===selected?'active':''}" data-slide="${i}" aria-label="Slide ${i+1}: ${e(s.title)}" ${i===selected?'aria-current="true"':''}><div>${sceneSvg(slideScene(current.deck,i))}</div><span>${String(i+1).padStart(2,'0')} · ${e(s.title)}</span></button>`).join('');
    if($('#presentDialog').open)renderPresentation();
  }
  function renderFields(){
    const s=slide();if(!s)return;
    invalidChartValues=false;
    $('#deckTitle').value=current.deck.title;$('#slideLayout').value=s.layout;$('#slideKicker').value=s.kicker;$('#slideTitle').value=s.title;$('#speakerNotes').value=s.notes;$('#slideSources').value=s.sourceRefs.join('\n');
    let html='';
    if(['cover','section','closing','statement'].includes(s.layout))html=input('Supporting thought','body',s.body,{area:true,rows:5});
    if(['bullets','agenda'].includes(s.layout))html=input('Your key points','bullets',s.bullets.join('\n'),{area:true,rows:9,max:1500,help:'One idea per line. Up to six clear points.'});
    if(['split','comparison'].includes(s.layout)){
      if(!s.columns.length)s.columns=[{title:'First perspective',body:'Add your context.',bullets:[]},{title:'Second perspective',body:'Add the other side.',bullets:[]}];
      html=s.columns.map((c,i)=>`<fieldset><legend>Column ${i+1}</legend>${input('Title',`columns.${i}.title`,c.title,{max:80})}${input('Supporting text',`columns.${i}.body`,c.body,{area:true,rows:4,max:360})}</fieldset>`).join('');
      html+=`<button class="field-action" data-add="columns" ${s.columns.length>=3?'disabled':''}>＋ Add a column</button>`;
    }
    if(s.layout==='metrics'){
      if(!s.stats.length)s.stats=[{value:'—',label:'Your verified number'}];
      html=s.stats.map((v,i)=>`<fieldset><legend>Metric ${i+1}</legend>${input('Value',`stats.${i}.value`,v.value,{max:32})}${input('What it means',`stats.${i}.label`,v.label,{max:120})}<button class="field-action remove" data-remove="stats" data-index="${i}" ${s.stats.length===1?'disabled':''}>Remove</button></fieldset>`).join('');
      html+=`<button class="field-action" data-add="stats" ${s.stats.length>=4?'disabled':''}>＋ Add a metric</button>${input('A little context','body',s.body,{area:true,rows:3})}`;
    }
    if(s.layout==='quote')html=input('The quotation','quote',s.quote,{area:true,rows:7,max:450})+input('Attribution','attribution',s.attribution,{max:140});
    if(['timeline','process'].includes(s.layout)){
      if(!s.steps.length)s.steps=[{label:'The first step',body:'Describe what happens here.'}];
      html=s.steps.map((step,i)=>`<fieldset><legend>Step ${i+1}</legend>${input('Step title',`steps.${i}.label`,step.label,{max:70})}${input('Detail',`steps.${i}.body`,step.body,{area:true,rows:3,max:220})}<button class="field-action remove" data-remove="steps" data-index="${i}" ${s.steps.length===1?'disabled':''}>Remove</button></fieldset>`).join('');
      html+=`<button class="field-action" data-add="steps" ${s.steps.length>=5?'disabled':''}>＋ Add a step</button>`;
    }
    if(s.layout==='chart'){
      if(!s.chart)s.chart={type:'bar',labels:['Category one','Category two','Category three'],values:[0,0,0],caption:'Replace these placeholders with your verified data.'};
      html=`<label>Chart style<select data-field="chart.type"><option value="bar" ${s.chart.type==='bar'?'selected':''}>Columns</option><option value="line" ${s.chart.type==='line'?'selected':''}>Line chart</option><option value="proportion" ${s.chart.type==='proportion'?'selected':''}>Proportions</option></select></label>`+input('Category labels','chart.labels',s.chart.labels.join('\n'),{area:true,rows:5,max:350,help:'One per line, up to eight categories.'})+input('Values','chart.values',s.chart.values.join(', '),{max:300,help:'Comma-separated numbers. Use the same count as the labels.'})+input('Data source or context','chart.caption',s.chart.caption,{max:200})+'<p class="data-error" id="chartDataError" role="status"></p>';
    }
    if(s.layout==='table'){
      if(!s.table)s.table={headers:['First column','Second column'],rows:[['Your content','Your content'],['Your content','Your content']]};
      html=input('Table content','table', [s.table.headers,...s.table.rows].map(row=>row.join('\t')).join('\n'),{area:true,rows:10,max:4500,help:'Paste from a spreadsheet. First row is the heading; use tabs between columns. Up to 5 columns and 6 data rows.'});
    }
    $('#layoutFields').innerHTML=html;
  }
  function renderDesign(){
    const d=current.deck,t=getTemplate(d.template,d.brand);
    $('#editBrandName').value=d.brand.name;$('#editBrandColor').value=d.brand.accent||t.accent;$('#editBrandFooter').value=d.brand.footer;$('#editAspect').value=d.aspect;
    $('#editorTemplateGrid').innerHTML=TEMPLATES.map(template=>{const sample=createTemplateDeck(template.id);return `<button class="editor-template-choice ${d.template===template.id?'active':''}" data-template="${template.id}" aria-label="Use ${e(template.name)} design"><div>${sceneSvg(slideScene(sample,0))}</div><span>${e(template.name)}</span></button>`;}).join('');
  }
  function renderAll(){renderFields();renderDesign();renderPreview();$('#contentInspector').classList.toggle('hidden',designOpen);$('#designInspector').classList.toggle('hidden',!designOpen);}
  function open(deck,meta={}){current={deck:validateDeck(clone(deck)),localId:meta.localId||`local-${crypto.randomUUID()}`,cloud:meta.cloud||null,dirty:meta.dirty||false,createdAt:meta.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};selected=0;undo=[];redo=[];lastCheckpoint=0;$('#saveConflict').classList.add('hidden');$('#saveState').textContent=meta.cloud?'Saved in your account':'Editable template · Draft on this device';renderAll();return current;}
  function select(index){if(!current)return;selected=Math.max(0,Math.min(current.deck.slides.length-1,index));renderFields();renderPreview();}
  function switchLayout(layout){mutate((_d,s)=>{s.layout=layout;},{full:true});}
  $('#slideLayout').innerHTML=LAYOUTS.map(l=>`<option value="${l}">${names[l]}</option>`).join('');
  $('#slideLayout').addEventListener('change',event=>switchLayout(event.target.value));
  $('#slideThumbnails').addEventListener('click',event=>{const b=event.target.closest('[data-slide]');if(b)select(Number(b.dataset.slide));});
  $('#deckTitle').addEventListener('input',event=>mutate(d=>{d.title=event.target.value;}));
  $('#slideTitle').addEventListener('input',event=>mutate((_d,s)=>{s.title=event.target.value;}));
  $('#slideKicker').addEventListener('input',event=>mutate((_d,s)=>{s.kicker=event.target.value;}));
  $('#speakerNotes').addEventListener('input',event=>mutate((_d,s)=>{s.notes=event.target.value;}));
  $('#slideSources').addEventListener('input',event=>mutate((_d,s)=>{s.sourceRefs=event.target.value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,6);}));
  $('#layoutFields').addEventListener('input',event=>{
    const field=event.target.dataset.field;if(!field)return;const value=event.target.value;
    if(field==='chart.values'){
      const values=value.split(/[,\n]/).map(s=>s.trim()).filter(Boolean).map(Number);invalidChartValues=!values.length||values.length>8||values.some(v=>!Number.isFinite(v)||Math.abs(v)>=1e12);if(invalidChartValues){const error=$('#chartDataError');if(error)error.textContent='Enter comma-separated numbers, up to eight values.';return;}
      mutate((_d,s)=>{s.chart.values=values.slice(0,8);});const error=$('#chartDataError');if(error)error.textContent=slide().chart.values.length!==slide().chart.labels.length?'Match the number of values to the labels.':'';return;
    }
    mutate((_d,s)=>{
      if(field==='bullets')s.bullets=value.split('\n').filter(Boolean).slice(0,6);
      else if(field==='chart.labels')s.chart.labels=value.split('\n').filter(Boolean).slice(0,8);
      else if(field==='table'){const rows=value.split('\n').map(row=>row.split('\t').slice(0,5));s.table={headers:rows[0]||[],rows:rows.slice(1,7)};}
      else{const path=field.split('.');let target=s;for(const key of path.slice(0,-1))target=target[key];target[path.at(-1)]=value;}
    });
  });
  $('#layoutFields').addEventListener('click',event=>{
    const add=event.target.closest('[data-add]'),remove=event.target.closest('[data-remove]');
    if(add)mutate((_d,s)=>{const key=add.dataset.add;if(key==='columns'&&s.columns.length<3)s.columns.push({title:'Another perspective',body:'Add your supporting thought.',bullets:[]});if(key==='stats'&&s.stats.length<4)s.stats.push({value:'—',label:'Your verified number'});if(key==='steps'&&s.steps.length<5)s.steps.push({label:'Next step',body:'What happens next?'});},{full:true});
    if(remove)mutate((_d,s)=>{const key=remove.dataset.remove;if(s[key].length>1)s[key].splice(Number(remove.dataset.index),1);},{full:true});
  });
  $('#previousSlide').addEventListener('click',()=>select(selected-1));$('#nextSlide').addEventListener('click',()=>select(selected+1));
  $('#addSlide').addEventListener('click',()=>mutate(d=>{if(d.slides.length>=40)return;d.slides.splice(selected+1,0,{id:crypto.randomUUID(),layout:'bullets',title:'Your next point.',kicker:'A NEW PERSPECTIVE',body:'',bullets:['Add a clear, useful thought.'],columns:[],stats:[],steps:[],quote:'',attribution:'',notes:'',sourceRefs:[]});selected++;},{full:true}));
  $('#duplicateSlide').addEventListener('click',()=>mutate(d=>{if(d.slides.length>=40){toast('A presentation can contain up to 40 slides.',true);return;}const copy=clone(slide());copy.id=crypto.randomUUID();d.slides.splice(selected+1,0,copy);selected++;},{full:true}));
  $('#removeSlide').addEventListener('click',()=>mutate(d=>{if(d.slides.length<=1)return;d.slides.splice(selected,1);selected=Math.min(selected,d.slides.length-1);},{full:true}));
  $('#moveSlideUp').addEventListener('click',()=>mutate(d=>{if(selected>0){[d.slides[selected-1],d.slides[selected]]=[d.slides[selected],d.slides[selected-1]];selected--;}},{full:true}));
  $('#moveSlideDown').addEventListener('click',()=>mutate(d=>{if(selected<d.slides.length-1){[d.slides[selected+1],d.slides[selected]]=[d.slides[selected],d.slides[selected+1]];selected++;}},{full:true}));
  function inspectorTab(design){designOpen=design;$('#contentTab').classList.toggle('active',!design);$('#designTab').classList.toggle('active',design);$('#contentTab').setAttribute('aria-selected',String(!design));$('#designTab').setAttribute('aria-selected',String(design));$('#contentInspector').classList.toggle('hidden',design);$('#designInspector').classList.toggle('hidden',!design);}
  $('#contentTab').addEventListener('click',()=>inspectorTab(false));$('#designTab').addEventListener('click',()=>inspectorTab(true));
  $('#editorTemplateGrid').addEventListener('click',event=>{const b=event.target.closest('[data-template]');if(b)mutate(d=>{d.template=b.dataset.template;d.brand.accent='';},{full:true});});
  $('#editBrandName').addEventListener('input',event=>mutate(d=>{d.brand.name=event.target.value;}));$('#editBrandFooter').addEventListener('input',event=>mutate(d=>{d.brand.footer=event.target.value;}));$('#editBrandColor').addEventListener('input',event=>mutate(d=>{d.brand.accent=event.target.value;}));$('#resetEditorAccent').addEventListener('click',()=>mutate(d=>{d.brand.accent='';},{full:true}));$('#editAspect').addEventListener('change',event=>mutate(d=>{d.aspect=event.target.value;},{full:true}));
  $('#backFromEditor').addEventListener('click',()=>onBack?.());$('#saveCloud').addEventListener('click',()=>onSave?.(current));
  $('#exportButton').addEventListener('click',()=>{const hidden=$('#exportMenu').classList.toggle('hidden');$('#exportButton').setAttribute('aria-expanded',String(!hidden));});
  document.addEventListener('click',event=>{if(!event.target.closest('.export-menu-wrap')){$('#exportMenu').classList.add('hidden');$('#exportButton').setAttribute('aria-expanded','false');}});
  function checkedDeck(){
    if(invalidChartValues)throw new Error('Correct the chart values before exporting or saving.');
    const deck=validateDeck(current.deck);
    for(const s of current.deck.slides){if(s.layout==='chart'&&(!s.chart||s.chart.labels.length!==s.chart.values.length||s.chart.values.some(v=>!Number.isFinite(v))))throw new Error('Match chart labels and values before exporting or saving.');}
    return deck;
  }
  async function exportFile(type){
    if(!current||exporting)return;exporting=true;const button=$('#exportButton');button.disabled=true;$('#exportMenu').classList.add('hidden');$('#exportButton').setAttribute('aria-expanded','false');
    try{
      const deck=checkedDeck(),mod=await import('../lib/exports.mjs'),name=mod.fileName(deck.title);
      if(type==='pptx')mod.downloadBytes(await mod.exportPptx(deck),name+'.pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation');
      if(type==='pdf')mod.downloadBytes(await mod.exportPdf(deck),name+'.pdf','application/pdf');
      if(type==='svg')mod.downloadBytes(mod.exportSvg(deck,selected),`${name}-slide-${selected+1}.svg`,'image/svg+xml');
      if(type==='json')mod.downloadBytes(new TextEncoder().encode(JSON.stringify(deck,null,2)),name+'.lumadeck.json','application/json');
      if(type==='notes')mod.downloadBytes(new TextEncoder().encode(deck.title+'\n\n'+deck.slides.map((s,i)=>`${i+1}. ${s.title}\n${s.notes||'(No notes yet.)'}${s.sourceRefs.length?'\nSources: '+s.sourceRefs.join(', '):''}`).join('\n\n---\n\n')),name+'-speaker-notes.txt','text/plain;charset=utf-8');
      toast(`${type.toUpperCase()} export is ready. Your browser will download the file.`);
    }catch(error){toast(error.message||'Export did not finish. Your presentation is preserved.',true);}finally{exporting=false;button.disabled=false;}
  }
  $('#exportMenu').addEventListener('click',event=>{const b=event.target.closest('[data-export]');if(b)void exportFile(b.dataset.export);});
  function renderPresentation(){if(!current)return;$('#presentSlide').innerHTML=sceneSvg(slideScene(current.deck,selected));$('#presentTitle').textContent=current.deck.title;$('#presentPage').textContent=`${selected+1} / ${current.deck.slides.length}`;$('#presentPrevious').disabled=selected===0;$('#presentNext').disabled=selected===current.deck.slides.length-1;}
  $('#presentButton').addEventListener('click',()=>{renderPresentation();$('#presentDialog').showModal();});$('#closePresentation').addEventListener('click',()=>$('#presentDialog').close());$('#presentPrevious').addEventListener('click',()=>select(selected-1));$('#presentNext').addEventListener('click',()=>select(selected+1));
  document.addEventListener('keydown',event=>{
    if(!current||$('#editorView').classList.contains('hidden'))return;
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){event.preventDefault();onSave?.(current);return;}
    if(/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
    if(event.key==='ArrowLeft'){event.preventDefault();select(selected-1);}if(event.key==='ArrowRight'||($('#presentDialog').open&&event.key===' ')){event.preventDefault();select(selected+1);}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();if(event.shiftKey){if(!redo.length)return;undo.push(JSON.stringify(current.deck));current.deck=JSON.parse(redo.pop());}else{if(!undo.length)return;redo.push(JSON.stringify(current.deck));current.deck=JSON.parse(undo.pop());}selected=Math.min(selected,current.deck.slides.length-1);changed();renderAll();}
  });
  return {open,select,exportFile,checkedDeck,get current(){return current;},get selected(){return selected;},markSaved(cloud,savedDeck){if(!current)return;current.cloud=cloud;current.dirty=savedDeck?JSON.stringify(current.deck)!==savedDeck:false;$('#saveState').textContent=current.dirty?'Newer edits are saved on this device':'Saved in your account · Version '+cloud.version;onChange?.(current);},showConflict(){const box=$('#saveConflict');box.classList.remove('hidden');},clear(){current=null;undo=[];redo=[];$('#slidePreview').replaceChildren();$('#slideThumbnails').replaceChildren();$('#layoutFields').replaceChildren();for(const id of ['deckTitle','slideTitle','slideKicker','speakerNotes','slideSources'])$('#'+id).value='';},cloneAsDevice(){if(!current)return;current.cloud=null;current.localId=`local-${crypto.randomUUID()}`;changed();$('#saveConflict').classList.add('hidden');},reloadCloud(){if(current?.cloud)onConflictReload?.(current.cloud.id);}};
}
