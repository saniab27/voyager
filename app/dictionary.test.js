import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clean,indexPlaces } from './dictionary.js';
import { scoreTrip } from './route.js';

const data = name => JSON.parse(readFileSync(new URL('./public/'+name+'.js',import.meta.url),'utf8').split(' = ').at(-1).trim().slice(0,-1));
const records=data('places');
const {places,byName,matching}=indexPlaces(records);
test('versioned dictionary preserves distinct locations and normalization',()=>{
  assert.equal(records.length,19131);
  assert.equal(clean('  Sō-ka '),'soka');
  assert.ok(byName.get('paris').length>=2);
  assert.ok(byName.get('georgia').includes('us:georgia'));
  assert.ok(matching('s.a.n').includes('country:spain'));
});
test('the reference puzzle keeps its original optimum',()=>{
  const ids=data('puzzles')[0].best;
  assert.equal(Math.round(scoreTrip(ids.map(id=>places[id].slice(2,4))).total),76844);
});
