import { createGrid } from './grid.js';

// Each number is the index of a place in places.js. Null means an empty stop.
const $ = selector => document.querySelector(selector);
const app = $('#app'), popup = $('#popup');
let sides, boardCells;
const labels = ['Top →','Right ↓','Bottom →','Left ↓'];
let puzzle;
const today = new Date();
const date = days => new Date(today.getFullYear(),today.getMonth(),today.getDate()-days);
const title = days => date(days).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
// Anchor the puzzle rotation so saved trips keep their original seeds.
const dayNumber = Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()) / 86400000;
let firstDay = dayNumber;
try {
  firstDay = Number(localStorage.getItem('voyager-dynamic-start')) || dayNumber;
  localStorage.setItem('voyager-dynamic-start', firstDay);
} catch {}
const memory = {};
let day, seeds, route, current, complete;
// Each unfinished square has one value, even if two sides share it.
let pending = {};
function read(days){
  const key = saveKey(days);
  try {
    const record=memory[key] || JSON.parse(localStorage.getItem(key));
    if(record) return record;
    // Only reuse older three-board saves when the puzzle for this date matches.
    const oldIndex=((firstDay-dayNumber+days)%3+3)%3;
    if(puzzleFor(days)===puzzles[oldIndex])
      return JSON.parse(localStorage.getItem('voyager-dynamic-'+title(days)));
  } catch {return memory[key]}
}
function saveKey(days){
  return 'voyager-dynamic-'+title(days)+'-'+sizeFor(days);
}
function save(){
  const key = saveKey(day);
  memory[key] = {route:[...route],complete,current,pending:{...pending}};
  try {localStorage.setItem(key,JSON.stringify(memory[key]))} catch {}
}
function puzzleFor(days){
  const n=puzzles.length;
  return puzzles[((firstDay-dayNumber+days)%n+n)%n];
}
function sizeFor(days){
  const {width,height}=puzzleFor(days);
  return width+' × '+height;
}
function load(days){
  day = days;
  puzzle = puzzleFor(day);
  const grid = createGrid(puzzle.width, puzzle.height);
  sides = grid.sides;
  boardCells = grid.cells;
  seeds = puzzle.fixed;
  const record = read(day);
  route = record?.route?.slice() || Array(4).fill(null);
  pending = {...record?.pending};
  complete = record?.complete || false;
  current = record?.current ?? Math.max(0,route.indexOf(null));
}
function cover(){
  load(0);
  app.innerHTML = `<div class="cover"><img src="globe.svg" alt=""><h1>Voyager</h1>
    <p>Connect four places to make<br>the longest round trip.</p>
    <button class="pill primary" id="play">${complete?'View results':(route.some(x=>x!==null)||Object.keys(pending).length)?'Resume':'Play'}</button>
    <button class="pill" id="learn">How to play</button>
    <footer><b>${title(0)}</b><br>Daily geography puzzle</footer></div>`;
  $('#play').onclick = () => openDay(0);
  $('#learn').onclick = rules;
}
function openDay(days){
  popup.close();
  load(days);
  complete ? results() : board();
}
function modal(html){
  $('dialog section').innerHTML = html;
  if(!popup.open) popup.showModal();
}
function rules(){
  modal(`<h2>How to play</h2>
  <p>Build the longest round trip with four place names. Each side is one stop.</p>
  <p><b>Spell like a crossword.</b> Read across from left to right and down from top to bottom. Share the corner letters. The two green letters stay fixed.</p>
  <p><b>Travel clockwise.</b> Top → right → bottom → left → top. All four legs count, including the flight home.</p>
  <p>Tap a square and type the place on the grid. You can type the full name or just the missing letters. Press Enter or Add place to check it. Only Hint reveals suggestions. Each spelling can appear once.</p>
  <p>Stuck? Use a hint for choices that leave a solution. Tap a filled side to change it.</p>`);
}
$('#home').onclick = cover;
$('#close').onclick = () => popup.close();
$('#yesterday').onclick = () => openDay(1);
$('#stats').onclick = () => {
  const games = puzzles.map((_,i)=>read(i));
  let streak = 0;
  for(let i=games[0]?.complete?0:1;games[i]?.complete;i++) streak++;
  modal(`<h2>Stats</h2><p>${games.filter(g=>g?.complete).length} completed · ${streak} day streak</p><small>Based on the ${puzzles.length} demo puzzles on this device.</small>`);
};
$('#more').onclick = () => {
  modal('<h2>Voyager</h2><button class="link" id="menuHelp">How to play</button><button class="link" id="note">Editor’s note</button><button class="link" id="past">All puzzles</button>');
  $('#menuHelp').onclick = rules;
  $('#note').onclick = () => modal('<h2>Editor’s note</h2><p>Can you make two opposite sides land close together on the map? That gives you four chances to cross the globe.</p><p>This demo uses a limited place list and approximate points for regions. The best route is calculated within this list.</p><small>City data from GeoNames via geonamescache. Country coordinates from Google Public Data. Map from Natural Earth via world-atlas.</small>');
  $('#past').onclick = () => {
    modal('<h2>Puzzles</h2>'+puzzles.map((_,i)=>`<button class="link">${title(i)} · ${sizeFor(i)} ${read(i)?.complete?'✓':''}</button>`).join(''));
    document.querySelectorAll('dialog .link').forEach((b,i)=>b.onclick=()=>openDay(i));
  };
};

// Great-circle distance on a spherical Earth.
function distance(a,b){
  const rad = Math.PI/180;
  const [, ,lat,lon] = places[a], [, ,y,x] = places[b];
  const h = Math.sin((lat-y)*rad/2)**2 + Math.cos(lat*rad)*Math.cos(y*rad)*Math.sin((lon-x)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
function total(trip){
  return trip.reduce((sum,a,i)=>{
    const b = trip[(i+1)%trip.length];
    return a===null || b===null ? sum : sum+distance(a,b);
  },0);
}
const km = n => Math.round(n).toLocaleString('en-US')+' km';
const clean = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
const names = places.map(p=>clean(p[0]));
// Exact lookups don't need to search the list or solve the puzzle.
const byName = new Map();
names.forEach((name,id)=>{
  if(!byName.has(name)) byName.set(name,[]);
  byName.get(name).push(id);
});
function checkName(text,trip,i){
  const name=clean(text);
  const mask=pattern(trip,i);
  if(name.length!==mask.length) return {error:'Enter a '+mask.length+'-letter place.'};
  if(!new RegExp('^'+mask+'$').test(name)) return {error:'Check the fixed and crossing letters.'};
  if(trip.some((v,j)=>i!==j && names[v]===name)) return {error:'That place is already on your route.'};
  const ids=byName.get(name);
  return ids ? {ids} : {error:'That spelling isn’t in this demo’s place list.'};
}
// Interpolate on the sphere, splitting lines at the date line.
function draw(trip,color){
  const rad=Math.PI/180;
  function vector(id){
    const y=places[id][2]*rad, x=places[id][3]*rad;
    return [Math.cos(y)*Math.cos(x),Math.cos(y)*Math.sin(x),Math.sin(y)];
  }
  let path='', dots='';
  trip.forEach((id,i)=>{
    const a=vector(id), next=trip[(i+1)%4], b=vector(next);
    const angle=distance(id,next)/6371;
    let last;
    for(let j=0;j<=80;j++){
      const t=j/80;
      const [x,y,z]=a.map((v,k)=>v*Math.sin((1-t)*angle)+b[k]*Math.sin(t*angle));
      if(angle<1e-9) break;
      const px=180+Math.atan2(y,x)/rad, py=90-Math.atan2(z,Math.hypot(x,y))/rad;
      path+=(j===0 || Math.abs(px-last)>180?'M':'L')+px.toFixed(2)+' '+py.toFixed(2);
      last=px;
    }
    dots+=`<circle cx="${180+places[id][3]}" cy="${90-places[id][2]}" r="${i?2.5:4}" fill="${color}" stroke="white" stroke-width=".8"><title>${i+1}. ${places[id][0]}</title></circle>`;
  });
  return `<path d="${path}" fill="none" stroke="${color}" stroke-width="1.4" opacity=".78"/>${dots}`;
}
function results(){
  const sample=puzzle.best, score=total(route), target=total(sample);
  const rank=score>=target?'Globetrotter':score>=.75*target?'Navigator':score>=.5*target?'Explorer':'Traveler';
  app.innerHTML=`<div class="game results"><div class="eyebrow">Your round trip</div><div class="row"><h2>${km(score)}</h2><b>${rank}</b></div>
  <p>${Math.floor(100*score/target)}% of the best route’s ${km(target)}. <button id="ranks">Ranks</button></p>
  <div class="row"><button class="tab" style="color:#1345af">Your trip</button><button class="tab" style="color:#ba3419">Best</button><button class="tab">Both</button></div>
  <svg class="map" viewBox="0 0 360 180" aria-label="World route map"></svg>
  <div class="row"><button class="pill" id="edit">Edit trip</button><button class="pill primary" id="again">Play again</button></div>
  <ol></ol></div>`;
  function show(mode){
    document.querySelectorAll('.tab').forEach((b,i)=>b.classList.toggle('active',i===mode));
    $('.map').innerHTML=(mode!==0?draw(sample,'#ba3419'):'')+(mode!==1?draw(route,'#1345af'):'');
    $('ol').innerHTML=route.map((id,i)=>{
      const trip=mode===1?sample:route;
      return `<li><div class="row"><span>${places[trip[i]][0]}<br><small>${places[trip[i]][1]}</small></span><small>${mode===2?places[sample[i]][0]+'<br>'+places[sample[i]][1]:'→ '+km(distance(trip[i],trip[(i+1)%4]))}</small></div></li>`;
    }).join('');
  }
  show(0);
  document.querySelectorAll('.tab').forEach((b,i)=>b.onclick=()=>show(i));
  $('#ranks').onclick=()=>modal('<h2>Ranks</h2><p>Compared with the best trip</p>Traveler · 0%<br>Explorer · 50%<br>Navigator · 75%<br>Globetrotter · 100%<p>The best trip is the longest valid loop in the demo list.</p>');
  $('#edit').onclick=()=>{complete=false;save();board()};
  $('#again').onclick=()=>{
    modal('<h2>Start over?</h2><p>This replaces the saved trip for this puzzle.</p><button class="pill primary" id="reset">Start over</button>');
    $('#reset').onclick=()=>{popup.close();route.fill(null);pending={};complete=false;current=0;save();board()};
  };
  window.scrollTo(0,0);
}

// Each side contributes its letters to the same set of squares.
function letters(trip){
  const grid = {...seeds};
  trip.forEach((id,i)=>{
    if(id!==null) sides[i].forEach((cell,j)=>grid[cell]=names[id][j]);
  });
  return grid;
}
function pattern(trip,i){
  const grid = letters(trip.map((id,j)=>j===i?null:id));
  return sides[i].map(cell=>grid[cell]||'.').join('');
}
const patterns=new Map();
function candidates(trip,i){
  const mask=pattern(trip,i);
  if(!patterns.has(mask)){
    const test=new RegExp('^'+mask+'$');
    const matches=[];
    names.forEach((name,id)=>{if(test.test(name)) matches.push(id)});
    patterns.set(mask,matches);
  }
  const used = trip.map((id,j)=>j===i?null:names[id]);
  return patterns.get(mask).filter(id=>!used.includes(names[id]));
}

// Hints only suggest words that can lead to a complete puzzle.
function canFinish(trip){
  const empty=[0,1,2,3].filter(i=>trip[i]===null);
  if(!empty.length) return true;
  const i=empty.sort((a,b)=>pattern(trip,a).split('.').length-pattern(trip,b).split('.').length)[0];
  return candidates(trip,i).some(id=>{
    const next=[...trip];
    next[i]=id;
    return canFinish(next);
  });
}
function board(focus=false,startCell){
  const {width:w,height:h}=puzzle;
  const count=route.filter(x=>x!==null).length;
  const grid=letters(route);
  for(const [cell,entry] of Object.entries(pending)) grid[cell] ??= entry.letter;
  const word=pattern(route,current);
  const id=route[current];
  app.innerHTML=`<div class="game playing">
    <div class="row heading"><div><h2>Voyager</h2><small>${title(day)}</small></div>
      <button id="help"><span aria-hidden="true">?</span> How to play</button></div>
    <div class="layout">
    <div class="board" role="group" aria-label="${w} by ${h} crossword" style="--w:${w};--h:${h}"><div class="center"><div class="eyebrow">Round trip</div>
      <strong>${km(total(route))}</strong><small>Travel clockwise ↻</small></div>
    ${boardCells.map(({id:cell,row,column,edges:options})=>{
      const chosen=options.includes(current);
      const side=chosen?current:options[0];
      return `<button data-cell="${cell}" data-side="${side}" style="grid-area:${row} / ${column}" class="tile ${seeds[cell]?'seed':''} ${chosen?'selected':''}" aria-label="${labels[side]} ${grid[cell]||'empty'}"><b>${(grid[cell]||'').toUpperCase()}</b></button>`;
    }).join('')}
    <input id="entry" form="guess" aria-label="${labels[current]}, ${word.length} letters. Type directly on the board" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done">
    </div>
    <div class="panel">
    <div class="row progress"><b>${count} of 4 stops</b><div class="dots" aria-hidden="true">${route.map(v=>`<i class="${v===null?'':'done'}"></i>`).join('')}</div><button id="list">View route</button></div>
    <div class="row sides">${labels.map((name,i)=>`<button data-side="${i}" aria-pressed="${i===current}" class="${i===current?'on':''}">${name}<span>${route[i]===null?sides[i].length+' letters':places[route[i]][0]}</span></button>`).join('')}</div>
    <div class="row field"><button id="clear">Clear side</button>
    <button id="hint"><svg aria-hidden="true" width="17" height="20" viewBox="0 0 18 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6 15c0-3-3.5-3.5-3.5-7.5a6.5 6.5 0 0 1 13 0C15.5 11.5 12 12 12 15ZM6.5 18h5M8 21h2"/></svg>Hint</button></div>
    
    <div id="matches" aria-live="polite"></div>
    <form class="row" id="guess"><button class="pill primary" id="add">Add place</button>
    <button type="button" class="pill" id="submit" ${count<4?'disabled':''}>Submit trip</button></form></div></div></div>`;
  $('#help').onclick=rules;
  $('#list').onclick=()=>{
    modal('<h2>Your route</h2>'+route.map((v,i)=>`<button class="link">${i+1}. ${labels[i]} &nbsp; ${v===null?'Empty':places[v][0]+' · '+places[v][1]}</button>`).join(''));
    document.querySelectorAll('dialog .link').forEach((b,i)=>b.onclick=()=>{popup.close();current=i;board(true)});
  };
  $('#submit').onclick=()=>{complete=true;save();results()};
  const input=$('#entry'), box=$('#matches');
  const cells=sides[current];
  const tiles=cells.map(cell=>$('[data-cell="'+cell+'"]'));
  const locks=[...word];
  const editable=locks.flatMap((ch,i)=>ch==='.'?[i]:[]);
  let draft=cells.map(cell=>grid[cell]||'.'), base;
  let dirty=id===null && draft.join('')!==word;
  const resume=()=>dirty ? Math.max(0,draft.indexOf('.')) : 0;
  let start=startCell ? cells.indexOf(startCell) : resume();
  let cursor;
  // Confirmed names count toward distance. Editing one turns it back into
  // individual letters until the player confirms the replacement.
  function persistDraft(){
    const confirmed=route[current];
    if(confirmed!==null && draft.join('')!==names[confirmed]){
      route[current]=null;
      $('.progress b').textContent=(count-1)+' of 4 stops';
      document.querySelectorAll('.dots i')[current].classList.remove('done');
      $('.center strong').textContent=km(total(route));
      $('.sides .on span').textContent=word.length+' letters';
    }
    dirty=route[current]===null && draft.join('')!==word;
    if(route[current]===null){
      for(const i of editable){
        const cell=cells[i];
        if(draft[i]==='.') delete pending[cell];
        else if(pending[cell]?.letter!==draft[i]) pending[cell]={letter:draft[i],side:current};
      }
    }
    save();
  }
  // A native keyboard input sits inside the board. Its letters are painted in
  // the cells so a phone keyboard, pasted text and desktop input all work.
  function paint(){
    tiles.forEach((tile,i)=>{
      const letter=draft[i]==='.'?'':draft[i].toUpperCase();
      tile.querySelector('b').textContent=letter;
      tile.classList.toggle('cursor',i===cursor);
      tile.setAttribute('aria-label',labels[current]+' letter '+(i+1)+', '+(letter||'empty')+(locks[i]!=='.'?', fixed':''));
    });
    input.style.gridArea=tiles[cursor].style.gridArea;
    $('#submit').disabled=route.includes(null) || dirty;
    $('#add').disabled=!dirty;
    $('#clear').disabled=route[current]===null && !cells.some(cell=>pending[cell]?.side===current);
  }
  function move(index){
    base=[...draft];
    input.value='';
    start=index;
    cursor=editable.find(i=>i>=start)??editable[0];
    paint();
  }
  move(start);
  document.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{
    const cell=Number(b.dataset.cell);
    let next=Number(b.dataset.side);
    const crossing=sides.findIndex((side,i)=>i!==current && side.includes(cell));
    if(next===current && crossing>=0 && input.dataset.tapped===String(cell)){
      next=crossing;
    }
    if(next!==current){
      current=next;
      board(true,cell);
      if(cell) $('#entry').dataset.tapped=String(cell);
      return;
    }
    move(cell ? cells.indexOf(cell) : resume());
    input.dataset.tapped=String(cell);
    input.focus();
  });
  function type(){
    delete input.dataset.tapped;
    const raw=clean(input.value);
    // A player resuming halfway through a side may retype the entire name.
    let pos=raw.length===word.length ? 0 : start;
    draft=[...base];
    for(const character of raw){
      while(pos<word.length && locks[pos]!=='.' && locks[pos]!==character) pos++;
      if(pos>=word.length) break;
      draft[pos++]=character;
    }
    cursor=editable.find(i=>i>=pos)??editable.at(-1);
    persistDraft();
    paint();
    resetMessage();
  }
  input.oninput=type;
  input.onkeydown=e=>{
    if(e.isComposing) return;
    if(e.key==='Escape'){board(true);return}
    if(e.key.startsWith('Arrow')){
      e.preventDefault();
      const step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
      move(editable[(editable.indexOf(cursor)+step+editable.length)%editable.length]);
    }
    if(e.key==='Backspace' && !input.value){
      e.preventDefault();
      const at=draft[cursor]!=='.'?cursor:editable.filter(i=>i<cursor).at(-1);
      if(at!==undefined){
        draft[at]='.';
        persistDraft();
        move(at);
        resetMessage();
      }
    }
  };
  $('#clear').onclick=()=>{
    route[current]=null;
    for(const cell of cells) if(pending[cell]?.side===current) delete pending[cell];
    save();
    board(true);
  };
  function enter(v){
    route[current]=v;
    for(const cell of cells) delete pending[cell];
    for(let step=1;step<=4;step++){
      const next=(current+step)%4;
      if(route[next]===null){current=next;break}
    }
    save();
    board(route.includes(null));
  }
  function resetMessage(){
    box.textContent=dirty?'Press Enter or tap Add place to check.':route[current]===null?
      'Tap the grid and type a '+word.length+'-letter place.':places[id][0]+' · '+places[id][1];
  }

  $('#guess').onsubmit=e=>{
    e.preventDefault();
    if(!dirty) return;
    const raw=clean(input.value);
    if(raw.length>word.length){
      box.textContent='This side takes '+word.length+' letters. Use Backspace to shorten the entry.';
      return;
    }
    let guess=draft.join('');
    if(raw.length===word.length) guess=raw;
    // A missing letter can be identical to a preceding fixed letter.
    if(start===0 && raw.length===editable.length && guess.includes('.')){
      let k=0;
      guess=locks.map(ch=>ch==='.'?raw[k++]:ch).join('');
    }
    const {error,ids}=checkName(guess,route,current);
    if(error){box.textContent=error;return}
    if(ids.length===1){enter(ids[0]);return}
    // A shared spelling can refer to different locations with different scores.
    resetMessage();
    modal('<h2>Which place?</h2>'+ids.map(v=>`<button class="link">${places[v][0]} · ${places[v][1]} <small>(${places[v][2]}, ${places[v][3]})</small></button>`).join(''));
    document.querySelectorAll('dialog .link').forEach((b,j)=>b.onclick=()=>{popup.close();enter(ids[j])});
  };
  $('#hint').onclick=()=>{
    if(box.querySelector('.option')){resetMessage();return}
    const options=[];
    for(const v of candidates(route,current)){
      const next=[...route];
      next[current]=v;
      if(v!==id && canFinish(next)) options.push(v);
      if(options.length===5) break;
    }
    box.innerHTML=options.map(v=>`<button class="option">${places[v][0]}<small>${places[v][1]}</small></button>`).join('') ||
      '<p>No other solution from here. Try clearing a crossing word.</p>';
    box.querySelectorAll('.option').forEach((b,j)=>b.onclick=()=>enter(options[j]));
  };
  resetMessage();
  if(focus || matchMedia("(pointer:fine)").matches) input.focus({preventScroll:true});
}
cover();
