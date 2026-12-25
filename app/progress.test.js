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
test('a submitted score is final even with an unfinished replay from an older version',()=>{
  const original=finish({},state.first);
  const second=finish(original,{...state.first,score:200});
  const third=finish(second,{...state.first,score:100});
  assert.deepEqual(third.first,state.first);
  assert.equal(third.bestReplay,undefined);
  const locked=restore({...state,complete:false,route:Array(4).fill(null),pending:{4:{letter:'x',side:0}}},p,places);
  assert.equal(locked.complete,true);
  assert.deepEqual(locked.route,p.best);
  assert.deepEqual(locked.pending,{});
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
  const restored=restore({...state,first:null,route:['bad',null,null,null],complete:false,
    pending:{2:{side:0,letter:'z'},3:{side:0,letter:'<img>'},4:{side:0,letter:'b'}}},p,places);
  assert.deepEqual(restored.route,Array(4).fill(null));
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

function localDatabase(){
  const db=new Map();
  return {getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
}

test('a fresh session restores confirmed stops, draft, cursor, hints and scores',()=>{
  const db=localDatabase();
  const session=()=>progressStore(()=>db,places,()=>{});
  const draft={...state,complete:false,first:null,route:[p.best[0],null,null,null],
    current:1,activeCell:14,hints:3,pending:{14:{side:1,letter:'n'}}};
  assert.equal(session().write(p,draft),true);
  const resumed=session().read(p);
  for(const key of ['route','pending','current','activeCell','hints']) assert.deepEqual(resumed[key],draft[key]);
  assert.equal(session().read(daily(p.day+1)),undefined);
  session().write(p,finish(draft,state.first));
  session().write(p,draft);
  assert.deepEqual(session().read(p).first,state.first);
  assert.equal(session().read(p).complete,true);
});

test('recovery survives a restart without overwriting incompatible data',()=>{
  for(const raw of ['{',JSON.stringify({...state,version:'other'})]){
    const db=localDatabase(), k='voyager:v1:puzzle:'+p.id;
    db.setItem(k,raw);
    const session=()=>progressStore(()=>db,places,()=>{});
    const store=session();
    assert.equal(store.read(p),undefined);
    assert.equal(store.write(p,state),true);
    assert.deepEqual(session().read(p).first,state.first);
    assert.equal(db.getItem(k),raw);
  }
});

test('retry a failed write on the next edit and clear the storage warning',()=>{
  const db=localDatabase();
  let blocked=true,message;
  const store=progressStore(()=>{if(blocked) throw Error(); return db},places,m=>message=m);
  const draft={...state,first:null,complete:false};
  assert.equal(store.write(p,draft),false);
  assert.ok(message);
  blocked=false;
  assert.equal(store.write(p,{...draft,hints:4}),true);
  assert.equal(message,'');
  assert.equal(progressStore(()=>db,places,assert.fail).read(p).hints,4);
});
