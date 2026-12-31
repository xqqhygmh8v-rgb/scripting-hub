const doubleTapZoom = new WeakMap();
let readerTap, pendingTap;
function cancelReaderTap(){
  readerTap=null;
  if(pendingTap)clearTimeout(pendingTap.timer);
  pendingTap=null;
}
function toggleReaderBars(){
  if(readerScreen!=='home')setReaderScreen(readerScreen==='reader'?'reader-controls':'reader');
}
const viewport=$('#viewport');
viewport.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button')){
    cancelReaderTap();
    return;
  }
  readerTap={id:e.pointerId,x:e.clientX,y:e.clientY,time:Date.now(),target:e.target};
};
viewport.onpointermove=e=>{
  if(readerTap?.id===e.pointerId&&Math.hypot(e.clientX-readerTap.x,e.clientY-readerTap.y)>10)readerTap=null;
};
viewport.onpointercancel=cancelReaderTap;
viewport.onpointerup=e=>{
  const tap=readerTap;
  readerTap=null;
  if(!tap||tap.id!==e.pointerId||Date.now()-tap.time>=350||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)return;
  const zoom=doubleTapZoom.get(tap.target);
  if(!zoom){
    cancelReaderTap();
    toggleReaderBars();
  }else if(pendingTap?.target===tap.target){
    cancelReaderTap();
    zoom();
  }else{
    cancelReaderTap();
    pendingTap={target:tap.target,timer:setTimeout(()=>{
      pendingTap=null;
      toggleReaderBars();
    },300)};
  }
};
function zoom(w,img){let pts=new Map(),scale=1,x=0,y=0,start=null;
 const apply=()=>{x=Math.min(0,Math.max(w.clientWidth*(1-scale),x));y=Math.min(0,Math.max(w.clientHeight*(1-scale),y));img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;w.style.touchAction=scale>1?'none':'pan-y'};
 doubleTapZoom.set(img,()=>{scale=scale>1?1:2;x=scale===1?0:-w.clientWidth/2;y=scale===1?0:-w.clientHeight/2;apply()});
 w.onpointerdown=e=>{if(e.target!==img)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(scale>1||pts.size>1)w.setPointerCapture(e.pointerId);if(pts.size===1)start={x:e.clientX,y:e.clientY};};
 w.onpointermove=e=>{if(!pts.has(e.pointerId))return;const old=pts.get(e.pointerId),others=[...pts.entries()].filter(([id])=>id!==e.pointerId);
 if(others.length){const a=others[0][1],before=Math.hypot(old.x-a.x,old.y-a.y),after=Math.hypot(e.clientX-a.x,e.clientY-a.y);const next=Math.max(1,Math.min(4,scale*after/Math.max(before,1))),r=next/scale,rect=w.getBoundingClientRect(),px=(e.clientX+a.x)/2-rect.left,py=(e.clientY+a.y)/2-rect.top;x=px-(px-x)*r;y=py-(py-y)*r;scale=next;apply();e.preventDefault()}else if(scale>1){x+=e.clientX-old.x;y+=e.clientY-old.y;apply();e.preventDefault()}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});};
 w.onpointerup=e=>{const multi=pts.size>1;pts.delete(e.pointerId);if(multi){start=null;return}if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;
 if(scale===1&&state.mode==='paged'&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)run(()=>advance(dx<0?1:-1));
 start=null;};w.onpointercancel=e=>{pts.delete(e.pointerId);start=null};
}
