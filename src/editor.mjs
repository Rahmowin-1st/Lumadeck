import { $, $$, escapeHtml as e, toast, hydrateIcons } from './ui.mjs';
import { TEMPLATES, LAYOUTS, getTemplate } from '../lib/templates.mjs';
import { validateDeck, createTemplateDeck } from '../lib/deck.mjs';
import { slideScene, sceneSvg } from '../lib/scene.mjs';
import {createEditHistory,initialiseLayout,updateChartInput,restoreChartDrafts,chartDraftProblem,restoreEditableDeck,findDeckText,replaceDeckText,createRehearsalClock,formatElapsed} from '../lib/editor-tools.mjs';
import {createDeepEditor,tableFields} from './deep-editor.mjs';
import {normaliseMotion,motionCss} from '../lib/studio-settings.mjs';
const names={cover:'Opening / cover',section:'Section divider',statement:'Big idea',bullets:'Key points',split:'Two perspectives',comparison:'Comparison',metrics:'Numbers that matter',quote:'Quotation',timeline:'Timeline',process:'A clear process',chart:'Data & charts',table:'A simple table',agenda:'Agenda',closing:'Closing / next step'};
const clone=value=>structuredClone(value);
const input=(label,path,value,{area=false,rows=3,max=800,help=''}={})=>`<label>${label}${area?`<textarea data-field="${path}" rows="${rows}" maxlength="${max}">${e(value)}</textarea>`:`<input data-field="${path}" value="${e(value)}" maxlength="${max}">`}</label>${help?`<p class="field-help">${help}</p>`:''}`;
export function createEditor({onChange,onBack,onSave,onConflictReload,onAi}={}) {
  let current=null,selected=0,exporting=false,designOpen=false,rehearsalTimer=null,blackout=false,autoplayTimer=null,autoplay=false;
  const history=createEditHistory(),clock=createRehearsalClock();
  const slide=()=>current?.deck.slides[selected];
  const editState=()=>({deck:clone(current.deck),chartDrafts:clone(current.chartDrafts),selected});
  const pendingChart=s=>Object.hasOwn(current.chartDrafts,s.id)?current.chartDrafts[s.id]:null;
  function updateHistory(){ $('#undoEdit').disabled=!history.canUndo;$('#redoEdit').disabled=!history.canRedo; }
  function changed(){current.updatedAt=new Date().toISOString();current.dirty=true;$('#saveState').textContent='Saving on this device…';$('#saveState').classList.remove('warning');onChange?.(current);}
  function mutate(fn,{full=false,key=null}={}){if(!current)return;const before=editState();fn(current.deck,slide());if(!history.record(before,editState(),{key}))return;if(full)renderAll();else renderPreview();changed();updateHistory();}
  function typing(key,fn){mutate(fn,{key:`${slide().id}:${key}`});}
  function applyHistory(direction){
    if(!current)return;
    const active=document.activeElement,focus=active?.id?{id:active.id}:active?.dataset.field?{field:active.dataset.field}:null;
    const next=history[direction](editState());if(!next)return;
    current.deck=next.deck;current.chartDrafts=next.chartDrafts;selected=next.selected;renderAll();changed();updateHistory();
    const target=focus?.id?document.getElementById(focus.id):focus?.field?$('#layoutFields').querySelector(`[data-field="${CSS.escape(focus.field)}"]`):null;
    if(target){target.focus({preventScroll:true});if(/^(text|search|url|tel|password)$/.test(target.type)||target.tagName==='TEXTAREA')target.setSelectionRange(target.value.length,target.value.length);}
  }
  function renderPreview(){
    if(!current)return;
    const scene=slideScene(current.deck,selected);$('#slidePreview').innerHTML=sceneSvg(scene);
    const problem=chartDraftProblem(current.deck,current.chartDrafts);$('#editorValidation').textContent=problem?problem+' Your unfinished input is kept on this device. Correct it before saving, exporting or presenting.':'';$('#editorValidation').classList.toggle('hidden',!problem);
    $('#layoutWarning').textContent=scene.warnings.join(' ');$('#layoutWarning').classList.toggle('hidden',!scene.warnings.length);
    const total=current.deck.slides.length;$('#canvasPage').textContent=`${selected+1} / ${total}`;$('#canvasSlideLabel').textContent=`SLIDE ${String(selected+1).padStart(2,'0')} / ${String(total).padStart(2,'0')}`;
    $('#editorSlideCount').textContent=total;$('#previousSlide').disabled=selected===0;$('#nextSlide').disabled=selected===total-1;$('#moveSlideUp').disabled=selected===0;$('#moveSlideDown').disabled=selected===total-1;$('#removeSlide').disabled=total===1;$('#addSlide').disabled=total===40;$('#duplicateSlide').disabled=total===40;
    const thumbnails=$('#slideThumbnails');thumbnails.innerHTML=current.deck.slides.map((s,i)=>`<button class="slide-thumbnail ${i===selected?'active':''}" data-slide="${i}" aria-label="Slide ${i+1}: ${e(s.title)}" ${i===selected?'aria-current="true"':''}><div>${sceneSvg(slideScene(current.deck,i))}</div><span>${String(i+1).padStart(2,'0')} · ${e(s.title)}</span></button>`).join('');
    if($('#presentDialog').open)renderPresentation();deep.refreshQuality();
  }
  function renderFields(){
    const s=slide();if(!s)return;
    $('#deckTitle').value=current.deck.title;$('#slideLayout').value=s.layout;$('#slideKicker').value=s.kicker;$('#slideTitle').value=s.title;$('#speakerNotes').value=s.notes;$('#slideSources').value=s.sourceRefs.join('\n');
    let html='';
    if(['cover','section','closing','statement'].includes(s.layout))html=input('Supporting thought','body',s.body,{area:true,rows:5});
    if(['bullets','agenda'].includes(s.layout))html=input('Your key points','bullets',s.bullets.join('\n'),{area:true,rows:9,max:1500,help:'One idea per line. Up to six clear points.'});
    if(['split','comparison'].includes(s.layout)){
      html=s.columns.map((c,i)=>`<fieldset><legend>Column ${i+1}</legend>${input('Title',`columns.${i}.title`,c.title,{max:80})}${input('Supporting text',`columns.${i}.body`,c.body,{area:true,rows:4,max:360})}${input('Column points',`columns.${i}.bullets`,c.bullets.join('\n'),{area:true,rows:3,max:650,help:'One point per line, up to four.'})}<button class="field-action remove" data-remove="columns" data-index="${i}" ${s.columns.length===1?'disabled':''}>Remove column</button></fieldset>`).join('');
      html+=`<button class="field-action" data-add="columns" ${s.columns.length>=3?'disabled':''}>＋ Add a column</button>`;
    }
    if(s.layout==='metrics'){
      html=s.stats.map((v,i)=>`<fieldset><legend>Metric ${i+1}</legend>${input('Value',`stats.${i}.value`,v.value,{max:32})}${input('What it means',`stats.${i}.label`,v.label,{max:120})}<button class="field-action remove" data-remove="stats" data-index="${i}" ${s.stats.length===1?'disabled':''}>Remove</button></fieldset>`).join('');
      html+=`<button class="field-action" data-add="stats" ${s.stats.length>=4?'disabled':''}>＋ Add a metric</button>${input('A little context','body',s.body,{area:true,rows:3})}`;
    }
    if(s.layout==='quote')html=input('The quotation','quote',s.quote,{area:true,rows:7,max:450})+input('Attribution','attribution',s.attribution,{max:140});
    if(['timeline','process'].includes(s.layout)){
      html=s.steps.map((step,i)=>`<fieldset><legend>Step ${i+1}</legend>${input('Step title',`steps.${i}.label`,step.label,{max:70})}${input('Detail',`steps.${i}.body`,step.body,{area:true,rows:3,max:220})}<button class="field-action remove" data-remove="steps" data-index="${i}" ${s.steps.length===1?'disabled':''}>Remove</button></fieldset>`).join('');
      html+=`<button class="field-action" data-add="steps" ${s.steps.length>=5?'disabled':''}>＋ Add a step</button>`;
    }
    if(s.layout==='chart'){
      const draft=pendingChart(s),type=draft?.type||s.chart.type;
      html=`<label>Chart style<select data-field="chart.type"><option value="bar" ${type==='bar'?'selected':''}>Columns</option><option value="line" ${type==='line'?'selected':''}>Line chart</option><option value="proportion" ${type==='proportion'?'selected':''}>Proportions</option></select></label>`+input('Category labels','chart.labels',draft?.labels??s.chart.labels.join('\n'),{area:true,rows:5,max:350,help:'One per line, up to eight categories. Each label can contain 35 characters.'})+input('Values','chart.values',draft?.values??s.chart.values.join(', '),{max:300,help:'Comma-separated numbers. Use the same count as the labels.'})+input('Data source or context','chart.caption',s.chart.caption,{max:200})+`<p class="data-error" id="chartDataError" role="status">${e(draft?'The preview uses your last valid chart until these inputs are corrected.':'')}</p>`;
    }
    if(s.layout==='table'){
      html=tableFields(s);
    }
    $('#layoutFields').innerHTML=html;
  }
  function renderDesign(){
    const d=current.deck,t=getTemplate(d.template,d.brand);
    $('#editBrandName').value=d.brand.name;$('#editBrandColor').value=d.brand.accent||t.accent;$('#editBrandFooter').value=d.brand.footer;$('#editAspect').value=d.aspect;
    $('#editorTemplateGrid').innerHTML=TEMPLATES.map(template=>{const sample=createTemplateDeck(template.id);return `<button class="editor-template-choice ${d.template===template.id?'active':''}" data-template="${template.id}" aria-label="Use ${e(template.name)} design"><div>${sceneSvg(slideScene(sample,0))}</div><span>${e(template.name)}</span></button>`;}).join('');
  }
  function renderAll(){renderFields();renderDesign();deep.render();renderPreview();$('#contentInspector').classList.toggle('hidden',designOpen);$('#designInspector').classList.toggle('hidden',!designOpen);}
  function open(deck,meta={}){stopPresentation();current={deck:restoreEditableDeck(deck),localId:meta.localId||`local-${crypto.randomUUID()}`,cloud:meta.cloud||null,dirty:meta.dirty||false,createdAt:meta.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};current.chartDrafts=restoreChartDrafts(current.deck,meta.chartDrafts);selected=0;history.clear();$('#saveConflict').classList.add('hidden');$('#saveState').textContent=meta.cloud?'Saved in your account':'Editable template · Draft on this device';renderAll();updateHistory();return current;}
  function select(index){if(!current)return;history.boundary();selected=Math.max(0,Math.min(current.deck.slides.length-1,index));renderFields();renderPreview();}
  function switchLayout(layout){mutate((_d,s)=>{initialiseLayout(s,layout);if(layout!=='chart')delete current.chartDrafts[s.id];},{full:true});}
  $('#slideLayout').innerHTML=LAYOUTS.map(l=>`<option value="${l}">${names[l]}</option>`).join('');
  $('#slideLayout').addEventListener('change',event=>switchLayout(event.target.value));
  $('#slideThumbnails').addEventListener('click',event=>{const b=event.target.closest('[data-slide]');if(b)select(Number(b.dataset.slide));});
  $('#deckTitle').addEventListener('input',event=>typing('deckTitle',d=>{d.title=event.target.value;}));
  $('#slideTitle').addEventListener('input',event=>typing('slideTitle',(_d,s)=>{s.title=event.target.value;}));
  $('#slideKicker').addEventListener('input',event=>typing('slideKicker',(_d,s)=>{s.kicker=event.target.value;}));
  $('#speakerNotes').addEventListener('input',event=>typing('speakerNotes',(_d,s)=>{s.notes=event.target.value;}));
  $('#slideSources').addEventListener('input',event=>typing('slideSources',(_d,s)=>{s.sourceRefs=event.target.value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,6);}));
  $('#layoutFields').addEventListener('input',event=>{
    const field=event.target.dataset.field;if(!field)return;const value=event.target.value;
    if(['chart.values','chart.labels','chart.type'].includes(field)){
      let result;typing(field,(_d,s)=>{result=updateChartInput(s,pendingChart(s),field.split('.')[1],value);if(result.draft)Object.defineProperty(current.chartDrafts,s.id,{value:result.draft,writable:true,enumerable:true,configurable:true});else delete current.chartDrafts[s.id];});
      const error=$('#chartDataError');if(error)error.textContent=result?.error?result.error+' The preview uses your last valid chart.':'';return;
    }
    typing(field,(_d,s)=>{
      if(field==='bullets')s.bullets=value.split('\n').filter(Boolean).slice(0,6);
      else if(/^columns\.\d+\.bullets$/.test(field))s.columns[Number(field.split('.')[1])].bullets=value.split('\n').filter(Boolean).slice(0,4).map(v=>v.slice(0,160));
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
  $('#duplicateSlide').addEventListener('click',()=>mutate(d=>{if(d.slides.length>=40){toast('A presentation can contain up to 40 slides.',true);return;}const original=slide(),copy=clone(original);copy.id=crypto.randomUUID();const pending=pendingChart(original);if(pending)Object.defineProperty(current.chartDrafts,copy.id,{value:clone(pending),writable:true,enumerable:true,configurable:true});d.slides.splice(selected+1,0,copy);selected++;},{full:true}));
  $('#removeSlide').addEventListener('click',()=>mutate(d=>{if(d.slides.length<=1)return;delete current.chartDrafts[slide().id];d.slides.splice(selected,1);selected=Math.min(selected,d.slides.length-1);},{full:true}));
  $('#moveSlideUp').addEventListener('click',()=>mutate(d=>{if(selected>0){[d.slides[selected-1],d.slides[selected]]=[d.slides[selected],d.slides[selected-1]];selected--;}},{full:true}));
  $('#moveSlideDown').addEventListener('click',()=>mutate(d=>{if(selected<d.slides.length-1){[d.slides[selected+1],d.slides[selected]]=[d.slides[selected],d.slides[selected+1]];selected++;}},{full:true}));
  function inspectorTab(design){designOpen=design;$('#contentTab').classList.toggle('active',!design);$('#designTab').classList.toggle('active',design);$('#contentTab').setAttribute('aria-selected',String(!design));$('#designTab').setAttribute('aria-selected',String(design));$('#contentInspector').classList.toggle('hidden',design);$('#designInspector').classList.toggle('hidden',!design);}
  $('#contentTab').addEventListener('click',()=>inspectorTab(false));$('#designTab').addEventListener('click',()=>inspectorTab(true));
  function setMobilePanel(panel){$('#editorView').dataset.mobilePanel=panel;$$('[data-mobile-panel]').forEach(b=>{b.classList.toggle('active',b.dataset.mobilePanel===panel);b.setAttribute('aria-pressed',String(b.dataset.mobilePanel===panel));});if(panel==='design'||panel==='edit')inspectorTab(panel==='design');}
  $$('[data-mobile-panel]').forEach(b=>b.addEventListener('click',()=>setMobilePanel(b.dataset.mobilePanel)));
  $('#editorTemplateGrid').addEventListener('click',event=>{const b=event.target.closest('[data-template]');if(b)mutate(d=>{d.template=b.dataset.template;d.brand.accent='';},{full:true});});
  $('#editBrandName').addEventListener('input',event=>typing('brand.name',d=>{d.brand.name=event.target.value;}));$('#editBrandFooter').addEventListener('input',event=>typing('brand.footer',d=>{d.brand.footer=event.target.value;}));$('#editBrandColor').addEventListener('input',event=>typing('brand.accent',d=>{d.brand.accent=event.target.value;}));$('#resetEditorAccent').addEventListener('click',()=>mutate(d=>{d.brand.accent='';},{full:true}));$('#editAspect').addEventListener('change',event=>mutate(d=>{d.aspect=event.target.value;},{full:true}));
  $('#editorView').addEventListener('focusout',()=>history.boundary());
  $('#undoEdit').addEventListener('click',()=>applyHistory('undo'));$('#redoEdit').addEventListener('click',()=>applyHistory('redo'));
  $('#backFromEditor').addEventListener('click',()=>onBack?.());$('#saveCloud').addEventListener('click',()=>onSave?.(current));
  $('#exportButton').addEventListener('click',()=>{const hidden=$('#exportMenu').classList.toggle('hidden');$('#exportButton').setAttribute('aria-expanded',String(!hidden));});
  document.addEventListener('click',event=>{if(!event.target.closest('.export-menu-wrap')){$('#exportMenu').classList.add('hidden');$('#exportButton').setAttribute('aria-expanded','false');}});
  function checkedDeck(){
    const problem=chartDraftProblem(current.deck,current.chartDrafts);if(problem)throw new Error(problem+' Correct the chart before exporting, saving or presenting.');
    const deck=validateDeck(current.deck);
    for(const s of current.deck.slides){if(s.layout==='chart'&&(!s.chart||s.chart.labels.length!==s.chart.values.length||s.chart.values.some(v=>!Number.isFinite(v))))throw new Error('Match chart labels and values before exporting or saving.');}
    return deck;
  }
  async function exportFile(type){
    if(!current||exporting)return;exporting=true;const button=$('#exportButton');button.disabled=true;$('#exportMenu').classList.add('hidden');$('#exportButton').setAttribute('aria-expanded','false');
    try{
      const deck=checkedDeck(),mod=await import('../lib/exports.mjs'),name=mod.fileName(deck.title);
      if(type==='pptx')mod.downloadBytes(await mod.exportPptx(deck),name+'.pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation');
      if(type==='html')mod.downloadBytes(await mod.exportHtml(deck),name+'-player.html','text/html;charset=utf-8');
      if(type==='pdf')mod.downloadBytes(await mod.exportPdf(deck),name+'.pdf','application/pdf');
      if(type==='svg')mod.downloadBytes(mod.exportSvg(deck,selected),`${name}-slide-${selected+1}.svg`,'image/svg+xml');
      if(type==='json')mod.downloadBytes(new TextEncoder().encode(JSON.stringify(deck,null,2)),name+'.lumadeck.json','application/json');
      if(type==='notes')mod.downloadBytes(new TextEncoder().encode(deck.title+'\n\n'+deck.slides.map((s,i)=>`${i+1}. ${s.title}\n${s.notes||'(No notes yet.)'}${s.sourceRefs.length?'\nSources: '+s.sourceRefs.join(', '):''}`).join('\n\n---\n\n')),name+'-speaker-notes.txt','text/plain;charset=utf-8');
      toast(`${type.toUpperCase()} export is ready. Your browser will download the file.`);
    }catch(error){toast(error.message||'Export did not finish. Your presentation is preserved.',true);}finally{exporting=false;button.disabled=false;}
  }
  $('#exportMenu').addEventListener('click',event=>{const b=event.target.closest('[data-export]');if(b)void exportFile(b.dataset.export);});
  function searchOptions(){return {matchCase:$('#findMatchCase').checked,wholeWords:$('#findWholeWords').checked,includeNotes:$('#findIncludeNotes').checked};}
  function updateSearch(){
    if(!current)return;
    const result=findDeckText(current.deck,$('#findText').value,searchOptions());
    $('#findSummary').textContent=result.count?`${result.count} match${result.count===1?'':'es'} in ${result.fields.length} field${result.fields.length===1?'':'s'}.`:'No matches.';
    $('#replaceAll').disabled=!result.count;
    $('#findResults').innerHTML=result.fields.slice(0,80).map((field,index)=>{const start=Math.max(0,field.firstIndex-35),snippet=field.text.slice(start,start+160);return `<button data-find-result="${index}"><strong>${field.slideIndex===null?'Presentation':`Slide ${field.slideIndex+1}`} · ${e(field.label)} <small>${field.count} match${field.count===1?'':'es'}</small></strong><span>${start?'…':''}${e(snippet)}${start+160<field.text.length?'…':''}</span></button>`;}).join('');
  }
  function openSearch(){if(!current)return;history.boundary();updateSearch();$('#findError').textContent='';$('#findDialog').showModal();$('#findText').focus();$('#findText').select();}
  $('#findDeck').addEventListener('click',openSearch);$('#closeFind').addEventListener('click',()=>$('#findDialog').close());
  for(const id of ['findText','findMatchCase','findWholeWords','findIncludeNotes'])$('#'+id).addEventListener('input',()=>{$('#findError').textContent='';updateSearch();});
  $('#findResults').addEventListener('click',event=>{const button=event.target.closest('[data-find-result]');if(!button)return;const field=findDeckText(current.deck,$('#findText').value,searchOptions()).fields[Number(button.dataset.findResult)];if(!field)return;$('#findDialog').close();if(field.slideIndex===null){if(field.path[0]==='brand'){inspectorTab(true);$('#'+(field.path[1]==='name'?'editBrandName':'editBrandFooter')).focus();}else $('#deckTitle').focus();}else{inspectorTab(false);select(field.slideIndex);$('#slideTitle').focus();}});
  $('#replaceAll').addEventListener('click',()=>{
    if(!current)return;
    try{const problem=chartDraftProblem(current.deck,current.chartDrafts);if(problem)throw new Error(problem+' Correct this unfinished chart first.');const result=replaceDeckText(current.deck,$('#findText').value,$('#replaceText').value,searchOptions());if(!result.count)return;mutate(d=>{Object.assign(d,result.deck);},{full:true});updateSearch();$('#findError').textContent='';toast(`Replaced ${result.count} match${result.count===1?'':'es'}. Undo is available.`);}
    catch(error){$('#findError').textContent=error.message;}
  });
  function renderPresentation(){
    if(!current)return;
    const motion=normaliseMotion(slide().motion),player=$('#presentSlide');player.innerHTML=sceneSvg(slideScene(current.deck,selected));player.dataset.motion=motion.preset;player.style.setProperty('--motion-duration',motion.duration+'ms');player.style.setProperty('--motion-delay',motion.delay+'ms');$('#presentTitle').textContent=current.deck.title;$('#presentPage').textContent=`${selected+1} / ${current.deck.slides.length}`;$('#presentPrevious').disabled=selected===0;$('#presentNext').disabled=selected===current.deck.slides.length-1;
    scheduleAutoplay();
    $('#presentNotesText').textContent=slide().notes||'No speaker notes on this slide.';$('#presentNextPreview').innerHTML=selected+1<current.deck.slides.length?sceneSvg(slideScene(current.deck,selected+1)):'<p>End of presentation.</p>';
  }
  function renderClock(){
    const seconds=clock.seconds,target=Math.max(1,Math.min(180,Number($('#rehearsalMinutes').value)||10))*60;
    $('#presentElapsed').textContent=formatElapsed(seconds);$('#presentElapsed').classList.toggle('overtime',seconds>=target);$('#presentProgress').value=Math.min(seconds,target);$('#presentProgress').max=target;
    $('#pauseRehearsal').textContent=clock.running?'Pause timer':'Resume timer';$('#pauseRehearsal').setAttribute('aria-pressed',String(!clock.running));
  }
  function scheduleAutoplay(){clearTimeout(autoplayTimer);if(!current||!$('#presentDialog').open||!autoplay||blackout||document.hidden)return;const seconds=normaliseMotion(slide().motion).advance;if(seconds>0&&selected<current.deck.slides.length-1)autoplayTimer=setTimeout(()=>select(selected+1),seconds*1000);}
  $('#presentAutoplay').addEventListener('change',event=>{autoplay=event.target.checked;scheduleAutoplay();});document.addEventListener('visibilitychange',scheduleAutoplay);
  function stopPresentation(){clearTimeout(autoplayTimer);autoplay=false;$('#presentAutoplay').checked=false;document.body.classList.remove('presenting');clearInterval(rehearsalTimer);rehearsalTimer=null;clock.pause();blackout=false;$('#presentStage').classList.remove('blacked-out');$('#blackoutPresentation').setAttribute('aria-pressed','false');if($('#presentDialog').open)$('#presentDialog').close();if(document.fullscreenElement===$('#presentDialog'))void document.exitFullscreen().catch(()=>{});}
  function toggleBlackout(){blackout=!blackout;$('#presentStage').classList.toggle('blacked-out',blackout);$('#blackoutPresentation').setAttribute('aria-pressed',String(blackout));scheduleAutoplay();}
  function toggleNotes(){const hidden=$('#presentNotesPanel').classList.toggle('hidden');$('#togglePresentNotes').setAttribute('aria-pressed',String(!hidden));$('#presentStage').classList.toggle('with-notes',!hidden);}
  async function toggleFullscreen(){try{if(document.fullscreenElement===$('#presentDialog'))await document.exitFullscreen();else if($('#presentDialog').requestFullscreen)await $('#presentDialog').requestFullscreen();else throw new Error();}catch{toast('Fullscreen is unavailable here. Presentation view remains open.',true);}}
  $('#presentButton').addEventListener('click',()=>{if(!current)return;try{checkedDeck();}catch(error){toast(error.message,true);return;}history.boundary();blackout=false;$('#presentStage').classList.remove('blacked-out');$('#blackoutPresentation').setAttribute('aria-pressed','false');renderPresentation();clock.pause();clock.reset();clock.start();renderClock();document.body.classList.add('presenting');$('#presentDialog').showModal();scheduleAutoplay();clearInterval(rehearsalTimer);rehearsalTimer=setInterval(renderClock,500);});
  $('#closePresentation').addEventListener('click',stopPresentation);$('#presentDialog').addEventListener('close',stopPresentation);
  $('#presentPrevious').addEventListener('click',()=>select(selected-1));$('#presentNext').addEventListener('click',()=>select(selected+1));$('#togglePresentNotes').addEventListener('click',toggleNotes);$('#blackoutPresentation').addEventListener('click',toggleBlackout);$('#fullscreenPresentation').addEventListener('click',()=>void toggleFullscreen());
  $('#pauseRehearsal').addEventListener('click',()=>{if(clock.running)clock.pause();else clock.start();renderClock();});$('#resetRehearsal').addEventListener('click',()=>{clock.reset();renderClock();});$('#rehearsalMinutes').addEventListener('input',renderClock);
  document.addEventListener('keydown',event=>{
    if(!current||$('#editorView').classList.contains('hidden'))return;
    if(event.isComposing)return;
    const typingTarget=/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)||event.target.isContentEditable,modified=event.ctrlKey||event.metaKey;
    if($('#presentDialog').open){
      if(typingTarget||modified||event.altKey||(event.key===' '&&event.target.closest('button,a')))return;
      const key=event.key.toLowerCase();
      if(['arrowleft','pageup','arrowright','pagedown',' ','home','end','b','n','f'].includes(key))event.preventDefault();
      if(['arrowleft','pageup'].includes(key))select(selected-1);if(['arrowright','pagedown',' '].includes(key))select(selected+1);if(key==='home')select(0);if(key==='end')select(current.deck.slides.length-1);if(key==='b')toggleBlackout();if(key==='n')toggleNotes();if(key==='f')void toggleFullscreen();return;
    }
    if(document.querySelector('dialog[open]'))return;
    if(modified&&event.key.toLowerCase()==='s'){event.preventDefault();onSave?.(current);return;}
    if(modified&&['f','h'].includes(event.key.toLowerCase())){event.preventDefault();openSearch();return;}
    if(modified&&['z','y'].includes(event.key.toLowerCase())){event.preventDefault();applyHistory(event.key.toLowerCase()==='y'||event.shiftKey?'redo':'undo');return;}
    if(typingTarget||modified||event.altKey||event.target.closest('button,a'))return;
    if(event.key==='ArrowLeft'){event.preventDefault();select(selected-1);}if(event.key==='ArrowRight'){event.preventDefault();select(selected+1);}
  });
  const motionStyle=document.createElement('style');motionStyle.textContent=motionCss();document.head.append(motionStyle);
  const deep=createDeepEditor({getCurrent:()=>current,getSlide:slide,getSelected:()=>selected,getCheckedDeck:checkedDeck,mutate,typing,select,setMobilePanel,onAi,previewMotion:()=>$('#presentButton').click()});setMobilePanel('slides');
  return {open,select,exportFile,checkedDeck,setAiAvailable:deep.availability,get current(){return current;},get selected(){return selected;},markSaved(cloud,savedDeck){if(!current)return;current.cloud=cloud;current.dirty=(savedDeck?JSON.stringify(current.deck)!==savedDeck:false)||Object.keys(current.chartDrafts).length>0;$('#saveState').textContent=current.dirty?'Newer edits are saved on this device':'Saved in your account · Version '+cloud.version;onChange?.(current);},showConflict(){const box=$('#saveConflict');box.classList.remove('hidden');},clear(){deep.clear();stopPresentation();$('#findDialog').close();current=null;history.clear();updateHistory();for(const id of ['slidePreview','slideThumbnails','layoutFields','presentSlide','presentNextPreview','findResults'])$('#'+id).replaceChildren();for(const id of ['presentTitle','presentNotesText','editorValidation','findSummary','findError'])$('#'+id).textContent='';for(const id of ['deckTitle','slideTitle','slideKicker','speakerNotes','slideSources','findText','replaceText'])$('#'+id).value='';},cloneAsDevice(){if(!current)return;current.cloud=null;current.localId=`local-${crypto.randomUUID()}`;changed();$('#saveConflict').classList.add('hidden');},reloadCloud(){if(current?.cloud)onConflictReload?.(current.cloud.id);}};
}
