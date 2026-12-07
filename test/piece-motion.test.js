import test from 'node:test';
import assert from 'node:assert/strict';
import {animatePieces} from '../public/piece-motion.js';

function fixture(t){
  const doc=new EventTarget();doc.hidden=false;
  const previousDocument=globalThis.document,previousMedia=globalThis.matchMedia;
  globalThis.document=doc;globalThis.matchMedia=()=>({matches:false});
  t.after(()=>{globalThis.document=previousDocument;globalThis.matchMedia=previousMedia;});
  let rejectFinished;
  const animation={cancelled:0,finished:new Promise((_,reject)=>{rejectFinished=reject;}),cancel(){this.cancelled++;rejectFinished(new Error('cancelled'));}};
  const piece={dataset:{pieceId:'blue-cat'},style:{removeProperty(key){if(key==='z-index')delete this.zIndex;}},getBoundingClientRect:()=>({left:40,top:20,width:40,height:40}),animate:()=>animation};
  const board={querySelectorAll:()=>[piece],getBoundingClientRect:()=>({left:0,top:0})};
  const before=new Map([['blue-cat',{rect:{left:0,top:20,width:40,height:40}}]]);
  return {doc,animation,piece,start:()=>animatePieces(board,before)};
}

test('changing board view or fullscreen releases an unfinished movement animation',async t=>{
  for(const type of ['board-view-change','fullscreenchange']){
    await t.test(type,async t=>{
      const f=fixture(t),pending=f.start();
      f.doc.dispatchEvent(new Event(type));await pending;
      assert.ok(f.animation.cancelled);assert.equal(f.piece.style.zIndex,undefined);
    });
  }
});

test('hiding the page releases a suspended movement animation',async t=>{
  const f=fixture(t),pending=f.start();
  f.doc.hidden=true;f.doc.dispatchEvent(new Event('visibilitychange'));await pending;
  assert.ok(f.animation.cancelled);assert.equal(f.piece.style.zIndex,undefined);
});

test('a browser animation that never finishes cannot permanently lock play',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture(t);let timeouts=0;f.doc.addEventListener('piece-motion-timeout',()=>timeouts++);
  const pending=f.start();t.mock.timers.tick(800);await pending;
  assert.equal(timeouts,1);assert.ok(f.animation.cancelled);assert.equal(f.piece.style.zIndex,undefined);
});
