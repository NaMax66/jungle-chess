// interact.js normalizes touch/pen/mouse input, including Safari touch fallback.
// The engine/UI still decide whether a move is legal.
export function setupPieceDrag({board,getState,isFlipped,canDrag,getMoves,onPick,onDrop,interact,onDiagnostic=()=>{}}){
  const doc=board.ownerDocument,view=doc.defaultView;
  let gesture=null,suppressClick=false;
  function report(type,extra={}){
    if(!gesture)return;
    const rect=gesture.preview?.getBoundingClientRect()||gesture.rect;
    onDiagnostic({type,pointer:gesture.touch?'touch':gesture.pointerType,flipped:gesture.flipped,
      x:gesture.x,y:gesture.y,left:rect.left,top:rect.top,width:rect.width,height:rect.height,
      offsetX:gesture.startX-gesture.rect.left,offsetY:gesture.startY-gesture.rect.top,...extra});
  }
  function clearHover(){
    gesture?.hover?.classList.remove('drag-over','drag-over-invalid','drag-over-capture');
    if(gesture)gesture.hover=null;
  }
  function cancel(completed=false){
    if(!gesture)return;
    if(completed!==true)report('cancel');
    const old=gesture;clearHover();gesture=null;
    old.interaction?.stop();
    delete old.token.dataset.held;
    old.preview?.remove();
    if(old.active)old.token.style.opacity=old.opacity;
    board.classList.remove('is-dragging');delete board.dataset.dragOwner;
    doc.documentElement.classList.remove('dragging-piece');
    try{if(old.cell.hasPointerCapture(old.pointerId))old.cell.releasePointerCapture(old.pointerId);}catch{}
  }
  function sync(){
    if(gesture&&(getState()!==gesture.state||isFlipped()!==gesture.flipped||!canDrag(gesture.id)))cancel();
  }
  function paintHover(x,y){
    const cell=doc.elementFromPoint(x,y)?.closest('.cell');
    const target=cell&&board.contains(cell)?cell:null;
    if(gesture.hover!==target){clearHover();gesture.hover=target;}
    if(!target)return null;
    const point={x:Number(target.dataset.x),y:Number(target.dataset.y)};
    const legal=gesture.moves.find(m=>m.x===point.x&&m.y===point.y);
    target.classList.toggle('drag-over',!!legal);
    target.classList.toggle('drag-over-capture',!!legal?.capture);
    target.classList.toggle('drag-over-invalid',!legal&&target!==gesture.cell);
    return legal?point:null;
  }
  function refresh(){if(gesture?.active)paintHover(gesture.x,gesture.y);}
  function move(event,started=false){
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    sync();if(!gesture)return;
    gesture.x=event.clientX;gesture.y=event.clientY;
    if(!gesture.active){
      const threshold=gesture.touch?10:6;
      if(!started&&Math.hypot(event.clientX-gesture.startX,event.clientY-gesture.startY)<threshold)return;
      // A tap keeps the existing click-to-select behaviour. Only actual movement
      // starts a drag and suppresses its subsequent browser-generated click.
      // Freeze the held geometry at pointer-down, before moving off the source
      // or selecting it. Never remeasure an animated source at drag-start.
      const rect=gesture.rect;
      delete gesture.token.dataset.held;
      onPick(gesture.id);
      sync();if(!gesture)return;
      gesture.active=true;suppressClick=true;gesture.moves=getMoves(gesture.id);
      const preview=gesture.token.cloneNode(true);
      preview.removeAttribute('data-piece-id');preview.setAttribute('aria-hidden','true');
      preview.classList.add('piece-drag-preview');
      Object.assign(preview.style,{position:'fixed',left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`,margin:'0',opacity:'1',transition:'none',transform:'none',pointerEvents:'none'});
      doc.body.append(preview);gesture.preview=preview;
      gesture.opacity=gesture.token.style.opacity;gesture.token.style.opacity='.18';
      board.classList.add('is-dragging');board.dataset.dragOwner=gesture.owner;
      doc.documentElement.classList.add('dragging-piece');
      report('start');
    }
    event.preventDefault();
    gesture.preview.style.left=`${gesture.rect.left+event.clientX-gesture.startX}px`;
    gesture.preview.style.top=`${gesture.rect.top+event.clientY-gesture.startY}px`;
    paintHover(event.clientX,event.clientY);
    const now=Date.now();
    if(!gesture.lastReport||now-gesture.lastReport>=100){report('move');gesture.lastReport=now;}
  }
  function end(event){
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    sync();if(!gesture)return;
    if(!gesture.active){cancel();return;}
    event.preventDefault();
    const target=paintHover(event.clientX,event.clientY);
    const {id,preview}=gesture,rect=preview.getBoundingClientRect();
    gesture.x=event.clientX;gesture.y=event.clientY;
    report('drop',{legal:!!target});
    cancel(true);
    if(target)onDrop({id,...target,rect});
  }
  function down(event){
    if(gesture){if(event.pointerId!==gesture.pointerId){suppressClick=true;cancel();}return;}
    suppressClick=false;
    if(event.isPrimary===false||(event.button!=null&&event.button!==0))return;
    const token=event.target.closest('[data-piece-id]'),cell=token?.closest('.cell');
    if(!token||!cell||!board.contains(token)||!canDrag(token.dataset.pieceId))return;
    const piece=getState().pieces.find(p=>p.id===token.dataset.pieceId);
    if(!piece)return;
    gesture={id:piece.id,owner:piece.owner,token,cell,state:getState(),flipped:isFlipped(),pointerId:event.pointerId,pointerType:event.pointerType||'mouse',touch:event.pointerType==='touch',startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,active:false};
    token.dataset.held='true';
    gesture.rect=token.getBoundingClientRect();
    report('down');
    // Capture on the source cell preserves ordinary tap/click targeting.
    if(!interact)try{cell.setPointerCapture(event.pointerId);}catch{}
  }
  board.addEventListener('click',event=>{
    if(suppressClick&&event.detail!==0){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}
  },true);
  board.addEventListener('dragstart',event=>{if(event.target.closest('[data-piece-id]'))event.preventDefault();});
  // CSS handles normal selection; these also block long-press menus on iOS.
  board.addEventListener('selectstart',event=>event.preventDefault());
  board.addEventListener('contextmenu',event=>event.preventDefault());
  // Cancel Safari's native scroll gesture on its first movement, before the
  // drag threshold is reached. Do not cancel touchstart: taps still need clicks.
  // Touch events keep their original target, even after leaving the board.
  board.addEventListener('touchmove',event=>{
    if(event.cancelable)event.preventDefault();
  },{passive:false});
  board.addEventListener('lostpointercapture',event=>{if(event.pointerId===gesture?.pointerId)cancel();});
  if(interact){
    // Ignore small finger jitter so an ordinary tap still selects a piece.
    interact.pointerMoveTolerance(8);
    const dragEvent=event=>({
      pointerId:gesture?.pointerId,clientX:event.clientX,clientY:event.clientY,
      preventDefault:()=>event.preventDefault()
    });
    interact(board).styleCursor(false).draggable({
      allowFrom:'[data-piece-id]',inertia:false,autoScroll:false,
      listeners:{
        start:event=>{if(!gesture){event.interaction.stop();return;}move(dragEvent(event),true);},
        move:event=>move(dragEvent(event),true),
        end:event=>end(dragEvent(event))
      }
    }).on('down',event=>{
      down(event);
      if(gesture)gesture.interaction=event.interaction;
    }).on('up',event=>{if(gesture&&!gesture.active)end(event);})
      .on('cancel',()=>cancel());
  }else{
    // Pointer-only input also lets the gesture controller run without a browser
    // in the focused tests. The application always supplies interact.js.
    board.addEventListener('pointerdown',down);
    view.addEventListener('pointermove',move,{passive:false});
    view.addEventListener('pointerup',end,{passive:false});
    view.addEventListener('pointercancel',event=>{if(event.pointerId===gesture?.pointerId)cancel();});
  }
  view.addEventListener('blur',cancel);view.addEventListener('resize',cancel);
  view.addEventListener('scroll',cancel,{capture:true,passive:true});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)cancel();});
  doc.addEventListener('board-theme-change',cancel);
  doc.addEventListener('board-view-change',cancel);
  doc.addEventListener('fullscreenchange',cancel);
  doc.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&gesture){event.preventDefault();event.stopImmediatePropagation();cancel();}
  },true);
  return {cancel,sync,refresh};
}
