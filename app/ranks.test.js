import test from 'node:test';
import assert from 'node:assert/strict';
import {ranks,standing} from './ranks.js';

test('six ranks cover the full range with an exact optimum at the top',()=>{
  assert.deepEqual(ranks.map(r=>r.minimum),[0,20,40,60,80,100]);
  for(const [i,rank] of ranks.entries()){
    assert.equal(standing(rank.minimum*10,1000).rank,rank);
    if(i) assert.equal(standing(rank.minimum*10-.01,1000).rank,ranks[i-1]);
  }
  assert.equal(standing(76844.44977194322,76844.44977194323).percent,100);
});
