import test from 'node:test';
import assert from 'node:assert/strict';
import {setupPieceDrag} from '../public/piece-drag.js';

function surface(){
  return {listeners:new Map(),listenerOptions:new Map(),addEventListener(type,fn,options){const handlers=this.listeners.get(type)||[];handlers.push(fn);this.listeners.set(type,handlers);this.listenerOptions.set(type,options);}};
}
function node(){
  const classes=new Set(),capture=new Set();
  return {...surface(),dataset:{},style:{opacity:''},children:[],
    classList:{add:(...names)=>names.forEach(n=>classes.add(n)),remove:(...names)=>names.forEach(n=>classes.delete(n)),toggle:(name,on)=>on?classes.add(name):classes.delete(name),contains:name=>classes.has(name)},
    append(child){this.children.push(child);child.parent=this;},remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);},
    setAttribute(){},removeAttribute(name){if(name==='data-piece-id')delete this.dataset.pieceId;},
    setPointerCapture:id=>capture.add(id),hasPointerCapture:id=>capture.has(id),releasePointerCapture:id=>capture.delete(id),
    getBoundingClientRect(){const match=this.style.transform?.match(/translate3d\(([-\d.]+)px,([-\d.]+)px/);const heldLift=this.dataset.held==='true'?(this.dataset.facingAway==='true'?4:-4):0;return {left:parseFloat(this.style.left)||Number(match?.[1]||0),top:(parseFloat(this.style.top)||Number(match?.[2]||0))+heldLift,width:40,height:40};},
    cloneNode(){return node();}
  };
}
function fixture(interact){
  const board=node(),cell=node(),target=node(),invalid=node(),token=node(),body=node(),root=node(),view=surface();
  cell.dataset={x:'6',y:'6'};target.dataset={x:'6',y:'5'};invalid.dataset={x:'2',y:'2'};
  token.dataset.pieceId='blue-rat';token.closest=selector=>selector==='.cell'?cell:token;
  for(const n of [cell,target,invalid])n.closest=()=>n;
  board.contains=n=>[cell,target,invalid,token].includes(n);
  const doc={...surface(),body,documentElement:root,defaultView:view,hit:target,elementFromPoint(){return this.hit;}};
  board.ownerDocument=doc;
  const ctx={board,cell,target,invalid,token,body,view,doc,state:{pieces:[{id:'blue-rat',owner:'blue'}]},flipped:false,allowed:true,picks:[],drops:[]};
  ctx.controller=setupPieceDrag({board,interact,getState:()=>ctx.state,isFlipped:()=>ctx.flipped,canDrag:()=>ctx.allowed,getMoves:()=>[{x:6,y:5,capture:'red-cat'}],onPick:id=>ctx.picks.push(id),onDrop:value=>ctx.drops.push(value)});
  ctx.fire=(where,type,extra={})=>{
    const event={target:token,pointerId:1,pointerType:'mouse',button:0,isPrimary:true,clientX:5,clientY:5,detail:1,prevented:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};
    for(const handler of where.listeners.get(type)||[])handler(event);return event;
  };
  ctx.down=extra=>ctx.fire(board,'pointerdown',extra);
  ctx.move=extra=>ctx.fire(view,'pointermove',{clientX:70,clientY:70,...extra});
  ctx.up=extra=>ctx.fire(view,'pointerup',{clientX:70,clientY:70,...extra});
  return ctx;
}

test('tap and tiny mouse movement leave normal click selection intact',()=>{
  const f=fixture();f.down();assert.equal(f.token.dataset.held,'true');f.move({clientX:8,clientY:7});f.up();
  assert.equal(f.token.dataset.held,undefined);
  assert.equal(f.picks.length,0);assert.equal(f.body.children.length,0);assert.equal(f.drops.length,0);
  assert.equal(f.fire(f.board,'click').prevented,false);
});
test('drag previews the same portrait, highlights legal capture and commits exactly once',()=>{
  const f=fixture();f.down();f.move();
  assert.deepEqual(f.picks,['blue-rat']);assert.equal(f.token.style.opacity,'.18');assert.equal(f.body.children.length,1);
  assert.ok(f.target.classList.contains('drag-over'));assert.ok(f.target.classList.contains('drag-over-capture'));
  f.up();assert.equal(f.drops.length,1);assert.equal(f.drops[0].id,'blue-rat');assert.equal(f.drops[0].x,6);assert.equal(f.drops[0].y,5);
  assert.equal(f.token.style.opacity,'');assert.equal(f.body.children.length,0);
  assert.equal(f.fire(f.board,'click',{detail:0}).prevented,false);
  assert.equal(f.fire(f.board,'click').prevented,true);assert.equal(f.fire(f.board,'click').prevented,false);
});
test('invalid squares and dropping outside the board never commit a move',()=>{
  for(const outside of [false,true]){
    const f=fixture();f.down();f.move();f.doc.hit=outside?null:f.invalid;f.move();
    assert.equal(f.target.classList.contains('drag-over'),false);
    if(!outside)assert.ok(f.invalid.classList.contains('drag-over-invalid'));
    f.up();assert.equal(f.drops.length,0);assert.equal(f.body.children.length,0);assert.equal(f.token.style.opacity,'');
  }
});
test('touch preview lifts above the finger and cancellation restores the original piece',()=>{
  const f=fixture();f.down({pointerType:'touch'});f.move({pointerType:'touch'});
  assert.ok(f.body.children[0].getBoundingClientRect().top<65);
  f.fire(f.view,'pointercancel');assert.equal(f.body.children.length,0);assert.equal(f.token.style.opacity,'');assert.equal(f.drops.length,0);
});
test('pieces facing the opposite player lift in the reverse direction for mouse and touch',()=>{
  for(const pointerType of ['mouse','touch']){
    const f=fixture();f.token.dataset.facingAway='true';f.down({pointerType});f.move({pointerType});
    assert.ok(f.body.children[0].getBoundingClientRect().top>65);
    f.up({pointerType});assert.equal(f.drops.length,1);assert.equal(f.body.children.length,0);
  }
});

test('crossing cells preserves the initial held offset without adding touch or selection lift',()=>{
  for(const pointerType of ['mouse','touch'])for(const facingAway of ['false','true']){
    const f=fixture();f.token.dataset.facingAway=facingAway;f.down({pointerType});
    const held=f.token.getBoundingClientRect();
    // Selection may change the source transform; the drag must retain the
    // geometry seen while holding, rather than measure the selected source.
    f.picks.push=()=>{f.token.style.transform='translate3d(0px,-20px,0)';};
    for(const [clientX,clientY,hit] of [[20,20,f.cell],[70,70,f.target],[100,120,f.invalid],[30,30,f.cell]]){
      f.doc.hit=hit;f.move({pointerType,clientX,clientY});
      const preview=f.body.children[0].getBoundingClientRect();
      assert.equal(preview.left-clientX,held.left-5);
      assert.equal(preview.top-clientY,held.top-5);
      assert.equal(preview.width,held.width);assert.equal(preview.height,held.height);
    }
    f.fire(f.view,'pointercancel');
  }
});

test('source animation between pointer-down and leaving the cell cannot shift the preview',()=>{
  const f=fixture();f.token.style.transform='translate3d(120px,240px,0)';
  f.down({clientX:140,clientY:260,pointerType:'touch'});
  const held=f.token.getBoundingClientRect();
  f.token.style.transform='translate3d(115px,250px,0)';
  f.move({clientX:190,clientY:310,pointerType:'touch'});
  const preview=f.body.children[0].getBoundingClientRect();
  assert.equal(preview.left,held.left+50);assert.equal(preview.top,held.top+50);
  f.move({clientX:250,clientY:180,pointerType:'touch'});
  assert.equal(f.body.children[0].getBoundingClientRect().left,held.left+110);
  assert.equal(f.body.children[0].getBoundingClientRect().top,held.top-80);
});
test('state changes, rotation, view changes, loss of turn, escape and extra fingers cancel stale drags',()=>{
  for(const action of [f=>{f.state={...f.state};f.controller.sync();},f=>{f.flipped=true;f.controller.sync();},f=>{f.allowed=false;f.controller.sync();},f=>f.fire(f.doc,'keydown',{key:'Escape'}),f=>f.down({pointerId:2,isPrimary:false,pointerType:'touch'}),f=>f.fire(f.view,'blur'),f=>f.fire(f.view,'resize'),f=>f.fire(f.doc,'board-view-change'),f=>f.fire(f.doc,'fullscreenchange')]){
    const f=fixture();f.down();f.move();action(f);f.up();
    assert.equal(f.drops.length,0);assert.equal(f.body.children.length,0);assert.equal(f.token.style.opacity,'');
  }
});
test('locked turns, non-primary pointers and right mouse button cannot start a drag',()=>{
  for(const options of [{allowed:false},{isPrimary:false},{button:2}]){
    const f=fixture();f.allowed=options.allowed!==false;f.down(options);f.move();f.up();assert.equal(f.picks.length,0);assert.equal(f.drops.length,0);
  }
});

function libraryInput(){
  const handlers={},interaction={stops:0,stop(){this.stops++;}};
  const api={styleCursor(){return api;},draggable(options){Object.assign(handlers,options.listeners);return api;},on(type,handler){handlers[type]=handler;return api;}};
  const interact=()=>api;interact.pointerMoveTolerance=()=>{};
  const f=fixture(interact);
  f.input=(type,extra={})=>handlers[type]({target:f.token,interaction,pointerId:9,pointerType:'touch',clientX:5,clientY:5,preventDefault(){},...extra});
  return {...f,interaction};
}

test('library touch input without mouse button previews and commits once, including outside the source',()=>{
  const f=libraryInput();f.input('down');assert.equal(f.token.dataset.held,'true');
  f.input('start',{clientX:70,clientY:70});
  assert.ok(f.target.classList.contains('drag-over'));
  assert.equal(f.picks.length,1);assert.equal(f.body.children.length,1);
  f.input('up',{clientX:70,clientY:70});assert.equal(f.drops.length,0);
  f.input('end',{clientX:70,clientY:70});f.input('end');
  assert.equal(f.drops.length,1);assert.equal(f.body.children.length,0);
  assert.equal(f.token.style.opacity,'');assert.equal(f.interaction.stops,1);
});

test('library taps retain click selection and touch cancellation never makes a move',()=>{
  const f=libraryInput();f.input('down');f.input('up');
  assert.equal(f.token.dataset.held,undefined);assert.equal(f.fire(f.board,'click').prevented,false);
  f.input('down');f.input('start',{clientX:70,clientY:70});f.input('cancel');f.input('end');
  assert.equal(f.drops.length,0);assert.equal(f.body.children.length,0);assert.equal(f.token.style.opacity,'');
});

test('a second library touch cancels a piece drag and blocks its trailing click',()=>{
  const f=libraryInput();f.input('down');f.input('start',{clientX:70,clientY:70});
  f.input('down',{pointerId:10});f.input('end');
  assert.equal(f.drops.length,0);assert.equal(f.body.children.length,0);
  assert.equal(f.token.style.opacity,'');assert.equal(f.fire(f.board,'click').prevented,true);
});

test('board blocks text selection and long-press menus without blocking ordinary taps',()=>{
  const f=fixture();assert.equal(f.fire(f.board,'selectstart').prevented,true);
  assert.equal(f.fire(f.board,'contextmenu').prevented,true);
  assert.equal(f.fire(f.board,'click').prevented,false);
});

test('board touch movement cancels native scrolling before drag threshold without blocking taps elsewhere',()=>{
  const f=fixture();
  assert.deepEqual(f.board.listenerOptions.get('touchmove'),{passive:false});
  f.down({pointerType:'touch'});
  assert.equal(f.fire(f.board,'touchmove',{cancelable:true}).prevented,true);
  assert.equal(f.picks.length,0);
  assert.equal(f.fire(f.board,'touchmove',{cancelable:false}).prevented,false);
  assert.equal(f.fire(f.doc,'touchmove',{cancelable:true}).prevented,false);
  f.up({pointerType:'touch'});
  assert.equal(f.fire(f.board,'click').prevented,false);
});
