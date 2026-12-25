import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { daily, firstDay, boardCount } from './calendar.js';
import { createGrid, sidePattern } from './grid.js';
import { indexPlaces } from './dictionary.js';
import { hintSearch } from './hints.js';
import { readEntry } from './entry.js';

const records=JSON.parse(readFileSync(new URL('./public/places.js',import.meta.url),'utf8').split(' = ').at(-1).trim().slice(0,-1));
const dictionary=indexPlaces(records);
const {names,places}=dictionary;

test('every daily puzzle has a fully familiar path using hints from any starting side',()=>{
  const signatures=new Set();
  for(let i=0;i<boardCount;i++){
    const board=daily(firstDay+i);
    const {sides}=createGrid(board.width,board.height);
    const search=hintSearch(sides,board.fixed,dictionary);
    const clues=Object.entries(board.fixed);
    assert.equal(clues.length,2);
    for(const [cell] of clues) assert.equal(sides.filter(s=>s.includes(+cell)).length,1);
    signatures.add(JSON.stringify([board.width,board.height,clues]));
    for(let start=0;start<4;start++){
      const route=Array(4).fill(null);
      for(let step=0;step<4;step++){
        const side=(start+step)%4;
        const options=search.suggestions(route,side);
        assert.ok(options.length && options.length<=5,board.id);
        assert.equal(new Set(options.map(id=>names[id])).size,options.length);
        const id=options[0];
        assert.equal(places[id][6],0,board.id);
        const mask=sidePattern(sides,board.fixed,route.map(v=>names[v]),side);
        assert.match(names[id],new RegExp('^'+mask+'$'));
        route[side]=id;
      }
      assert.equal(new Set(route.map(id=>names[id])).size,4);
    }
  }
  assert.equal(signatures.size,boardCount);
});

test('best routes can be entered in all side orders with whole names or missing letters',()=>{
  for(let day=0;day<boardCount;day++){
    const p=daily(firstDay+day);
    const {sides}=createGrid(p.width,p.height);
    function tryOrder(words){
      for(let i=0;i<4;i++){
        if(words[i]) continue;
        const mask=sidePattern(sides,p.fixed,words,i);
        const name=names[p.best[i]];
        const blanks=[...name].filter((_,j)=>mask[j]==='.').join('');
        for(const raw of [name,blanks]){
          const entry=readEntry(mask,[...mask],0,raw);
          assert.equal(entry.guess,name,p.id+' '+mask+' '+raw);
          assert.equal(entry.overflow,false);
        }
        const next=[...words];
        next[i]=name;
        tryOrder(next);
      }
    }
    tryOrder(Array(4).fill(null));
  }
});

test('a legal opening can be a dead end and changing it restores play',()=>{
  const puzzle=daily(firstDay+4);
  const {sides}=createGrid(puzzle.width,puzzle.height);
  const search=hintSearch(sides,puzzle.fixed,dictionary);
  assert.equal(search.canFinish(['country:italy',null,null,null]),false);
  assert.equal(search.canFinish(['country:ghana',null,null,null]),true);
  const options=search.suggestions(['country:italy',null,null,null],0);
  assert.ok(options.length);
  for(const id of options) assert.ok(search.canFinish([id,null,null,null]));
});
