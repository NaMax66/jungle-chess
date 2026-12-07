import test from 'node:test';
import assert from 'node:assert/strict';
import {createDragLog,diagnosticMailto} from '../public/drag-diagnostics.js';

test('drag logs bound memory and allowlist geometry, excluding state and credentials',()=>{
  const log=createDragLog(2);
  for(let i=0;i<3;i++)log.record({type:'move',pointer:'touch',x:i,y:NaN,left:1.2345,token:'private-seat',url:'https://example.com/?room=private',state:{},error:'secret'});
  const snapshot=log.snapshot();assert.equal(snapshot.length,2);assert.equal(snapshot[0].x,1);
  assert.equal(snapshot[0].left,1.23);assert.equal('y' in snapshot[0],false);
  assert.doesNotMatch(JSON.stringify(snapshot),/private|secret|token|state|url/);
  snapshot[0].x=900;assert.equal(log.snapshot()[0].x,1);
  log.clear();assert.deepEqual(log.snapshot(),[]);
});

test('email draft encodes recipient and includes only a short tail of geometry',()=>{
  const events=Array.from({length:160},(_,x)=>({type:'move',x}));
  const url=diagnosticMailto('tester+logs@example.com',{schemaVersion:1,environment:{mode:'local'},events});
  assert.ok(url.startsWith('mailto:tester%2Blogs%40example.com?'));
  const body=new URLSearchParams(url.split('?')[1]).get('body');
  assert.match(body,/"x":155/);assert.match(body,/"x":159/);assert.doesNotMatch(body,/"x":154/);
});
