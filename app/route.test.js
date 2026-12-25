import test from 'node:test';
import assert from 'node:assert/strict';
import { arc, distance, scoreTrip } from './route.js';

const trip = [[40.464,-3.749],[50.474,17.334],[12.521,-69.968],[35.836,139.8]];
test('close the loop and round the sum only once', () => {
  const {legs,total} = scoreTrip(trip);
  assert.equal(Math.round(total), 35266);
  assert.equal(legs[3], distance(trip[3], trip[0]));
  assert.equal(total, legs.reduce((n,d)=>n+d,0));
  assert.equal(Math.round(scoreTrip([[0,0],[0,1],[0,2],[0,1]]).total),445);
});

test('only connected stops score, including the return leg', () => {
  assert.equal(scoreTrip([trip[0],null,trip[2],null]).total, 0);
  assert.equal(scoreTrip([trip[0],null,null,trip[3]]).total, distance(trip[3],trip[0]));
});

test('short arcs stay continuous east and west across the date line', () => {
  for (const sign of [-1,1]) {
    const a=[0,sign*179], b=[0,-sign*179];
    assert.equal(Math.round(distance(a,b)),222);
    const line=arc(a,b);
    assert.equal(Math.round(line.at(-1)[0]-line[0][0]),sign*2);
  }
});

test('identical and antipodal locations have finite distances and paths', () => {
  assert.equal(distance(trip[0],trip[0]),0);
  assert.deepEqual(arc(trip[0],trip[0]),[]);
  for (const lon of [180,179.999999]) {
    assert.equal(Math.round(distance([0,0],[0,lon])),20015);
    assert.ok(arc([0,0],[0,lon]).flat().every(Number.isFinite));
  }
});
