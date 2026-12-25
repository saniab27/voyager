import { ranks, standing } from './ranks.js';
import { hintSearch } from './hints.js';
import { daily, history, stats, utcDay, dateLabel, untilReset } from './calendar.js';
import { progressStore, legacyArchive, resultFor, finish } from './progress.js';
import { clean, indexPlaces } from './dictionary.js';
import { scoreTrip } from './route.js';
import { setupMap } from './map.js';
import { editableIndices, readEntry, backspaceEntry } from './entry.js';
import { createGrid, gridLetters, sidePattern, remainingDraft } from './grid.js';

const {places,names,byName,matching}=indexPlaces(records);
const $ = selector => document.querySelector(selector);
const app = $('#app'), popup = $('#popup');
const labels = ['Top →','Right ↓','Bottom →','Left ↓'];
const storage=()=>window.localStorage;
const store=progressStore(storage,places,message=>$('#storage-note').textContent=message);
const legacy=legacyArchive(storage,puzzles,records,places,store);
let sides, boardCells, puzzle, seeds, route, current, complete, activeCell, pending;
let first, hints, search;
let today=utcDay();
const title=p=>p.label??dateLabel(p.day);

function save(){
  if(puzzle.day!==utcDay()) return;
  const saved=store.write(puzzle,{route,complete,current,activeCell,pending,hints,first});
  const indicator=$('#save-status');
  if(indicator) indicator.hidden=!saved;
}
function load(selected){
  if(selected.version!==dictionaryVersion) throw new Error('Missing dictionary '+selected.version);
  today=utcDay();
  puzzle=selected;
  const grid=createGrid(puzzle.width,puzzle.height);
  sides=grid.sides;
  boardCells=grid.cells;
  seeds=puzzle.fixed;
  search=hintSearch(sides,seeds,{names,places,matching});
  const record=store.read(puzzle);
  route=record?.route??Array(4).fill(null);
  pending=record?.pending??{};
  complete=record?.complete??false;
  activeCell=record?.activeCell;
  current=record?.current??0;
  first=record?.first;
  hints=record?.hints??0;
}
function cover(){
  today=utcDay();
  load(daily(today));
  app.innerHTML = `<div class="cover"><img src="globe.svg" alt=""><h1>Voyager</h1>
    <p>${complete?'Travel back tomorrow!':'Connect four places to make<br>the longest round trip.'}</p>
    <button class="pill primary" id="play">${complete?'View results':(route.some(x=>x!==null)||Object.keys(pending).length)?'Resume':'Play'}</button>
    <button class="pill" id="learn">How to play</button>
    <footer><b>${title(puzzle)}</b><br>Daily geography puzzle<br><small id="reset-clock"></small></footer></div>`;
  $('#play').onclick = () => openDay(daily(utcDay()));
  $('#learn').onclick = rules;
  updateClock();
}
function openDay(selected){
  popup.close();
  if(selected.day!==utcDay() && !store.read(selected)?.first){
    modal(`<h2>${title(selected)}</h2><p>No trip was submitted for this puzzle. Past puzzles are closed.</p>`);
    return;
  }
  load(selected);
  complete ? results() : board(false,activeCell);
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
  <p>Stuck? Use a hint for choices that leave a solution. Tap a filled side to change it.</p>
  <p><b>One trip per day.</b> You can edit until you submit. Your score is final after submission. The next puzzle opens at midnight UTC.</p>`);
}
$('#home').onclick = cover;
$('#close').onclick = () => popup.close();
$('#yesterday').onclick = () => openDay(daily(utcDay()-1));
$('#stats').onclick = () => {
  const days=history(utcDay());
  const {completed,streak}=stats(days,store.read);
  const rows=days.map(p=>{
    const record=store.read(p);
    if(!record?.first) return '';
    const {rank,percent}=standing(record.first.score,total(p.best));
    return `<li><div class="row"><b>${title(p)}</b><span class="rank-badge">${rank.name}</span></div>
      <small>${km(record.first.score)} · ${percent}% of best · ${record.first.hints} hint${record.first.hints===1?'':'s'}</small></li>`;
  }).join('');
  modal(`<h2>Stats</h2><p>${completed} completed · ${streak} day streak</p>
    <small>New puzzle every day at midnight UTC.</small><ol class="history">${rows}</ol>`);
};
$('#more').onclick = () => {
  modal('<h2>Voyager</h2><button class="link" id="menuHelp">How to play</button><button class="link" id="note">Editor’s note</button><button class="link" id="past">Past trips</button><button class="link" id="credits">Data credits</button>');
  $('#menuHelp').onclick = rules;
  $('#note').onclick = () => modal('<h2>Editor’s note</h2><p>Merry christmas Appa!</p>');
  $('#credits').onclick = () => modal('<h2>Data credits</h2><p>Regional points are approximate.</p><small>City data from <a href="https://www.geonames.org/">GeoNames</a> via geonamescache 3.0.2 (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), filtered and rounded. Country coordinates from Google Public Data. Map from Natural Earth via world-atlas.</small>');
  $('#past').onclick = () => {
    const available=[...history(utcDay()),...legacy].filter(p=>store.read(p)?.first);
    if(!available.length) return modal('<h2>Past trips</h2><p>Your submitted trips will appear here.</p>');
    modal('<h2>Past trips</h2>'+available.map(p=>`<button class="link">${title(p)} · ${p.width} × ${p.height} ✓</button>`).join(''));
    document.querySelectorAll('dialog .link').forEach((b,i)=>b.onclick=()=>openDay(available[i]));
  };
};

const coordinates = trip => trip.map(id => id===null ? null : places[id].slice(2,4));
const total = trip => scoreTrip(coordinates(trip)).total;
const km = n => Math.round(n).toLocaleString('en-US')+' km';
function checkName(text,trip,i){
  const name=clean(text);
  const mask=pattern(trip,i);
  if(name.length!==mask.length) return {error:'Enter a '+mask.length+'-letter place.'};
  if(!new RegExp('^'+mask+'$').test(name)) return {error:'Check the fixed and crossing letters.'};
  if(trip.some((v,j)=>i!==j && names[v]===name)) return {error:'That place is already on your route.'};
  const ids=byName.get(name);
  return ids ? {ids} : {error:'That spelling isn’t in the place list.'};
}
function results(){
  const sample=puzzle.best;
  const trips=[route,sample].map(ids=>{
    const points=coordinates(ids);
    return {ids,points,...scoreTrip(points)};
  });
  const score=trips[0].total, target=trips[1].total;
  const {rank,percent}=standing(score,target);
  app.innerHTML=`<div class="game results"><div class="eyebrow">Your round trip</div><div class="row"><h2>${km(score)}</h2><b class="rank-badge">${rank.name}</b></div>
  <p>${percent}% of the best route’s ${km(target)}. <button id="ranks">Ranks</button></p>
  <small class="record">${title(puzzle)} · ${first.hints} hint${first.hints===1?'':'s'}</small>
  <div class="trip-layout"><div>
  <div class="row" role="group" aria-label="Routes to display"><button class="tab yours">Your trip</button><button class="tab best">Best</button><button class="tab">Both</button></div>
  <svg class="map" viewBox="0 0 360 180" role="img" tabindex="0" aria-label="World route map. Drag or use left and right arrows to pan."></svg>
  <div class="map-controls row"><small>↔ Drag to pan</small><button data-ocean="180">Center Pacific</button><button data-ocean="0">Reset view</button></div>
  </div><div class="itinerary"><small class="leg-tip">Select a leg to center it on the map.</small><div class="leg-heading"></div><ol></ol>
  ${puzzle.day===utcDay()?'<div class="return-note"><strong>Travel back tomorrow!</strong><small id="reset-clock"></small></div>':'<button class="pill" id="back-today">Today’s puzzle</button>'}
  </div></div></div>`;
  const map=setupMap($('.map'),trips[0].points,trips[1].points);
  function show(mode){
    document.querySelectorAll('.tab').forEach((b,i)=>{
      b.classList.toggle('active',i===mode);
      b.setAttribute('aria-pressed',i===mode);
    });
    map.show(mode);
    const visible=mode===2 ? [0,1] : [mode];
    $('.leg-heading').innerHTML=visible.map(n=>`<b class="${n?'best':'yours'}">${n?'Best':'Your trip'} · ${km(trips[n].total)}</b>`).join('');
    $('ol').innerHTML=route.map((_,i)=>`<li>${visible.map(n=>{
      const {ids,legs}=trips[n];
      const [name,region]=places[ids[i]];
      const next=places[ids[(i+1)%ids.length]][0];
      return `<button class="leg" data-trip="${n}" data-leg="${i}" aria-pressed="false"><b>${name}</b> <small>${region}</small><br><small>${km(legs[i])} → ${next}</small></button>`;
    }).join('')}</li>`).join('');
    document.querySelectorAll('.leg').forEach(button=>button.onclick=()=>map.focus(button));
  }
  show(0);
  document.querySelectorAll('.tab').forEach((b,i)=>b.onclick=()=>show(i));
  $('#ranks').onclick=()=>modal(`<h2>Ranks</h2><p>Percentage of the longest possible trip</p>
    ${ranks.map(r=>`<div class="row rank-step ${r===rank?'achieved':''}"><b>${r.name}${r===rank?' · You':''}</b><span>${r.minimum}%</span></div>`).join('')}`);
  if($('#back-today')) $('#back-today').onclick=()=>openDay(daily(utcDay()));
  updateClock();
  window.scrollTo(0,0);
}

function wordsFor(trip){
  return trip.map(id => id === null ? null : names[id]);
}
function pattern(trip, side){
  return sidePattern(sides, seeds, wordsFor(trip), side);
}
function board(focus=false,startCell){
  const {width:w,height:h}=puzzle;
  const count=route.filter(x=>x!==null).length;
  const grid=gridLetters(sides, seeds, wordsFor(route), pending);
  const word=pattern(route,current);
  const id=route[current];
  app.innerHTML=`<div class="game playing">
    <div class="row heading"><div><h2>Voyager</h2><small>${title(puzzle)}</small></div>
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
    <button type="button" class="pill" id="submit" ${count<4?'disabled':''}>Submit trip</button></form>
    <small id="save-status" hidden>Progress saved in this browser</small></div></div></div>`;
  $('#help').onclick=rules;
  $('#list').onclick=()=>{
    modal('<h2>Your route</h2>'+route.map((v,i)=>`<button class="link">${i+1}. ${labels[i]} &nbsp; ${v===null?'Empty':places[v][0]+' · '+places[v][1]}</button>`).join(''));
    document.querySelectorAll('dialog .link').forEach((b,i)=>b.onclick=()=>{popup.close();current=i;board(true)});
  };
  $('#submit').onclick=async event=>{
    event.currentTarget.disabled=true;
    const selected=puzzle;
    const result=resultFor(route,places,utcDay(),hints);
    const submit=()=>{
      if(selected!==puzzle) return;
      if(selected.day!==utcDay()){checkDay();return}
      const previous=store.read(selected);
      if(!previous?.first) store.write(selected,finish(previous??{},result));
      openDay(selected);
    };
    if(navigator.locks) await navigator.locks.request('voyager:'+selected.id,submit);
    else submit();
  };
  const input=$('#entry'), box=$('#matches');
  const cells=sides[current];
  const tiles=cells.map(cell=>$('[data-cell="'+cell+'"]'));
  const locks=[...word];
  const editable=editableIndices(word);
  let draft=cells.map(cell=>grid[cell]||'.'), base;
  let dirty=id===null && draft.join('')!==word;
  const resume=()=>dirty ? Math.max(0,draft.indexOf('.')) : 0;
  let start=cells.includes(startCell) ? cells.indexOf(startCell) : resume();
  let cursor, entry;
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
    activeCell=cells[cursor];
    save();
    $('#submit').disabled=route.includes(null) || dirty;
    $('#add').disabled=!dirty;
    $('#clear').disabled=route[current]===null && !cells.some(cell=>pending[cell]?.side===current);
  }
  function move(index){
    base=[...draft];
    input.value='';
    start=index;
    if(!editable.some(i=>i>=start)) start=0;
    entry=readEntry(word,base,start,'');
    cursor=entry.cursor;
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
    resetMessage();
    input.dataset.tapped=String(cell);
    input.focus();
  });
  function type(){
    delete input.dataset.tapped;
    entry=readEntry(word,base,start,clean(input.value));
    draft=entry.draft;
    cursor=entry.cursor;
    persistDraft();
    paint();
    resetMessage();
  }
  function backspace(event){
    if(event.isComposing || !event.cancelable) return;
    event.preventDefault();
    const change=backspaceEntry(word,draft,cursor,clean(input.value),entry);
    if(change.at===undefined){
      input.value=change.raw;
      type();
    } else {
      draft[change.at]='.';
      persistDraft();
      move(change.at);
      resetMessage();
    }
  }
  input.oninput=event=>{if(!event.isComposing) type()};
  input.oncompositionend=type;
  input.onbeforeinput=event=>{
    if(event.inputType==='deleteContentBackward') backspace(event);
  };
  input.onkeydown=e=>{
    if(e.isComposing) return;
    if(e.key==='Escape'){board(true);return}
    if(e.key.startsWith('Arrow')){
      e.preventDefault();
      const step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
      move(editable[(editable.indexOf(cursor)+step+editable.length)%editable.length]);
    }
    if(e.key==='Backspace') backspace(e);
  };
  $('#clear').onclick=()=>{
    route[current]=null;
    pending=remainingDraft(sides, pending, current);
    save();
    board(true);
  };
  function enter(v){
    const selected=current;
    route[current]=v;
    pending=remainingDraft(sides, pending, current, names[v]);
    for(let step=1;step<=4;step++){
      const next=(current+step)%4;
      if(route[next]===null){current=next;break}
    }
    save();
    board(route.includes(null));
    if(route.includes(null) && !search.canFinish(route)){
      const message=$('#matches');
      message.textContent='These places leave no way to finish. ';
      const change=document.createElement('button');
      change.textContent='Change '+places[v][0];
      change.className='change-place';
      change.onclick=()=>{current=selected;board(true)};
      message.append(change);
    }
  }
  function resetMessage(){
    if(!dirty){
      box.textContent=route[current]===null ? 'Tap the grid and type a '+word.length+'-letter place.' : places[id][0]+' · '+places[id][1];
      return;
    }
    const remaining=draft.filter(letter=>letter==='.').length;
    box.textContent=remaining ? remaining+' more letter'+(remaining===1?'':'s')+' to go.' : 'Press Enter or tap Add place to check.';
  }

  $('#guess').onsubmit=e=>{
    e.preventDefault();
    if(!dirty) return;
    const raw=clean(input.value);
    if(raw.length>word.length || (entry.overflow && raw.length<word.length)){
      box.textContent='Too many letters. Use Backspace to shorten the entry.';
      return;
    }
    const {error,ids}=checkName(entry.guess,route,current);
    if(error){box.textContent=error;return}
    if(ids.length===1){enter(ids[0]);return}
    // A shared spelling can refer to different locations with different scores.
    resetMessage();
    modal('<h2>Which place?</h2>'+ids.map(v=>`<button class="link">${places[v][0]} · ${places[v][1]} <small>(${places[v][2]}, ${places[v][3]})</small></button>`).join(''));
    document.querySelectorAll('dialog .link').forEach((b,j)=>b.onclick=()=>{popup.close();enter(ids[j])});
  };
  $('#hint').onclick=()=>{
    if(box.querySelector('.option')){resetMessage();return}
    hints++;
    save();
    const options=search.suggestions(route,current);
    box.innerHTML=options.map(v=>`<button class="option">${places[v][0]}<small>${places[v][1]}</small></button>`).join('') ||
      '<p>No other solution from here. Try clearing a crossing word.</p>';
    box.querySelectorAll('.option').forEach((b,j)=>b.onclick=()=>enter(options[j]));
  };
  resetMessage();
  if(focus || matchMedia("(pointer:fine)").matches) input.focus({preventScroll:true});
}
function updateClock(){
  const clock=$('#reset-clock');
  if(!clock) return;
  const minutes=Math.ceil(untilReset()/60000);
  clock.textContent='Next puzzle in '+Math.floor(minutes/60)+'h '+minutes%60+'m · 00:00 UTC';
}

let resetTimer;
function checkDay(){
  clearTimeout(resetTimer);
  if(today!==utcDay()){
    today=utcDay();
    popup.close();
    cover();
  }
  updateClock();
  resetTimer=setTimeout(checkDay,Math.min(untilReset(),60000));
}
window.addEventListener('storage',event=>{
  if(!event.key?.startsWith('voyager:v1:puzzle:'+puzzle.id) || complete) return;
  if(!store.read(puzzle)?.first) return;
  popup.close();
  if($('.cover')) cover();
  else openDay(puzzle);
});
window.addEventListener('pageshow',checkDay);
window.addEventListener('focus',checkDay);
document.addEventListener('visibilitychange',checkDay);
cover();
checkDay();
