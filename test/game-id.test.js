import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameId} from '../public/game-id.js';

test('game IDs work without randomUUID using cryptographic random bytes',()=>{
  const crypto={getRandomValues:bytes=>{bytes.set(Array.from({length:16},(_,i)=>i));return bytes;}};
  assert.equal(createGameId(crypto),'00010203-0405-4607-8809-0a0b0c0d0e0f');
});

test('native randomUUID remains the normal game ID path',()=>{
  assert.equal(createGameId({randomUUID:()=> 'native-id'}),'native-id');
});
