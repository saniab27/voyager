import { createGrid } from './grid.js';
import { scoreTrip } from './route.js';

export function resultFor(route,places,day,hints) {
  const score=scoreTrip(route.map(id=>places[id].slice(2,4))).total;
  return {route:[...route],day,hints,score};
}

export function finish(record,result) {
  if (!record.first) return {...record,first:result,complete:true};
  const bestReplay = !record.bestReplay || result.score>record.bestReplay.score ? result : record.bestReplay;
  return {...record,bestReplay,complete:true};
}

const validIndex = n => Number.isInteger(n) && n>=0 && n<4;
const validCount = n => Number.isSafeInteger(n) && n>=0;

export function restore(record,puzzle,places) {
  if (!record || record.schema!==1 || record.version!==puzzle.version || record.id!==puzzle.id) return;
  const {sides}=createGrid(puzzle.width,puzzle.height);
  function validRoute(route,complete) {
    if (!Array.isArray(route) || route.length!==4) return false;
    const used = new Set(), letters = {...puzzle.fixed};
    return route.every((id,i)=>{
      if (id===null) return !complete;
      if (typeof id!=='string' || !Object.hasOwn(places,id)) return false;
      const word=places[id][5];
      if (word.length!==sides[i].length || used.has(word)) return false;
      used.add(word);
      return sides[i].every((cell,j)=>(letters[cell]??=word[j])===word[j]);
    });
  }
  function result(saved) {
    if (saved && validRoute(saved.route,true) && validCount(saved.day) && validCount(saved.hints))
      return resultFor(saved.route,places,saved.day,saved.hints);
  }
  const first=result(record.first);
  const bestReplay=first && result(record.bestReplay);
  const complete=record.complete===true && !!first;
  const route=validRoute(record.route,complete) ? record.route : first?.route ?? Array(4).fill(null);
  const current=validIndex(record.current)?record.current:0;
  const pending={};
  for (const [key,value] of Object.entries(record.pending??{})) {
    const cell=Number(key);
    if (validIndex(value?.side) && sides[value.side].includes(cell) && !puzzle.fixed[cell]
        && typeof value.letter==='string' && /^[a-z]$/.test(value.letter))
      pending[cell]={letter:value.letter,side:value.side};
  }
  return {first,bestReplay,complete,route:[...route],current,pending,
    hints:validCount(record.hints)?record.hints:0,
    activeCell:sides[current].includes(record.activeCell)?record.activeCell:undefined};
}

export function progressStore(storage,places,notice) {
  const memory=new Map();
  const key=p=>'voyager:v1:puzzle:'+p.id;
  function read(puzzle) {
    const k=key(puzzle);
    if (memory.has(k)) return restore(memory.get(k),puzzle,places);
    let raw;
    try { raw=storage().getItem(k); }
    catch { notice('Progress is available only in this tab.'); return; }
    if (raw===null) return;
    try {
      const restored=restore(JSON.parse(raw),puzzle,places);
      if (restored) return restored;
    } catch { /* Keep incompatible saves intact. */ }
    memory.set(k,null);
    notice('This save could not be read. New changes for this puzzle stay in this tab.');
  }
  function write(puzzle,state) {
    const k=key(puzzle);
    const record=structuredClone({...state,schema:1,id:puzzle.id,version:puzzle.version});
    if (!memory.has(k)) {
      try {
        storage().setItem(k,JSON.stringify(record));
        return;
      } catch { notice('Progress is available only in this tab.'); }
    }
    memory.set(k,record);
  }
  return {read,write};
}

// The original demo followed each browser's installation date. Keep those
// games in a separate archive so they cannot alter shared daily results.
export function legacyArchive(storage, demos, records, places, store) {
  const archive=[];
  try {
    const db=storage();
    const anchor=Number(db.getItem('voyager-dynamic-start'));
    for (const key of Object.keys(db)) {
      const match=/^voyager-dynamic-([A-Za-z]+ \d{1,2}, \d{4})(?:-(\d+) × (\d+))?$/.exec(key);
      if (!match) continue;
      const day=Date.parse(match[1]+' UTC')/86400000;
      if (!validCount(day)) continue;
      const demo=match[2] ? demos.find(p=>p.width===+match[2] && p.height===+match[3])
                          : demos[((anchor-day)%3+3)%3];
      if (!demo) continue;
      const puzzle={...demo,id:'legacy-'+day+'-'+demo.id,label:match[1]+' · Demo'};
      if (!store.read(puzzle)) {
        try {
          const raw=JSON.parse(db.getItem(key));
          const route=raw.route.map(id=>typeof id==='number'?records[id][4]:id);
          const first=raw.complete ? resultFor(route,places,day,0) : null;
          const state=restore({...raw,route,first,schema:1,version:demo.version,id:puzzle.id},puzzle,places);
          if (state) store.write(puzzle,state);
        } catch { continue; }
      }
      if (!archive.some(p=>p.id===puzzle.id)) archive.push(puzzle);
    }
  } catch { /* Daily play works without local storage. */ }
  return archive;
}
