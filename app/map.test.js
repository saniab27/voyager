import test from 'node:test';
import assert from 'node:assert/strict';
import { legCenter, panOffset } from './map.js';

test('a selected date-line crossing stays centered within the pan limits',()=>{
  for (const [from,to,expected] of [[170,-150,-170],[-170,150,170],[-60,10,-25],[120,120,120]]) {
    assert.ok(Math.abs(legCenter([0,from],[0,to])-expected)<1e-8);
  }
});

test('repeated panning stops at the edges and reverses immediately',()=>{
  for (const direction of [-1,1]) {
    let offset=0;
    for(let n=0;n<20;n++) offset=panOffset(offset+direction*90);
    assert.equal(offset,direction*180);
    assert.equal(panOffset(offset-direction*30),direction*150);
  }
});
