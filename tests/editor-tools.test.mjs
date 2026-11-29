import test from 'node:test';
import assert from 'node:assert/strict';
import {createTemplateDeck,validateDeck} from '../lib/deck.mjs';
import {createTemplateKit} from '../lib/template-kit.mjs';
import {createEditHistory,initialiseLayout,parseChartValues,updateChartInput,restoreChartDrafts,chartDraftProblem,restoreEditableDeck,findDeckText,replaceDeckText,createRehearsalClock,formatElapsed} from '../lib/editor-tools.mjs';

test('rapid edits to different fields and structural actions undo separately',()=>{
  let time=0;const history=createEditHistory({now:()=>time});
  const original={title:'Original',notes:'',slides:[1]},title={...original,title:'New'},notes={...title,notes:'Notes'},added={...notes,slides:[1,2]};
  history.record(original,title,{key:'title'});time+=5;history.record(title,notes,{key:'notes'});time+=5;history.record(notes,added);
  assert.deepEqual(history.undo(added),notes);assert.deepEqual(history.undo(notes),title);assert.deepEqual(history.undo(title),original);assert.equal(history.undo(original),null);
  assert.deepEqual(history.redo(original),title);assert.deepEqual(history.redo(title),notes);assert.deepEqual(history.redo(notes),added);
});
test('typing merges only in one uninterrupted field and a new edit invalidates redo',()=>{
  let time=0;const h=createEditHistory({now:()=>time});
  h.record({t:''},{t:'a'},{key:'title'});time=100;h.record({t:'a'},{t:'ab'},{key:'title'});assert.deepEqual(h.undo({t:'ab'}),{t:''});
  assert.equal(h.canRedo,true);h.record({t:''},{t:'new'},{key:'title'});assert.equal(h.canRedo,false);assert.deepEqual(h.undo({t:'new'}),{t:''});h.clear();
  h.record({t:''},{t:'a'},{key:'title'});h.boundary();h.record({t:'a'},{t:'ab'},{key:'title'});assert.deepEqual(h.undo({t:'ab'}),{t:'a'});
  assert.equal(h.record({t:'a'},{t:'a'}),false);assert.equal(h.canRedo,true);
  h.clear();time=0;h.record({t:''},{t:'a'},{key:'title'});time=700;h.record({t:'a'},{t:'ab'},{key:'title'});assert.deepEqual(h.undo({t:'ab'}),{t:'a'});
});
test('history restores selection and pending chart input; bounded snapshots are independent',()=>{
  const h=createEditHistory({limit:2});let state={selected:0,deck:{v:0},chartDrafts:{}};
  for(let v=1;v<=3;v++){const next={selected:v,deck:{v},chartDrafts:{chart:{values:'unfinished'}}};h.record(state,next);state=next;}
  state.deck.v=100;const previous=h.undo(state);assert.equal(previous.deck.v,2);assert.equal(previous.selected,2);assert.equal(previous.chartDrafts.chart.values,'unfinished');assert.equal(h.undo(previous).deck.v,1);assert.equal(h.undo(previous),null);
});
test('layout defaults are part of the edit and do not replace existing content',()=>{
  for(const layout of ['chart','table','metrics','process','timeline','split','comparison']){
    const deck=createTemplateDeck(),slide=deck.slides[0];initialiseLayout(slide,layout);assert.equal(validateDeck(deck).slides[0].layout,layout);
    if(layout==='chart'){slide.chart.values=[1,2,3];initialiseLayout(slide,layout);assert.deepEqual(slide.chart.values,[1,2,3]);}
  }
});
test('strict chart parsing rejects empty tokens, non-decimal values and unsafe numbers',()=>{
  assert.deepEqual(parseChartValues('-2, .5, +4e2\n0'),[-2,.5,400,0]);
  for(const value of ['',',','1,,2','1,','NaN','Infinity','0x10','1e1000','1000000000000','1,2,3,4,5,6,7,8,9'])assert.throws(()=>parseChartValues(value));
});
test('incomplete chart labels/values persist across JSON reloads with the last valid preview',()=>{
  const deck=createTemplateDeck(),slide=deck.slides[0];initialiseLayout(slide,'chart');const before=structuredClone(slide.chart);
  let result=updateChartInput(slide,null,'values','-2, no');assert.deepEqual(slide.chart,before);assert.match(result.error,/numbers/);
  const stored=JSON.parse(JSON.stringify({deck,chartDrafts:{[slide.id]:result.draft}})),restored=restoreEditableDeck(stored.deck),drafts=restoreChartDrafts(restored,stored.chartDrafts);
  assert.equal(drafts[slide.id].values,'-2, no');assert.match(chartDraftProblem(restored,drafts),/^Slide 1:/);assert.equal(restored.slides[0].layout,'chart');
  result=updateChartInput(restored.slides[0],drafts[slide.id],'values','-2, 3');assert.match(result.error,/Match/);
  result=updateChartInput(restored.slides[0],result.draft,'labels','First\nSecond');assert.equal(result.draft,null);assert.deepEqual(restored.slides[0].chart.values,[-2,3]);assert.deepEqual(restored.slides[0].chart.labels,['First','Second']);
});
test('negative proportions remain pending until the user selects a valid type',()=>{
  const slide=createTemplateKit().slides.find(s=>s.layout==='chart');slide.chart.values=[-1,2,3];
  let result=updateChartInput(slide,null,'type','proportion');assert.match(result.error,/negative/);assert.equal(slide.chart.type,'bar');
  result=updateChartInput(slide,result.draft,'type','line');assert.equal(result.draft,null);assert.equal(slide.chart.type,'line');
});
test('malformed and inherited chart draft keys cannot change object prototypes',()=>{
  const deck=createTemplateDeck();initialiseLayout(deck.slides[0],'chart');deck.slides[0].id='__proto__';
  assert.deepEqual(restoreChartDrafts(deck,{}),{});
  const raw=JSON.parse('{"__proto__":{"type":"bar","labels":"A","values":"oops"}}'),drafts=restoreChartDrafts(deck,raw);
  assert.ok(Object.hasOwn(drafts,'__proto__'));assert.equal(Object.getPrototypeOf(drafts),Object.prototype);assert.match(chartDraftProblem(deck,drafts),/Slide 1:/);
  assert.deepEqual(restoreChartDrafts(deck,{'__proto__':{labels:'x'.repeat(400),values:'x',type:'bar'}}),{});
});
test('a device draft with an unfinished blank headline can reopen for correction',()=>{
  const deck=createTemplateDeck();deck.slides[2].title='';const reopened=restoreEditableDeck(deck);assert.equal(reopened.slides[2].title,'');assert.throws(()=>validateDeck(reopened),/Slide 3 needs a title/);reopened.slides[2].title='Restored';assert.equal(validateDeck(reopened).slides[2].title,'Restored');
});
test('find uses literal Unicode text with optional case, word and note matching',()=>{
  const deck=validateDeck({title:'Deck',slides:[{layout:'bullets',title:'Ta’lim ta’lim ta’limiy',bullets:['[a.b] costs $5','Привет приветик'],notes:'Notes ta’lim',sourceRefs:['https://example.com/ta’lim']}]});
  assert.equal(findDeckText(deck,'ta’lim').count,3);assert.equal(findDeckText(deck,'ta’lim',{wholeWords:true}).count,2);assert.equal(findDeckText(deck,'ta’lim',{matchCase:true}).count,2);assert.equal(findDeckText(deck,'ta’lim',{includeNotes:true}).count,4);
  assert.equal(findDeckText(deck,'[a.b]').count,1);assert.equal(findDeckText(deck,'привет',{wholeWords:true}).count,1);assert.equal(findDeckText(deck,'').count,0);assert.throws(()=>findDeckText(deck,'a'.repeat(121)),/120/);
  const replaced=replaceDeckText(deck,'[a.b]','$& $1');assert.equal(replaced.deck.slides[0].bullets[0],'$& $1 costs $5');assert.equal(deck.slides[0].bullets[0],'[a.b] costs $5');assert.deepEqual(replaced.deck.slides[0].sourceRefs,deck.slides[0].sourceRefs);
});
test('replace is atomic on length and title errors and covers all editable layout text',()=>{
  const deck=createTemplateKit(),original=JSON.stringify(deck);deck.slides[0].title='Token';deck.slides[1].title='x'.repeat(135)+'Token';
  assert.throws(()=>replaceDeckText(deck,'Token','replacement'),/140/);assert.equal(deck.slides[0].title,'Token');assert.throws(()=>replaceDeckText(deck,'Token',''),/keep a title/);
  const kit=JSON.parse(original),result=replaceDeckText(kit,'your','our',{includeNotes:true});assert.ok(result.count>15);assert.equal(validateDeck(result.deck).slides.length,14);assert.equal(JSON.stringify(kit),original);
  const chart=kit.slides.find(s=>s.layout==='chart'),updated=result.deck.slides.find(s=>s.id===chart.id);assert.deepEqual(updated.chart.values,chart.chart.values);assert.equal(updated.id,chart.id);assert.equal(result.deck.template,kit.template);
});
test('rehearsal clock survives pause/resume and reset without hidden-tab timer drift',()=>{
  let now=0;const clock=createRehearsalClock({now:()=>now});assert.equal(clock.seconds,0);clock.start();now=65000;assert.equal(clock.seconds,65);clock.pause();now=120000;assert.equal(clock.seconds,65);clock.start();now=125000;assert.equal(clock.seconds,70);clock.reset();assert.equal(clock.seconds,0);assert.equal(clock.running,true);now=126000;clock.pause();clock.reset();assert.equal(clock.seconds,0);assert.equal(clock.running,false);assert.equal(formatElapsed(65),'01:05');assert.equal(formatElapsed(6010),'100:10');assert.equal(formatElapsed(-5),'00:00');
});
