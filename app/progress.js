import { createGrid } from './grid.js';
import { scoreTrip } from './route.js';

export function resultFor(route,places,day,hints) {
  const score=scoreTrip(route.map(id=>places[id].slice(2,4))).total;
  return {route:[...route],day,hints,score};
}

export function finish(record,result) {
  const first=record.first??result;
  return {...record,first,route:[...first.route],hints:first.hints,pending:{},complete:true};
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
  // Older saves may contain an edited route or an unfinished replay.
  if(first) return finish({bestReplay,current:0},first);
  const complete=false;
  const route=validRoute(record.route,false) ? record.route : Array(4).fill(null);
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
  const recovery=new Set();
  const key=p=>'voyager:v1:puzzle:'+p.id;
  const fallback=(p,k)=>k+':recovery:'+p.version;
  let warning='';
  function report(message){
    if(warning===message) return;
    warning=message;
    notice(message);
  }
  const unavailable='Progress is available only in this tab.';
  function decode(raw,puzzle) {
    try { return restore(JSON.parse(raw),puzzle,places); }
    catch { return undefined; }
  }
  function read(puzzle) {
    const k=key(puzzle);
    if(memory.has(k)) return restore(memory.get(k),puzzle,places);
    try {
      const db=storage();
      const raw=db.getItem(k);
      const saved=decode(raw,puzzle);
      if(saved) return saved;
      // Leave an incompatible record intact and resume this version separately.
      const alternate=decode(db.getItem(fallback(puzzle,k)),puzzle);
      if(raw!==null || alternate){
        recovery.add(k);
        if(!alternate) report('The previous save could not be read. New progress will be stored separately.');
      }
      return alternate;
    } catch {
      report(unavailable);
    }
  }
  function write(puzzle,state) {
    const k=key(puzzle);
    // Never let an older open tab overwrite a submitted trip.
    if(read(puzzle)?.first) return true;
    const record=structuredClone({...state,schema:1,id:puzzle.id,version:puzzle.version});
    try {
      const db=storage();
      if(!recovery.has(k)){
        const raw=db.getItem(k);
        if(raw!==null && !decode(raw,puzzle)) recovery.add(k);
      }
      db.setItem(recovery.has(k)?fallback(puzzle,k):k,JSON.stringify(record));
      memory.delete(k);
      if(!memory.size) report('');
      return true;
    } catch {
      memory.set(k,record);
      report(unavailable);
      return false;
    }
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
