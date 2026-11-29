import {restoreEditableDeck,restoreChartDrafts} from './editor-tools.mjs';

export const MAX_DEVICE_DRAFTS=200,MAX_RECOVERY_POINTS=3;
export class DraftError extends Error{constructor(message,code){super(message);this.code=code;}}
const copy=value=>structuredClone(value);
const content=value=>JSON.stringify({deck:value.deck,chartDrafts:value.chartDrafts||{}});
const revision=value=>value?value.deviceRevision||JSON.stringify(value):null;
export function editableSnapshot(value){
  const deck=restoreEditableDeck(value?.deck),chartDrafts=restoreChartDrafts(deck,value?.chartDrafts);
  return {deck,chartDrafts};
}
export function recoveryPoints(record){return (Array.isArray(record?.recovery)?record.recovery:[]).slice(0,MAX_RECOVERY_POINTS).flatMap(point=>{try{return [{id:String(point.id),createdAt:String(point.createdAt),label:point.label==='manual'?'manual':'automatic',...editableSnapshot(point)}];}catch{return [];}});}
export function createDeviceBackup(record){return {kind:'lumadeck-device-backup',version:1,createdAt:new Date().toISOString(),...editableSnapshot(record)};}
export function importEditableProject(value){
  if(value?.kind==='lumadeck-device-backup'){
    if(value.version!==1)throw new DraftError('This recovery backup version is not supported.','BACKUP_VERSION');
    return editableSnapshot(value);
  }
  return editableSnapshot({deck:value});
}

export function createDraftStore({storage,key,lock,now=()=>Date.now(),id=()=>crypto.randomUUID()}={}){
  function read(){
    let raw;try{raw=storage.getItem(key);}catch{throw new DraftError('Device storage is unavailable. Download a recovery backup.','STORAGE');}
    if(raw===null)return [];
    let list;try{list=JSON.parse(raw);}catch{throw new DraftError('The device library cannot be read. Existing data was kept unchanged.','CORRUPT');}
    if(!Array.isArray(list))throw new DraftError('The device library has an unknown format. Existing data was kept unchanged.','CORRUPT');
    const ids=list.filter(x=>typeof x?.localId==='string').map(x=>x.localId);
    if(new Set(ids).size!==ids.length)throw new DraftError('Duplicate device draft IDs need recovery. Existing data was kept unchanged.','CORRUPT');
    return list;
  }
  function visible(){const list=read(),drafts=[];let unreadable=0;for(const record of list){try{if(typeof record?.localId!=='string')throw Error();drafts.push({...record,...editableSnapshot(record),deviceRevision:revision(record)});}catch{unreadable++;}}return {drafts,unreadable};}
  const locked=fn=>lock?lock(key,fn):Promise.reject(new DraftError('This browser cannot safely coordinate device saves. Use a current browser, save to your account or download a recovery backup.','LOCK_UNAVAILABLE'));
  function session(initial){
    const localId=initial.localId;let expected=revision(initial.deck?initial:null),tail=Promise.resolve(),active=true,blocked=false;
    function save(record,{checkpoint=false}={}){
      const snapshot=copy(record);
      if(snapshot.localId!==localId)return Promise.reject(new DraftError('A copied presentation needs its own device save session.','DRAFT_ID'));
      const task=tail.then(()=>locked(()=>{
        if(!active)throw new DraftError('This draft is no longer open.','CANCELLED');
        if(blocked)throw new DraftError('Another tab changed this draft. Keep your edits as a new draft or reopen the saved version.','CONFLICT');
        const list=read(),previous=list.find(d=>d?.localId===localId);
        if(revision(previous)!==expected){blocked=true;throw new DraftError('Another tab changed this draft. Keep your edits as a new draft or reopen the saved version.','CONFLICT');}
        if(previous&&!checkpoint&&content(previous)===content(snapshot)&&JSON.stringify(previous.cloud||null)===JSON.stringify(snapshot.cloud||null)&&!!previous.dirty===!!snapshot.dirty)return {record:{...previous,deviceRevision:expected},drafts:visible().drafts};
        if(!previous&&list.length>=MAX_DEVICE_DRAFTS)throw new DraftError('This device has 200 drafts. Existing drafts were kept; save this presentation to your account or download a backup.','CAPACITY');
        const points=recoveryPoints(previous),stamp=now(),latest=points[0];
        const makePoint=(value,label)=>({id:id(),createdAt:new Date(stamp).toISOString(),label,...editableSnapshot(value)});
        if(checkpoint){if(!latest||content(latest)!==content(snapshot))points.unshift(makePoint(snapshot,'manual'));}
        else if(previous&&content(previous)!==content(snapshot)&&(!latest||stamp-new Date(latest.createdAt).getTime()>=300000))points.unshift(makePoint(previous,'automatic'));
        const record={...snapshot,localId,deviceRevision:id(),recovery:points.slice(0,MAX_RECOVERY_POINTS)};
        let encoded;try{encoded=JSON.stringify([record,...list.filter(d=>d?.localId!==localId)]);}catch{throw new DraftError('This draft cannot be saved on this device. Download a recovery backup.','STORAGE');}
        try{storage.setItem(key,encoded);}catch{throw new DraftError('Device storage is full or unavailable. Existing drafts were kept. Download a recovery backup.','STORAGE');}
        expected=record.deviceRevision;return {record,drafts:visible().drafts};
      }));
      tail=task.catch(()=>{});return task;
    }
    return {save,flush:()=>tail,cancel(){active=false;},get revision(){return expected;},changedElsewhere(){return revision(read().find(d=>d?.localId===localId))!==expected;}};
  }
  return {key,read,visible,session,async clear(){const remove=()=>storage.removeItem(key);return lock?locked(remove):remove();}};
}
