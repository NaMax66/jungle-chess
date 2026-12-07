import test from 'node:test';
import assert from 'node:assert/strict';
import {createDragLog,setupErrorDiagnostics} from '../public/drag-diagnostics.js';

test('drag logs bound memory and allowlist geometry, excluding state and credentials',()=>{
  const log=createDragLog(2);
  for(let i=0;i<3;i++)log.record({type:'move',pointer:'touch',x:i,y:NaN,left:1.2345,token:'private-seat',url:'https://example.com/?room=private',state:{},error:'secret'});
  const snapshot=log.snapshot();assert.equal(snapshot.length,2);assert.equal(snapshot[0].x,1);
  assert.equal(snapshot[0].left,1.23);assert.equal('y' in snapshot[0],false);
  assert.doesNotMatch(JSON.stringify(snapshot),/private|secret|token|state|url/);
  snapshot[0].x=900;assert.equal(log.snapshot()[0].x,1);
  log.clear();assert.deepEqual(log.snapshot(),[]);
});



test('view transitions and animation timeouts keep only explicit diagnostic flags',()=>{
  const log=createDragLog();
  log.record({type:'view-enter',expanded:true,pageFullscreen:true,nativeFullscreen:false,animating:false,room:'private'});
  log.record({type:'motion-timeout',animating:true,error:'private'});
  const entries=log.snapshot();
  assert.equal(entries[0].expanded,true);assert.equal(entries[0].pageFullscreen,true);
  assert.equal(entries[1].type,'motion-timeout');assert.equal(entries[1].animating,true);
  assert.doesNotMatch(JSON.stringify(entries),/private|room|error/);
});

test('repeated JS errors use a counter and only eight distinct locations are retained',()=>{
  const log=createDragLog();
  for(let i=0;i<1000;i++)log.recordError({kind:'error',name:'TypeError',file:'https://example.com/app.js?token=secret',line:42,column:3});
  assert.equal(log.errors().length,1);assert.equal(log.errors()[0].count,1000);
  assert.equal(log.errors()[0].file,'app.js');
  assert.doesNotMatch(JSON.stringify(log.errors()),/secret|https|signature/);
  for(let line=1;line<=9;line++)log.recordError({kind:'error',name:'Error',line});
  assert.equal(log.errors().length,8);assert.equal(log.errors()[0].line,2);
  log.clear();assert.deepEqual(log.errors(),[]);
  log.recordError({kind:'error',name:'TypeError',count:25});assert.equal(log.errors()[0].count,25);
});

test('error and rejection handlers retain a source location without exposing messages, stacks or rejected values',()=>{
  const log=createDragLog(),view=new EventTarget();setupErrorDiagnostics(log,view);
  const error=new TypeError('private-seat-token');
  error.stack='TypeError: private-seat-token\ncallback@https://example.com/piece-drag.js:73:9';
  const event=Object.assign(new Event('error',{cancelable:true}),{error,filename:'https://example.com/piece-drag.js?seat=private',lineno:73,colno:9});
  view.dispatchEvent(event);
  view.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason:error}));
  view.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason:{token:'private'}}));
  const entries=log.errors();
  assert.equal(entries[0].name,'TypeError');assert.equal(entries[1].file,'piece-drag.js');assert.equal(entries[1].line,73);
  assert.equal(entries[2].name,'Error');assert.equal(event.defaultPrevented,false);
  assert.doesNotMatch(JSON.stringify(entries),/private|https|stack|token|message|reason/);
});
