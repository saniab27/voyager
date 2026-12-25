import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexPlaces } from './dictionary.js';
import { daily,history,stats,utcDay,firstDay,untilReset,boardCount } from './calendar.js';
import { finish,progressStore,restore,resultFor,legacyArchive } from './progress.js';

const read = name=>JSON.parse(readFileSync(new URL('./public/'+name+'.js',import.meta.url),'utf8').split(' = ').at(-1).trim().slice(0,-1));
const records=read('places'), demos=read('puzzles');
const {places}=indexPlaces(records);
const p=daily(firstDay);
const state={schema:1,id:p.id,version:p.version,route:p.best,complete:true,
  first:resultFor(p.best,places,p.day,2),activeCell:1,current:0};

test('all scheduled boards have valid solutions, UTC dates and distinct daily save keys',()=>{
  assert.equal(utcDay(Date.parse('2026-12-20T23:59:59Z'))+1,firstDay);
  const ids=new Set();
  for(let i=0;i<boardCount*2;i++){
    const b=daily(firstDay+i);
    ids.add(b.id);
    assert.notDeepEqual([b.width,b.height],[daily(b.day+1).width,daily(b.day+1).height]);
    const game=restore({...state,id:b.id,first:null,complete:false,route:b.best},b,places);
    assert.deepEqual(game.route,b.best);
  }
  assert.equal(ids.size,boardCount*2);
});
test('late plays count once and do not extend the on-time streak',()=>{
  const days=history(firstDay+5);
  assert.deepEqual(stats(days,b=>b.day===firstDay+5?null:{first:{day:Math.max(firstDay+3,b.day)}}),
    {completed:5,streak:2});
});
test('a replay never replaces the first score or a better replay',()=>{
  const original=finish({},state.first);
  const second=finish(original,{...state.first,score:200});
  const third=finish(second,{...state.first,score:100});
  assert.deepEqual(third.first,state.first);
  assert.equal(third.bestReplay.score,200);
});
test('session fallback works when storage is blocked, corrupt or outdated',()=>{
  for(const storage of [()=>{throw Error()},()=>({getItem:()=>'{'}),()=>({getItem:()=>'{"schema":4}'})]){
    let notice='';
    const db=progressStore(storage,places,message=>notice=message);
    assert.equal(db.read(p),undefined);
    db.write(p,state);
    assert.ok(notice);
    assert.equal(db.read(p).first.score,state.first.score);
  }
});
test('invalid IDs, seed overrides and non-letter drafts cannot enter the board',()=>{
  const restored=restore({...state,route:['bad',null,null,null],complete:false,
    pending:{2:{side:0,letter:'z'},3:{side:0,letter:'<img>'},4:{side:0,letter:'b'}}},p,places);
  assert.deepEqual(restored.route,p.best);
  assert.deepEqual(restored.pending,{4:{side:0,letter:'b'}});
});
test('legacy local saves retain demo seeds and migrate numeric IDs',()=>{
  const storage={'voyager-dynamic-December 25, 2026-5 × 4':JSON.stringify({
    route:["Spain","Nysa","Aruba","Sōka"].map(name=>records.findIndex(r=>r[0]===name)),complete:true
  }),getItem(k){return this[k]??null},setItem(k,v){this[k]=v}};
  const db=progressStore(()=>storage,places,assert.fail);
  const [demo]=legacyArchive(()=>storage,demos,records,places,db);
  assert.equal(Math.round(db.read(demo).first.score),35266);
  assert.equal(db.read(daily(firstDay+4)),undefined);
});

test('midnight UTC switches once and preserves the previous day across time zones',()=>{
  const now=Date.parse('2027-02-08T23:59:59.999Z');
  assert.equal(untilReset(now),1);
  assert.equal(untilReset(now+1),86400000);
  const before=daily(utcDay(now)), after=daily(utcDay(now+1));
  assert.equal(before.id,'2027-02-08-v1-13');
  assert.equal(after.id,'2027-02-09-v2-1');
  assert.deepEqual(daily(utcDay(Date.parse('2027-02-08T16:00:00-08:00'))),after);
  assert.deepEqual(daily(utcDay(Date.parse('2027-02-09T13:00:00+13:00'))),after);
  assert.deepEqual(history(after.day)[1],before);
});
