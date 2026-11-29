import {$,escapeHtml as e,toast} from './ui.mjs';
import {createDraftStore,createDeviceBackup,recoveryPoints} from '../lib/draft-store.mjs';

export function createDraftWorkspace({getKey,getEditor,onLibrary,onOpen,onSessionCleared}){
  let binding=null,dialogPoints=[],loadError='';
  const lock=navigator.locks?.request?((key,fn)=>navigator.locks.request(key,{mode:'exclusive'},fn)):null;
  const storage={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)};
  const store=key=>createDraftStore({storage,key,lock});
  const fingerprint=record=>JSON.stringify({deck:record.deck,chartDrafts:record.chartDrafts||{}});
  function isCurrent(b){return binding===b&&getKey()===b.key&&getEditor().current===b.current;}
  function refresh(){
    if(binding&&binding.key!==getKey()){
      const previous=binding;previous.session.cancel();binding=null;
      if(previous.key.endsWith('.device')&&getEditor().current){getEditor().cloneAsDevice();}
      else getEditor().clear();
    }
    try{const result=store(getKey()).visible();loadError=result.unreadable?`${result.unreadable} unreadable draft(s) were kept in storage. Other presentations are available.`:'';onLibrary(result.drafts,loadError);}
    catch(error){loadError=error.message;onLibrary([],loadError);}
  }
  function bind(current,meta={}){
    binding?.session.cancel();const key=getKey(),device=store(key);
    binding={key,localId:current.localId,current,device,session:device.session(meta.deck?meta:{localId:current.localId}),pending:0,failed:false,backedUp:null};
    $('#deviceConflict').classList.add('hidden');return binding;
  }
  function fail(b,error){
    if(!isCurrent(b)||error.code==='CANCELLED')return;
    b.failed=true;$('#saveState').textContent=error.message;$('#saveState').classList.add('warning');
    if(error.code==='CONFLICT')$('#deviceConflict').classList.remove('hidden');
    $('#recoveryError').textContent=error.message;
  }
  async function save(current,{checkpoint=false}={}){
    if(!current)return false;if(!binding||binding.current!==current||binding.key!==getKey()||binding.localId!==current.localId)bind(current);
    const b=binding;b.pending++;$('#saveState').textContent='Saving on this device…';
    try{
      const result=await b.session.save(current,{checkpoint});if(!isCurrent(b))return false;
      b.failed=false;current.deviceRevision=result.record.deviceRevision;current.recovery=result.record.recovery;onLibrary(result.drafts,loadError);
      $('#saveState').textContent=current.dirty?'Saved on this device · Save to sync your account':current.cloud?'Saved in your account · Version '+current.cloud.version:'Saved on this device';$('#saveState').classList.remove('warning');return true;
    }catch(error){fail(b,error);return false;}finally{b.pending--;}
  }
  async function flush(){await binding?.session.flush();}
  async function prepareOpen(){
    await flush();if(binding?.failed&&binding.backedUp!==fingerprint(binding.current)){
      toast('Keep this unsaved work first: download a recovery backup or keep it as a new draft.',true);await openRecovery();return false;
    }return true;
  }
  async function openRecovery(){
    if(!getEditor().current)return;await flush();dialogPoints=[];$('#recoveryError').textContent='';
    try{const b=binding,record=store(getKey()).read().find(d=>d?.localId===getEditor().current.localId);dialogPoints=recoveryPoints(record);$('#recoveryDescription').textContent=`Up to three restore points stay in this browser. Earlier work is captured before a change, at most once every five minutes. Restoring opens a separate draft. ${b?.failed?'This tab also has unsaved changes.':''}`;}
    catch(error){$('#recoveryError').textContent=error.message;}
    $('#recoveryList').innerHTML=dialogPoints.length?dialogPoints.map((p,i)=>`<article class="recovery-point"><div><strong>${e(p.deck.title)}</strong><p>${e(new Date(p.createdAt).toLocaleString())} · ${p.label==='manual'?'Saved checkpoint':'Before edits'} · ${p.deck.slides.length} slides</p></div><button class="button button-secondary" data-restore-point="${i}">Restore as new draft</button></article>`).join(''):'<p class="field-help">No restore points yet. Save a checkpoint before a bigger change.</p>';
    if(!$('#recoveryDialog').open)$('#recoveryDialog').showModal();
  }
  async function keepCopy(){
    if(!getEditor().current)return false;await flush();const current=getEditor().current;
    current.localId=`local-${crypto.randomUUID()}`;current.cloud=null;current.dirty=true;bind(current);const ok=await save(current);
    if(ok){$('#deviceConflict').classList.add('hidden');toast('Your edits are kept as a separate device draft.');}return ok;
  }
  async function downloadBackup(){
    const current=getEditor().current;if(!current)return;
    try{const data=createDeviceBackup(current),{downloadBytes}=await import('../lib/exports.mjs');downloadBytes(new TextEncoder().encode(JSON.stringify(data,null,2)),(data.deck.title.replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,70)||'LumaDeck')+'.lumadeck-backup.json','application/json');if(binding?.current===current)binding.backedUp=fingerprint(data);toast('Recovery backup downloaded. Import it to restore unfinished chart inputs too.');}
    catch(error){$('#recoveryError').textContent=error.message;}
  }
  $('#openRecovery').addEventListener('click',()=>void openRecovery());$('#closeRecovery').addEventListener('click',()=>$('#recoveryDialog').close());
  $('#checkpointDraft').addEventListener('click',async()=>{const button=$('#checkpointDraft');button.disabled=true;try{if(await save(getEditor().current,{checkpoint:true})){await openRecovery();toast('Checkpoint saved on this device.');}}finally{button.disabled=false;}});
  $('#downloadRecovery').addEventListener('click',()=>void downloadBackup());$('#keepDeviceCopy').addEventListener('click',()=>void keepCopy());
  $('#openOtherDeviceVersion').addEventListener('click',async()=>{try{const id=getEditor().current?.localId,latest=store(getKey()).visible().drafts.find(d=>d.localId===id);if(!latest)throw Error('The other draft is no longer in this device library. Keep this tab as a new draft.');if(await keepCopy())await onOpen(latest.deck,latest,true);}catch(error){toast(error.message,true);}});
  $('#recoveryList').addEventListener('click',async event=>{const button=event.target.closest('[data-restore-point]');if(!button)return;const point=dialogPoints[Number(button.dataset.restorePoint)];if(!point)return;if(!await prepareOpen())return;$('#recoveryDialog').close();await onOpen(point.deck,{chartDrafts:point.chartDrafts,dirty:true},true);toast('Restore point opened as a new draft. The original is kept.');});
  window.addEventListener('storage',event=>{
    if(event.key!==null&&event.key!==getKey())return;
    if((event.key===null||event.newValue===null)&&!getKey().endsWith('.device')){void onSessionCleared();return;}
    try{if(binding&&binding.key===getKey()&&binding.session.changedElsewhere())fail(binding,{code:'CONFLICT',message:'Another tab changed this draft. Keep your edits as a new draft or open the saved version.'});}catch(error){if(binding)fail(binding,error);}
    refresh();
  });
  window.addEventListener('beforeunload',event=>{if(binding&&(binding.pending>0||binding.failed&&binding.backedUp!==fingerprint(binding.current))){event.preventDefault();event.returnValue='';}});
  async function close(remove=false){await flush();const key=getKey();binding?.session.cancel();binding=null;$('#recoveryDialog').close();$('#recoveryList').replaceChildren();$('#recoveryError').textContent='';dialogPoints=[];if(remove)await store(key).clear();}
  return {bind,save,refresh,flush,prepareOpen,close};
}
