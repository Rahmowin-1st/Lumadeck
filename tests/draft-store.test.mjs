import test from 'node:test';
import assert from 'node:assert/strict';
import {createDraftStore,createDeviceBackup,importEditableProject,MAX_DEVICE_DRAFTS} from '../lib/draft-store.mjs';
import {createTemplateDeck} from '../lib/deck.mjs';
import {initialiseLayout} from '../lib/editor-tools.mjs';

function harness(){
  const data=new Map(),queues=new Map();let serial=0,stamp=Date.parse('2026-11-29T00:00:00Z'),full=false;
  const storage={getItem:k=>data.has(k)?data.get(k):null,setItem(k,v){if(full)throw Error('Quota exceeded');data.set(k,v);},removeItem:k=>data.delete(k)};
  const lock=(key,fn)=>{const task=(queues.get(key)||Promise.resolve()).then(fn);queues.set(key,task.catch(()=>{}));return task;};
  const make=(key='drafts')=>createDraftStore({storage,key,lock,id:()=>`revision-${++serial}`,now:()=>stamp});
  const record=(localId='one')=>({localId,deck:createTemplateDeck('studio'),chartDrafts:{},dirty:true,createdAt:new Date(stamp).toISOString(),updatedAt:new Date(stamp).toISOString()});
  return {data,storage,lock,make,record,advance(ms){stamp+=ms;},full(value){full=value;}};
}

test('a 21st draft and concurrent unrelated tab saves never evict existing presentations',async()=>{
  const h=harness();h.data.set('drafts',JSON.stringify(Array.from({length:20},(_,i)=>h.record(`legacy-${i}`))));
  const a=h.make(),b=h.make();await Promise.all([a.session({localId:'new-a'}).save(h.record('new-a')),b.session({localId:'new-b'}).save(h.record('new-b'))]);
  const ids=a.read().map(d=>d.localId);assert.equal(ids.length,22);for(let i=0;i<20;i++)assert.ok(ids.includes(`legacy-${i}`));assert.ok(ids.includes('new-a')&&ids.includes('new-b'));
});
test('two tab sessions cannot overwrite each other and their losing snapshot stays independent',async()=>{
  const h=harness(),store=h.make();await store.session({localId:'one'}).save(h.record());const base=store.visible().drafts[0],a=h.make().session(base),b=h.make().session(base),first=structuredClone(base),second=structuredClone(base);first.deck.title='First tab';second.deck.title='Second tab';
  await b.save(base);assert.equal(a.changedElsewhere(),false,'Opening a second tab without edits does not change the revision');
  const results=await Promise.allSettled([a.save(first),b.save(second)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results[1].reason.code,'CONFLICT');assert.equal(store.read()[0].deck.title,'First tab');assert.equal(second.deck.title,'Second tab');assert.ok(b.changedElsewhere());await assert.rejects(b.save(second),{code:'CONFLICT'});
  second.localId='fork';second.cloud=null;await store.session({localId:'fork'}).save(second);assert.equal(store.read().length,2);assert.equal(store.read().find(d=>d.localId==='fork').deck.title,'Second tab');
});
test('queued rapid edits use acknowledged revisions and snapshot input at submission',async()=>{
  const h=harness(),store=h.make(),session=store.session({localId:'one'}),record=h.record();const first=session.save(record);record.deck.title='Later edit';const second=session.save(record);record.deck.title='Still in memory';await Promise.all([first,second]);assert.equal(store.read()[0].deck.title,'Later edit');assert.equal(store.read()[0].recovery[0].deck.title,'A story worth sharing');
});
test('legacy drafts normalise for editing without conflicts and unreadable neighbours remain untouched',async()=>{
  const h=harness(),raw=h.record(),bad={localId:'unreadable',deck:{slides:[]},custom:'keep-me'};delete raw.deck.slides[0].motion;h.data.set('drafts',JSON.stringify([raw,bad]));const store=h.make(),view=store.visible();assert.equal(view.unreadable,1);assert.equal(view.drafts.length,1);const next=view.drafts[0];next.deck.title='Legacy edited';await store.session(view.drafts[0]).save(next);assert.deepEqual(store.read().find(d=>d.localId==='unreadable'),bad);
  h.data.set('drafts','{ broken');const before=h.data.get('drafts');await assert.rejects(store.session({localId:'new'}).save(h.record('new')),{code:'CORRUPT'});assert.equal(h.data.get('drafts'),before);
});
test('quota and draft capacity failures retain bytes and do not advance the session revision',async()=>{
  const h=harness(),store=h.make(),session=store.session({localId:'one'});await session.save(h.record());const before=h.data.get('drafts'),expected=session.revision,edit=h.record();edit.deck.title='Quota edit';h.full(true);await assert.rejects(session.save(edit),{code:'STORAGE'});assert.equal(h.data.get('drafts'),before);assert.equal(session.revision,expected);h.full(false);await session.save(edit);assert.equal(store.read()[0].deck.title,'Quota edit');
  h.data.set('full',JSON.stringify(Array.from({length:MAX_DEVICE_DRAFTS},(_,i)=>h.record(`draft-${i}`))));const capped=h.make('full'),bytes=h.data.get('full');await assert.rejects(capped.session({localId:'new'}).save(h.record('new')),{code:'CAPACITY'});assert.equal(h.data.get('full'),bytes);const old=capped.visible().drafts[0];old.deck.title='Existing still editable';await capped.session(old).save(old);assert.equal(capped.read().length,MAX_DEVICE_DRAFTS);
});
test('automatic recovery points are spaced, bounded and restoring does not touch the original',async()=>{
  const h=harness(),store=h.make(),record=h.record(),session=store.session({localId:'one'});await session.save(record);record.deck.title='Edit one';await session.save(record);record.deck.title='Edit two';await session.save(record);assert.equal(store.read()[0].recovery.length,1);assert.equal(store.read()[0].recovery[0].deck.title,'A story worth sharing');
  await session.save(record,{checkpoint:true});await session.save(record,{checkpoint:true});assert.equal(store.read()[0].recovery.length,2);
  for(let i=0;i<4;i++){h.advance(300001);record.deck.title='Later '+i;await session.save(record);}assert.equal(store.read()[0].recovery.length,3);const point=store.read()[0].recovery[0],restored={...h.record('restored'),deck:point.deck};await store.session({localId:'restored'}).save(restored);assert.equal(store.read().find(d=>d.localId==='one').deck.title,'Later 3');assert.equal(store.read().find(d=>d.localId==='restored').deck.title,'Later 2');
});
test('recovery backup retains unfinished chart text while excluding account and storage metadata',()=>{
  const h=harness(),record=h.record(),slide=record.deck.slides[0];initialiseLayout(slide,'chart');slide.title='';record.cloud={id:'private-account-deck',version:8};record.deviceRevision='private-device-revision';record.recovery=[{deck:record.deck}];record.chartDrafts={[slide.id]:{type:'line',labels:'January\nFebruary',values:'12,',error:'unfinished'}};const backup=createDeviceBackup(record),opened=importEditableProject(JSON.parse(JSON.stringify(backup)));assert.equal(opened.deck.slides[0].title,'');assert.equal(opened.chartDrafts[slide.id].values,'12,');assert.equal(backup.cloud,undefined);assert.equal(backup.deviceRevision,undefined);assert.equal(backup.recovery,undefined);assert.equal(opened.deck.slides[0].id,slide.id);assert.throws(()=>importEditableProject({...backup,version:99}),{code:'BACKUP_VERSION'});assert.equal(importEditableProject(createTemplateDeck('studio')).deck.slides.length,6);
});
test('cancelled sessions and missing browser locks cannot silently write',async()=>{
  const copied=harness(),original=copied.make().session({localId:'one'});await assert.rejects(original.save(copied.record('copy')),{code:'DRAFT_ID'});assert.equal(copied.make().read().length,0);
  const h=harness(),store=h.make(),session=store.session({localId:'one'}),pending=session.save(h.record());session.cancel();await assert.rejects(pending,{code:'CANCELLED'});assert.equal(store.read().length,0);const unsafe=createDraftStore({storage:h.storage,key:'drafts'});await assert.rejects(unsafe.session({localId:'one'}).save(h.record()),{code:'LOCK_UNAVAILABLE'});h.data.set('drafts','[]');await unsafe.clear();assert.equal(h.data.has('drafts'),false);
});
