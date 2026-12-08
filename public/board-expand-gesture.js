// A discrete pinch-out shortcut, not continuous board/page zoom.
export function setupBoardExpandGesture({board,interact,isExpanded,onExpand}){
  if(!interact)return;
  const starts=new Map(),points=new Map();
  let initialDistance=0,eligible=false,suppressClick=false;
  const inside=point=>{
    const r=board.getBoundingClientRect();
    return point.clientX>=r.left&&point.clientX<=r.right&&point.clientY>=r.top&&point.clientY<=r.bottom;
  };
  const reset=()=>{starts.clear();points.clear();initialDistance=0;eligible=false;};
  const control=interact(board);
  control.on('down',event=>{
    if(event.pointerType!=='touch')return;
    if(!starts.size)suppressClick=false;
    starts.set(event.pointerId,{clientX:event.clientX,clientY:event.clientY});
    points.set(event.pointerId,{clientX:event.clientX,clientY:event.clientY});
    if(starts.size>1)suppressClick=true;
    eligible=false;
    if(isExpanded()||starts.size!==2||!board.contains(event.target))return;
    const [a,b]=[...points.values()];
    initialDistance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    eligible=[...starts.values()].every(inside)&&inside(a)&&inside(b)&&initialDistance>=40;
  }).on('up',event=>{starts.delete(event.pointerId);points.delete(event.pointerId);eligible=false;})
    .on('cancel',reset)
    .on('move',event=>{
      if(!points.has(event.pointerId))return;
      points.set(event.pointerId,{clientX:event.clientX,clientY:event.clientY});
      if(!eligible||isExpanded()||points.size!==2)return;
      const [a,b]=[...points.values()];
      if(!inside(a)||!inside(b)){eligible=false;return;}
      const distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
      // Use normalized pointer events so a second finger also works after a
      // piece drag has started in a separate interact.js interaction.
      // Both a relative and an absolute threshold reject jitter and rotation.
      if(distance<initialDistance*1.18||distance-initialDistance<24)return;
      eligible=false;
      event.preventDefault();
      onExpand();
    });
  board.addEventListener('click',event=>{
    if(suppressClick&&event.detail!==0){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  const doc=board.ownerDocument;
  // End/cancel can land outside the board. Also reject an extra finger that
  // starts elsewhere on the page, including Safari's Touch Events fallback.
  const release=id=>{starts.delete(id);points.delete(id);eligible=false;};
  const outside=target=>{if(starts.size&&!board.contains(target)){eligible=false;suppressClick=true;}};
  if(doc.defaultView.PointerEvent){
    doc.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')outside(event.target);});
    doc.addEventListener('pointerup',event=>release(event.pointerId));
    doc.addEventListener('pointercancel',reset);
  }else{
    doc.addEventListener('touchstart',event=>outside(event.target),{passive:true});
    doc.addEventListener('touchend',event=>{for(const touch of event.changedTouches)release(touch.identifier);});
    doc.addEventListener('touchcancel',reset);
  }
  doc.addEventListener('board-view-change',reset);
  doc.addEventListener('board-theme-change',reset);
  doc.defaultView.addEventListener('blur',reset);
  doc.defaultView.addEventListener('resize',reset);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset();});
}
