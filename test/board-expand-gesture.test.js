import test from 'node:test';
import assert from 'node:assert/strict';
import {setupBoardExpandGesture} from '../public/board-expand-gesture.js';

function surface(){
  const listeners={};
  return {addEventListener(type,fn){(listeners[type]??=[]).push(fn);},fire(type,event={}){for(const fn of listeners[type]||[])fn(event);}};
}
function fixture(pointerEvents=true){
  const view=surface(),doc={...surface(),defaultView:view},token={},outside={};
  if(pointerEvents)view.PointerEvent=function(){};
  const board={...surface(),ownerDocument:doc,contains:el=>el===token,getBoundingClientRect:()=>({left:0,top:0,right:400,bottom:500})};
  const listeners={};
  const api={on(type,fn){(listeners[type]??=[]).push(fn);return api;}};
  let expanded=false,calls=0;
  setupBoardExpandGesture({board,interact:()=>api,isExpanded:()=>expanded,onExpand(){expanded=true;calls++;doc.fire('board-view-change');}});
  const emit=(type,id,x,y=200)=>{
    const event={pointerType:'touch',pointerId:id,clientX:x,clientY:y,target:token,preventDefault(){}};
    for(const fn of listeners[type]||[])fn(event);
  };
  const click=detail=>{const event={detail,prevented:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){}};board.fire('click',event);return event.prevented;};
  return {doc,view,board,outside,emit,click,get calls(){return calls;},set expanded(v){expanded=v;}};
}

test('pinch-out expands once after deliberate distance growth and suppresses trailing taps',()=>{
  const f=fixture();f.emit('down',1,100);f.emit('down',2,200);
  f.emit('move',1,90);assert.equal(f.calls,0);
  f.emit('move',2,220);assert.equal(f.calls,1);
  f.emit('move',2,250);assert.equal(f.calls,1);
  assert.equal(f.click(1),true);assert.equal(f.click(0),false);
  f.emit('down',1,100);f.emit('up',1,100);assert.equal(f.click(1),false);
});

test('one finger, pinch-in, rotation, and small relative growth do not expand',()=>{
  for(const gesture of ['single','in','rotate','small']){
    const f=fixture();f.emit('down',1,50);
    if(gesture==='single'){f.emit('move',1,100);}
    else{
      f.emit('down',2,350);
      if(gesture==='in')f.emit('move',2,300);
      if(gesture==='rotate'){f.emit('move',1,200,50);f.emit('move',2,200,350);}
      if(gesture==='small')f.emit('move',2,380);
    }
    assert.equal(f.calls,0,gesture);
  }
});

test('both fingers must start and remain inside the board, with no third finger',()=>{
  for(const invalid of ['start-outside','move-outside','third','third-outside']){
    const f=fixture();f.emit('down',1,invalid==='start-outside'?-10:100);f.emit('down',2,200);
    if(invalid==='move-outside')f.emit('move',1,-10);
    if(invalid==='third')f.emit('down',3,150);
    if(invalid==='third-outside')f.doc.fire('pointerdown',{pointerType:'touch',target:f.outside});
    f.emit('move',2,300);assert.equal(f.calls,0,invalid);
  }
});

test('expanded board ignores pinch-out; releasing outside allows the next gesture',()=>{
  const f=fixture();f.expanded=true;f.emit('down',1,100);f.emit('down',2,200);f.emit('move',2,250);assert.equal(f.calls,0);
  f.doc.fire('pointerup',{pointerId:1});f.doc.fire('pointerup',{pointerId:2});
  f.expanded=false;f.emit('down',3,100);f.emit('down',4,200);f.emit('move',4,250);assert.equal(f.calls,1);
});

test('cancel, blur, resize, view/theme changes and hidden pages discard unfinished gestures',()=>{
  for(const cancel of [f=>f.emit('cancel',1,100),f=>f.view.fire('blur'),f=>f.view.fire('resize'),f=>f.doc.fire('board-view-change'),f=>f.doc.fire('board-theme-change'),f=>{f.doc.hidden=true;f.doc.fire('visibilitychange');}]){
    const f=fixture();f.emit('down',1,100);f.emit('down',2,200);cancel(f);f.emit('move',2,300);assert.equal(f.calls,0);
  }
});

test('Safari touch fallback rejects outside fingers and releases identifiers',()=>{
  const f=fixture(false);f.emit('down',1,100);f.emit('down',2,200);
  f.doc.fire('touchstart',{target:f.outside});f.emit('move',2,250);assert.equal(f.calls,0);
  f.doc.fire('touchend',{changedTouches:[{identifier:1},{identifier:2}]});
  f.emit('down',3,100);f.emit('down',4,200);f.emit('move',4,250);assert.equal(f.calls,1);
});

test('pinch baseline uses the current first-finger position after a drag',()=>{
  const f=fixture();f.emit('down',1,50);f.emit('move',1,150);f.emit('down',2,250);
  f.emit('move',2,280);assert.equal(f.calls,1);
});
