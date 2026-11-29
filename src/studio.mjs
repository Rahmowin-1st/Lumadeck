import {$,$$,escapeHtml as e,icon,hydrateIcons,toast,relativeTime} from './ui.mjs';
import {request} from './api.mjs';
import {TEMPLATES,TEMPLATE_CATEGORIES,getTemplate} from '../lib/templates.mjs';
import {validateDeck,validateSpec,createTemplateDeck} from '../lib/deck.mjs';
import {slideScene,sceneSvg} from '../lib/scene.mjs';
import {createEditor} from './editor.mjs';
import {createTemplateKit} from '../lib/template-kit.mjs';
import {createDraftWorkspace} from './draft-workspace.mjs';
import {importEditableProject} from '../lib/draft-store.mjs';
const state={user:null,authReady:false,configured:false,serviceReady:false,template:'studio',accent:'',view:'create',filter:'all',category:'All',jobs:[],drafts:[],pendingJob:null,authMode:'signin',saving:false};
const normalizeUser=user=>user&&(user.userId||user.id)?{id:user.userId||user.id,email:user.email}:null;
let pollTimer,refreshing=false,authEpoch=0,navigationEpoch=0;
const storageKey=()=>`lumadeck.studio.drafts.v2.${state.user?.id||'device'}`;
const preview=deck=>sceneSvg(slideScene(deck,0));
const templatePreview=id=>preview(createTemplateDeck(id));
let draftWorkspace;
function readDrafts(){draftWorkspace.refresh();}
function saveDraft(current){return draftWorkspace.save(current);}
const editor=createEditor({onChange:saveDraft,onBack:()=>showView('library'),onSave:()=>void saveCloud(),onConflictReload:id=>void openCloud(id),onAi:submitRevision});
draftWorkspace=createDraftWorkspace({getKey:storageKey,getEditor:()=>editor,onOpen:openDeck,onSessionCleared:sessionExpired,onLibrary:(drafts,message)=>{state.drafts=drafts;state.draftNotice=message;updateBadge();if(state.view==='library')renderLibrary();}});
async function submitRevision(spec){
  if(!state.user){openAuth();return false;}
  const userId=state.user.id,epoch=authEpoch;let data;
  try{data=await request('/api/studio/jobs',{method:'POST',body:{spec:validateSpec(spec),idempotencyKey:crypto.randomUUID()}});}catch(error){if(state.user?.id===userId&&epoch===authEpoch&&error.status===401)await sessionExpired();throw error;}
  if(state.user?.id!==userId||epoch!==authEpoch)return false;
  state.pendingJob=data.job.id;state.jobs=[data.job,...state.jobs.filter(j=>j.id!==data.job.id)];showView('library');schedulePoll();toast('Gemini is creating a revised copy. Your original is preserved.');return true;
}
function updateBadge(){const cloudIds=new Set(state.drafts.map(d=>d.cloud?.id).filter(Boolean));$('#libraryBadge').textContent=state.drafts.length+state.jobs.filter(j=>!cloudIds.has(j.id)).length;}
function showView(view){
  navigationEpoch++;state.view=view;for(const name of ['create','templates','library','editor'])$('#'+name+'View').classList.toggle('hidden',name!==view);
  $$('.main-nav [data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  $('#pageTitle').textContent={create:'Create a presentation',templates:'Design templates',library:'My presentations',editor:'Presentation editor'}[view];
  if(view==='library'){renderLibrary();void refreshCloud();}if(view==='templates')renderTemplates();
  $('#main').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});
}
document.addEventListener('click',event=>{const b=event.target.closest('[data-view]');if(b)showView(b.dataset.view);});
async function openDeck(deck,meta={},recovered=false){const epoch=++navigationEpoch;if(!recovered&&!await draftWorkspace.prepareOpen())return;if(epoch!==navigationEpoch)return;const current=editor.open(deck,meta);draftWorkspace.bind(current,meta);void saveDraft(current);showView('editor');}
function startTemplate(id=state.template,fullKit=false){const deck=fullKit?createTemplateKit(id):createTemplateDeck(id);deck.brand={name:$('#brandName').value,accent:state.accent,footer:$('#brandFooter').value};deck.aspect=$('#aspect').value;deck.ai={instructions:$('#customInstructions').value,selfReview:$('#selfReview').checked,quality:$('#quality').value};openDeck(deck);}
function selectedTemplate(){const t=getTemplate(state.template,{accent:state.accent}),sample=createTemplateDeck(state.template);sample.brand.accent=state.accent;$('#selectedTemplatePreview').innerHTML=preview(sample);$('#selectedTemplateName').textContent=t.name;$('#selectedTemplateCategory').textContent=t.category+' / Ready to make your own';$('#selectedTemplateColors').innerHTML=[t.bg,t.ink,t.accent,t.panel].map(c=>`<i style="background:${c}"></i>`).join('');$('#brandColor').value=t.accent;}
function useTemplate(id){state.template=id;state.accent='';selectedTemplate();showView('create');toast(getTemplate(id).name+' design selected.');}
function renderTemplates(){
  $('#templateFilters').innerHTML=TEMPLATE_CATEGORIES.map(c=>`<button data-category="${c}" class="${c===state.category?'active':''}" aria-pressed="${c===state.category}">${c}</button>`).join('');
  $('#templateGallery').innerHTML=TEMPLATES.filter(t=>state.category==='All'||t.category===state.category).map(t=>`<article class="template-card"><div class="template-art">${templatePreview(t.id)}</div><div class="template-card-top"><h3>${e(t.name)}</h3><span class="template-category">${t.category}</span></div><p>${t.description}</p><div class="template-card-actions"><button class="button button-secondary" data-use-template="${t.id}">Use this style <span>↗</span></button><button class="button button-secondary" data-edit-template="${t.id}" aria-label="Open editable ${e(t.name)} template">Open template</button></div></article>`).join('');
}
$('#templateFilters').addEventListener('click',event=>{const b=event.target.closest('[data-category]');if(b){state.category=b.dataset.category;renderTemplates();}});
document.addEventListener('click',event=>{const use=event.target.closest('[data-use-template]'),edit=event.target.closest('[data-edit-template]');if(use)useTemplate(use.dataset.useTemplate);if(edit)startTemplate(edit.dataset.editTemplate,true);});
$('#featuredTemplates').innerHTML=['editorial','midnight','swiss'].map(id=>{const t=getTemplate(id);return `<button class="featured-template" data-use-template="${id}"><div>${templatePreview(id)}</div><strong>${t.name}</strong><small>${t.category} / ${t.heading==='serif'?'Expressive & considered':'Clear & confident'}</small></button>`;}).join('');
$('#browseTemplates').addEventListener('click',()=>showView('templates'));$('#startTemplate').addEventListener('click',()=>startTemplate());
$('#brandColor').addEventListener('input',event=>{state.accent=event.target.value;selectedTemplate();});$('#resetBrandColor').addEventListener('click',()=>{state.accent='';selectedTemplate();});
const examples={pitch:'Create a pitch for a neighbourhood coffee shop focused on community, thoughtful service and sustainable growth. Explain the customer need, our distinctive concept, launch plan, operating priorities and a clear next step. Use qualitative analysis; do not invent market figures.',lesson:'Teach secondary-school students how renewable energy works. Explain solar, wind and hydropower, compare their strengths and constraints, include a simple classroom activity and end with discussion questions. Keep the language clear and the science accurate.',report:'Create a clear quarterly business review. Organise the presentation around achievements, challenges, customer feedback, lessons learned and the next quarter’s priorities. Use the source material for verified figures; leave unsupported numbers out.'};
$$('[data-example]').forEach(b=>b.addEventListener('click',()=>{$('#brief').value=examples[b.dataset.example];$('#purpose').value={pitch:'pitch',lesson:'lesson',report:'report'}[b.dataset.example];updateCounts();$('#brief').focus();}));
function updateCounts(){$('#briefCount').textContent=$('#brief').value.length.toLocaleString()+' / 12,000';$('#sourceCount').textContent=$('#sourceText').value.length.toLocaleString()+' / 60,000';$('#slideCountValue').textContent=$('#slideCount').value+' slides';$('#generateButton').disabled=!state.configured||!state.serviceReady||$('#brief').value.trim().length<10;}
for(const id of ['brief','sourceText','slideCount'])$('#'+id).addEventListener('input',updateCounts);
$('#sourceFile').addEventListener('change',async event=>{const file=event.target.files[0];try{if(!file)return;if(!/\.(txt|md)$/i.test(file.name)||file.size>240000)throw new Error('Choose a .txt or .md file with up to 60,000 characters.');const text=await file.text();if(text.length>60000)throw new Error('Source material is limited to 60,000 characters.');$('#sourceText').value=text;updateCounts();toast('Source material imported.');}catch(error){toast(error.message,true);}finally{event.target.value='';}});
function specFromForm(){const values=Object.fromEntries(['audience','purpose','language','tone','slideCount','density','duration','quality','aspect','motionPolicy'].map(id=>[id,$('#'+id).value]));return validateSpec({...values,prompt:$('#brief').value,sourceText:$('#sourceText').value,instructions:$('#customInstructions').value,selfReview:$('#selfReview').checked,template:state.template,brand:{name:$('#brandName').value,accent:state.accent,footer:$('#brandFooter').value},notes:$('#notes').checked,citations:$('#citations').checked});}
$('#generateButton').addEventListener('click',async()=>{
  if(!state.user){openAuth();return;}const userId=state.user.id,button=$('#generateButton');button.disabled=true;
  try{const spec=specFromForm(),data=await request('/api/studio/jobs',{method:'POST',body:{spec,idempotencyKey:crypto.randomUUID()}});if(state.user?.id!==userId)return;state.pendingJob=data.job.id;state.jobs=[data.job,...state.jobs.filter(j=>j.id!==data.job.id)];showView('library');schedulePoll();toast('Gemini is working on your presentation. You can leave this page and return to your account.');}
  catch(error){if(state.user?.id===userId)handleError(error);}finally{updateCounts();}
});
function notice(message=''){$('#libraryNotice').textContent=message;$('#libraryNotice').classList.toggle('hidden',!message);}
function renderLibrary(){
  updateBadge();const linked=new Set(state.drafts.map(d=>d.cloud?.id).filter(Boolean));
  const items=[...state.drafts.map(d=>({kind:'device',id:d.localId,title:d.deck.title,deck:d.deck,updatedAt:d.updatedAt,cloud:d.cloud,dirty:d.dirty})),...state.jobs.filter(j=>!linked.has(j.id)||state.filter==='cloud').map(j=>({...j,kind:'cloud'}))].filter(d=>state.filter==='all'||d.kind===state.filter).sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));
  $('#presentationLibrary').innerHTML=items.length?items.map(d=>`<button class="presentation-card" data-open-${d.kind}="${e(d.id)}"><div class="presentation-art">${d.deck?preview(d.deck):`<div class="job-placeholder">${d.status==='failed'?'↻':d.status==='ready'?'✳':'◌'}</div>`}</div><div class="presentation-card-body"><h3>${e(d.title)}</h3><div class="presentation-meta"><span class="status-chip ${e(d.status||'ready')}">${d.kind==='device'?(d.dirty?'Device draft · Unsynced':d.cloud?'Device & account':'On this device'):d.status==='ready'?'In your account':d.status==='failed'?'Generation interrupted':d.status==='queued'?'Queued':'Gemini is creating'}</span><time>${relativeTime(d.updatedAt)}</time></div>${['queued','generating'].includes(d.status)?`<div class="job-progress"><i style="width:${Number(d.progress)||5}%"></i></div>`:''}${d.status==='failed'?`<p class="job-error">${e(d.error)}</p>`:''}</div></button>`).join(''):`<div class="empty-library"><span data-icon="layers"></span><h2>Your next story starts here.</h2><p>${state.filter==='cloud'&&!state.user?'Sign in to find presentations saved to your account.':'Start with a design template, or import an editable project backup.'}</p><button class="button button-primary" data-view="templates">Explore templates <span>↗</span></button><button class="text-button import-project" data-import>Import a project</button></div>`;
  notice(state.draftNotice||(!state.user?'Device drafts stay in this browser. Sign in to save presentations to your account.':''));hydrateIcons($('#presentationLibrary'));
}
$('#presentationLibrary').addEventListener('click',async event=>{const local=event.target.closest('[data-open-device]'),cloud=event.target.closest('[data-open-cloud]');if(local){const d=state.drafts.find(v=>v.localId===local.dataset.openDevice);try{if(d)await openDeck(d.deck,d);}catch(error){toast(error.message,true);}}if(cloud)void openCloud(cloud.dataset.openCloud);});
$('#libraryFilters').addEventListener('click',event=>{const b=event.target.closest('[data-library]');if(!b)return;state.filter=b.dataset.library;$$('[data-library]').forEach(v=>v.classList.toggle('active',v===b));renderLibrary();});
$('#refreshLibrary').addEventListener('click',()=>{readDrafts();void refreshCloud(true);});
function schedulePoll(){clearTimeout(pollTimer);if(state.user&&state.jobs.some(j=>['queued','generating'].includes(j.status)))pollTimer=setTimeout(()=>void refreshCloud(),4500);}
async function refreshCloud(explicit=false){
  if(!state.user||refreshing)return;refreshing=true;const userId=state.user.id;
  try{const data=await request('/api/studio/decks');if(state.user?.id!==userId)return;state.jobs=data.decks||[];if(state.view==='library'){notice('');renderLibrary();}updateBadge();const done=state.jobs.find(j=>j.id===state.pendingJob);if(done?.status==='ready'){state.pendingJob=null;if(state.view==='library')await openCloud(done.id);else toast('Your Gemini presentation is ready in My presentations.');}if(done?.status==='failed'){state.pendingJob=null;toast(done.error||'Generation did not finish. Your library has the details.',true);}if(explicit)toast('Your account library is up to date.');}
  catch(error){if(state.user?.id!==userId)return;if(error.status===401)await sessionExpired();else if(state.view==='library')notice(error.message);}
  finally{refreshing=false;schedulePoll();}
}
async function openCloud(id){
  const userId=state.user?.id;if(!userId){openAuth();return;}const epoch=++navigationEpoch;
  try{const {job}=await request('/api/studio/decks/'+id);if(state.user?.id!==userId||epoch!==navigationEpoch)return;if(job.status==='failed'){toast(job.error||'Generation did not finish. Try a revised brief manually.',true);return;}if(job.status!=='ready'||!job.deck){toast('Gemini is still creating this presentation.');schedulePoll();return;}
    const local=state.drafts.find(d=>d.cloud?.id===id&&!d.dirty);await openDeck(job.deck,{...local,localId:local?.localId,cloud:{id:job.id,version:job.version},createdAt:job.createdAt});
  }catch(error){if(state.user?.id===userId&&epoch===navigationEpoch)handleError(error);}
}
async function saveCloud(){
  if(state.saving||!editor.current)return;if(!state.user){openAuth();return;}state.saving=true;$('#saveCloud').disabled=true;
  const userId=state.user.id,localId=editor.current.localId;
  try{const current=editor.current,deck=editor.checkedDeck(),savedDeck=JSON.stringify(current.deck),data=current.cloud?await request('/api/studio/decks/'+current.cloud.id,{method:'PATCH',body:{deck,version:current.cloud.version}}):await request('/api/studio/decks',{method:'POST',body:{deck}});if(state.user?.id!==userId)return;if(editor.current?.localId===localId)editor.markSaved({id:data.job.id,version:data.job.version},savedDeck);toast('Saved to your account.');void refreshCloud();}
  catch(error){if(state.user?.id!==userId)return;if(error.status===409&&editor.current?.localId===localId){editor.showConflict();toast('The account version changed. Your device draft is preserved.',true);}else handleError(error);}
  finally{state.saving=false;$('#saveCloud').disabled=false;}
}
$('#reloadSavedDeck').addEventListener('click',()=>editor.reloadCloud());$('#saveAsCopy').addEventListener('click',()=>{editor.cloneAsDevice();void saveCloud();});
document.addEventListener('click',event=>{if(event.target.closest('[data-import]'))$('#projectFile').click();});
$('#projectFile').addEventListener('change',async event=>{const file=event.target.files[0];try{if(!file)return;if(file.size>2000000)throw new Error('Choose a LumaDeck project smaller than 2 MB.');const project=importEditableProject(JSON.parse(await file.text()));await openDeck(project.deck,{chartDrafts:project.chartDrafts});toast('Project imported. Your original file stays unchanged.');}catch(error){toast(error instanceof SyntaxError?'This file is not a valid editable project.':error.message,true);}finally{event.target.value='';}});
function renderAccount(){
  const signed=!!state.user;$('#accountText').innerHTML=signed?`${e(state.user.email?.split('@')[0]||'Your account')}<small>Private account workspace</small>`:'Sign in<small>Keep your decks together</small>';
  for(const id of ['authTabs','emailLabel','passwordLabel','authSubmit'])$('#'+id).classList.toggle('hidden',signed);
  $('#authEmail').required=!signed;$('#authPassword').required=!signed;$('#signedInAccount').classList.toggle('hidden',!signed);$('#signedInEmail').textContent=state.user?.email||'';
  $('#authTitle').textContent=signed?'Your workspace.':state.authMode==='signin'?'Welcome back.':'A place for your ideas.';
  $('#authDescription').textContent=signed?'Your presentations are saved privately to your account.':state.authMode==='signin'?'Your ideas have a place here. Sign in to keep them together.':'Create your private account to save and revisit presentations.';
  $('#authSubmit').innerHTML=state.authMode==='signin'?'Sign in <span>↗</span>':'Create account <span>↗</span>';
  $('#authPassword').autocomplete=state.authMode==='signin'?'current-password':'new-password';$('#authPassword').minLength=state.authMode==='signin'?1:10;
  $('#signInTab').classList.toggle('active',state.authMode==='signin');$('#signUpTab').classList.toggle('active',state.authMode==='signup');
}
function openAuth(){renderAccount();$('#authError').textContent='';$('#authPassword').value='';$('#authDialog').showModal();}
$('#accountButton').addEventListener('click',openAuth);$('#mobileAccount').addEventListener('click',openAuth);$('#closeAuth').addEventListener('click',()=>$('#authDialog').close());
for(const [id,mode] of [['signInTab','signin'],['signUpTab','signup']])$('#'+id).addEventListener('click',()=>{state.authMode=mode;$('#authError').textContent='';renderAccount();});
$('#authDialog').addEventListener('close',()=>{$('#authPassword').value='';$('#authError').textContent='';});
$('#authForm').addEventListener('submit',async event=>{
  event.preventDefault();if(state.user)return;const loginEpoch=++authEpoch,button=$('#authSubmit');button.disabled=true;$('#authError').textContent='';
  try{const data=await request('/api/auth-'+state.authMode,{method:'POST',body:{email:$('#authEmail').value.trim(),password:$('#authPassword').value}});if(loginEpoch!==authEpoch)return;await draftWorkspace.flush();if(loginEpoch!==authEpoch)return;state.user=normalizeUser(data.user);readDrafts();renderAccount();$('#authDialog').close();toast('Welcome to your private workspace.');void refreshCloud();}
  catch(error){$('#authError').textContent=error.message;}finally{button.disabled=false;}
});
async function clearSession(removeDrafts=false){authEpoch++;const prior=state.user?.id;clearTimeout(pollTimer);await draftWorkspace.close(!!prior&&removeDrafts);state.user=null;state.jobs=[];state.pendingJob=null;editor.clear();for(const id of ['brief','sourceText','customInstructions'])$('#'+id).value='';readDrafts();renderAccount();updateCounts();showView('library');}
async function sessionExpired(){if(state.user){await clearSession();toast('Your session ended. Sign in again to open your account.',true);}}
$('#signOut').addEventListener('click',async()=>{const button=$('#signOut');button.disabled=true;try{await request('/api/auth-signout',{method:'POST',body:{}});await clearSession(true);$('#authDialog').close();toast('Signed out. Account drafts were cleared from this device.');}catch(error){$('#authError').textContent=error.message;}finally{button.disabled=false;}});
function handleError(error){if(error.status===401)void sessionExpired();toast(error.message||'Something went wrong. Your draft is preserved.',true);}
async function serviceStatus(){
  try{const status=await request('/api/studio/health');state.configured=status.generation==='configured';state.serviceReady=status.storage==='ready';$('#serviceBadge').innerHTML=`<i></i>${state.configured?'Gemini studio is online':'Template studio is online'}`;$('#serviceBadge').classList.add('online');$('#generationNotice').innerHTML=icon('shield')+`<p>${state.configured?'Gemini is connected. Generation continues in your account when you leave this page.':'AI generation is awaiting connection. All 16 templates, slide editing and exports are available.'}</p>`;}
  catch{$('#serviceBadge').innerHTML='<i></i>Device workspace';$('#generationNotice').innerHTML=icon('shield')+'<p>The account service is temporarily unavailable. You can still edit templates and export on this device.</p>';}
  editor.setAiAvailable(state.configured&&state.serviceReady);updateCounts();
}
const media=matchMedia('(prefers-color-scheme: dark)');let appearance='system';try{appearance=localStorage.getItem('lumadeck.studio.appearance')||'system';}catch{}
function applyAppearance(){document.documentElement.dataset.appearance=appearance==='system'?(media.matches?'dark':'light'):appearance;$$('[data-appearance]').forEach(b=>b.classList.toggle('active',b.dataset.appearance===appearance));}
$$('[data-appearance]').forEach(b=>b.addEventListener('click',()=>{appearance=b.dataset.appearance;try{localStorage.setItem('lumadeck.studio.appearance',appearance);}catch{}applyAppearance();}));media.addEventListener('change',applyAppearance);
applyAppearance();hydrateIcons();selectedTemplate();renderTemplates();updateCounts();readDrafts();
void serviceStatus();
const initialAuthEpoch=authEpoch;
void request('/api/auth-session').then(async data=>{if(initialAuthEpoch!==authEpoch)return;await draftWorkspace.flush();if(initialAuthEpoch!==authEpoch)return;state.user=normalizeUser(data.user);readDrafts();renderAccount();void refreshCloud();}).catch(error=>{if(error.status!==401)$('#accountText').innerHTML='Sign in<small>Account service unavailable</small>';}).finally(()=>{state.authReady=true;});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&state.user)void refreshCloud();});
