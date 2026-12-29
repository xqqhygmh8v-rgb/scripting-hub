// Only consumes internally generated FitnessWidgetStudio path data.
// This is not a general SVG/HTML parser and never evaluates source text.
export type SvgPathOp =
  | ["M" | "L", number, number]
  | ["Q", number, number, number, number]
  | ["C", number, number, number, number, number, number]
  | ["A", number, number, number, number, number, number, number, number, number]
  | ["Z"]
export type SvgPathContext = {
  moveTo(x:number,y:number):void
  lineTo(x:number,y:number):void
  quadraticCurveTo(cx:number,cy:number,x:number,y:number):void
  bezierCurveTo(x1:number,y1:number,x2:number,y2:number,x:number,y:number):void
  closePath():void
}
const TAU=Math.PI*2
const MAX_VALUE=1e7, MAX_COMPUTED=1e10, MAX_OPS=4096, MAX_TEXT=65536
const numberPattern=/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y
const counts:Record<string,number>={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0}
function fail(detail:string):never {throw new Error("Unsupported Studio SVG path: "+detail)}
function bounded(n:number,limit=MAX_COMPUTED):number {
  if(!Number.isFinite(n)||Math.abs(n)>limit) fail("number outside bounded geometry")
  return n
}
function arc(x0:number,y0:number,rx0:number,ry0:number,degrees:number,large:number,sweep:number,x:number,y:number):SvgPathOp|null {
  if(x===x0&&y===y0) return null
  let rx=Math.abs(rx0),ry=Math.abs(ry0)
  if(!rx||!ry)return ["L",x,y]
  // SVG endpoint-to-center algorithm, with mandatory radius correction.
  const phi=(degrees%360)*Math.PI/180
  const co=Math.cos(phi),si=Math.sin(phi),dx=(x0-x)/2,dy=(y0-y)/2
  const px=co*dx+si*dy,py=-si*dx+co*dy
  const stretch=Math.hypot(px/rx,py/ry)
  bounded(stretch)
  if(stretch===0) fail("arc underflow")
  if(stretch>1){rx*=stretch;ry*=stretch}
  bounded(rx);bounded(ry)
  const u=px/rx,v=py/ry
  const r2=u*u+v*v
  if(!Number.isFinite(r2)||r2<=0)fail("degenerate arc")
  const sign=large===sweep?-1:1
  const k=sign*Math.sqrt(Math.max(0,1-r2)/r2)
  const cpx=k*rx*v,cpy=-k*ry*u
  const cx=bounded(co*cpx-si*cpy+(x0+x)/2)
  const cy=bounded(si*cpx+co*cpy+(y0+y)/2)
  const ux=(px-cpx)/rx,uy=(py-cpy)/ry
  const vx=(-px-cpx)/rx,vy=(-py-cpy)/ry
  const theta=Math.atan2(uy,ux)
  let delta=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy)
  if(sweep===0&&delta>0)delta-=TAU
  if(sweep===1&&delta<0)delta+=TAU
  bounded(theta);bounded(delta)
  if(delta===0)fail("arc angle underflow")
  // Keep exact SVG endpoint as well as center representation. Relative
  // commands and bounds do not drift through rounded ellipse coordinates.
  return ["A",cx,cy,rx,ry,phi,theta,delta,x,y]
}

export function parseSvgPath(d:string):SvgPathOp[] {
  if(typeof d!=="string"||d.length>MAX_TEXT)fail("path length")
  const ops:SvgPathOp[]=[]
  let i=0,cmd="",x=0,y=0,sx=0,sy=0,last="",cx=0,cy=0,qx=0,qy=0
  let started=false
  function whitespace(){while(i<d.length&&/[\t\r\n ]/.test(d[i]))i++}
  function separator(allowComma:boolean) {
    whitespace()
    if(d[i]===",") {
      if(!allowComma)fail("unexpected comma")
      i++;whitespace()
      if(i>=d.length||d[i]===",")fail("dangling or repeated comma")
    }
  }
  function num(flag:boolean,allowComma:boolean):number {
    separator(allowComma)
    if(flag) {
      if(d[i]!=="0"&&d[i]!=="1")fail("arc flag")
      return Number(d[i++])
    }
    numberPattern.lastIndex=i
    const m=numberPattern.exec(d)
    if(!m)fail("missing numeric operand")
    i+=m[0].length
    return bounded(Number(m[0]),MAX_VALUE)
  }
  function add(step:SvgPathOp) {
    if(ops.length>=MAX_OPS)fail("too many path commands")
    ops.push(step)
  }
  // Limit all iterations, including invisible same-endpoint arc commands.
  let commands=0
  while(true) {
    whitespace()
    if(i===d.length) break
    if(++commands>MAX_OPS)fail("too many path commands")
    const explicit=/[A-Za-z]/.test(d[i])
    if(explicit)cmd=d[i++]
    if(!cmd)fail("expected command")
    const upper=cmd.toUpperCase(),arity=counts[upper]
    if(arity===undefined||!started&&upper!=="M")fail("unknown command or missing initial move")
    if(upper==="Z"){
      add(["Z"]);x=sx;y=sy;last="Z";cmd=""
      continue
    }
    const n:number[]=[]
    for(let j=0;j<arity;j++)n.push(num(upper==="A"&&(j===3||j===4),j>0||!explicit))
    const rel=cmd!==upper,ax=(v:number)=>bounded(v+(rel?x:0)),ay=(v:number)=>bounded(v+(rel?y:0))
    let px=x,py=y
    switch(upper) {
      case "M":
        px=ax(n[0]);py=ay(n[1]);add(["M",px,py]);sx=px;sy=py;started=true
        cmd=rel?"l":"L"
        break
      case "L":px=ax(n[0]);py=ay(n[1]);add(["L",px,py]);break
      case "H":px=ax(n[0]);add(["L",px,py]);break
      case "V":py=ay(n[0]);add(["L",px,py]);break
      case "C": {
        const x1=ax(n[0]),y1=ay(n[1]);cx=ax(n[2]);cy=ay(n[3]);px=ax(n[4]);py=ay(n[5])
        add(["C",x1,y1,cx,cy,px,py]);break
      }
      case "S": {
        const x1=last==="C"||last==="S"?bounded(2*x-cx):x
        const y1=last==="C"||last==="S"?bounded(2*y-cy):y
        cx=ax(n[0]);cy=ay(n[1]);px=ax(n[2]);py=ay(n[3]);add(["C",x1,y1,cx,cy,px,py]);break
      }
      case "Q":
        qx=ax(n[0]);qy=ay(n[1]);px=ax(n[2]);py=ay(n[3]);add(["Q",qx,qy,px,py]);break
      case "T":
        qx=last==="Q"||last==="T"?bounded(2*x-qx):x
        qy=last==="Q"||last==="T"?bounded(2*y-qy):y
        px=ax(n[0]);py=ay(n[1]);add(["Q",qx,qy,px,py]);break
      case "A": {
        px=ax(n[5]);py=ay(n[6])
        const op=arc(x,y,n[0],n[1],n[2],n[3],n[4],px,py)
        if(op)add(op)
        break
      }
      default:fail("unsupported command")
    }
    x=px;y=py;last=upper
  }
  return ops
}

// Appends to the current path. Caller owns beginPath(), fill()/stroke()/clip(),
// CTM and styles, which permits compound clip paths and exact inherited style.
export function appendSvgPath(c:SvgPathContext,ops:readonly SvgPathOp[]) {
  let x=0,y=0,sx=0,sy=0
  for(const op of ops)switch(op[0]){
    case "M":x=op[1];y=op[2];sx=x;sy=y;c.moveTo(x,y);break
    case "L":x=op[1];y=op[2];c.lineTo(x,y);break
    case "Q":x=op[3];y=op[4];c.quadraticCurveTo(op[1],op[2],x,y);break
    case "C":x=op[5];y=op[6];c.bezierCurveTo(op[1],op[2],op[3],op[4],x,y);break
    case "A":{
      // SwiftUI Canvas's partial ellipse commands can produce wedges/hairlines.
      // Replay the same analytic SVG ellipse as at most four cubic subarcs,
      // each <= 90 degrees, with exactly shared endpoints/tangents. The
      // standard 90-degree maximum radial error is about 0.0273% of radius;
      // shorter subarcs are more accurate. No native ellipse/arc calls remain.
      const [_,cx,cy,rx,ry,phi,start,delta,ex,ey]=op
      const a=rx*Math.cos(phi),b=-ry*Math.sin(phi)
      const d=rx*Math.sin(phi),e=ry*Math.cos(phi)
      const count=Math.ceil(Math.abs(delta)/(Math.PI/2)),step=delta/count
      const k=4/3*Math.tan(step/4)
      for(let i=0;i<count;i++){
        const t0=start+i*step,t1=start+(i+1)*step
        const cos0=Math.cos(t0),sin0=Math.sin(t0),cos1=Math.cos(t1),sin1=Math.sin(t1)
        const endX=i===count-1?ex:cx+a*cos1+b*sin1
        const endY=i===count-1?ey:cy+d*cos1+e*sin1
        const dx0=-a*sin0+b*cos0,dy0=-d*sin0+e*cos0
        const dx1=-a*sin1+b*cos1,dy1=-d*sin1+e*cos1
        c.bezierCurveTo(bounded(x+k*dx0),bounded(y+k*dy0),
          bounded(endX-k*dx1),bounded(endY-k*dy1),bounded(endX),bounded(endY))
        x=endX;y=endY
      }
      break
    }
    case "Z":x=sx;y=sy;c.closePath();break
  }
}
function quadraticAt(a:number,b:number,c:number,t:number) {const u=1-t;return u*u*a+2*u*t*b+t*t*c}
function cubicAt(a:number,b:number,c:number,d:number,t:number) {const u=1-t;return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d}
function roots(a:number,b:number,c:number) {
  const eps=Math.max(1,Math.abs(a),Math.abs(b),Math.abs(c))*1e-14
  if(Math.abs(a)<=eps)return Math.abs(b)<=eps?[]:[-c/b]
  const disc=b*b-4*a*c
  if(disc<0)return []
  if(disc===0)return [-b/(2*a)]
  const q=-.5*(b+(b<0?-1:1)*Math.sqrt(disc))
  return q===0?[-b/(2*a)]:[q/a,c/q]
}
const inside=(t:number)=>t>0&&t<1&&Number.isFinite(t)
function onArc(t:number,start:number,delta:number) {
  const distance=((delta>=0?t-start:start-t)%TAU+TAU)%TAU
  return distance<=Math.abs(delta)+1e-11||TAU-distance<1e-11
}
export type SvgPathBounds={x:number,y:number,width:number,height:number}
// Geometric bounds in the element's own coordinates (SVG objectBoundingBox).
// Strokes and outer transforms deliberately do not inflate the box.
export function svgPathBounds(ops:readonly SvgPathOp[]):SvgPathBounds {
  let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity
  let x=0,y=0,sx=0,sy=0,segments=0
  const point=(a:number,b:number)=>{
    loX=Math.min(loX,bounded(a));loY=Math.min(loY,bounded(b));hiX=Math.max(hiX,a);hiY=Math.max(hiY,b)
  }
  const segment=(a:number,b:number)=>{point(x,y);point(a,b);x=a;y=b;segments++}
  for(const op of ops)switch(op[0]){
    case "M":x=op[1];y=op[2];sx=x;sy=y;segments=0;break
    case "L":segment(op[1],op[2]);break
    case "Z":if(segments)segment(sx,sy);else{x=sx;y=sy}break
    case "Q":{
      const [_,ax,ay,bx,by]=op
      const tx=(x-ax)/(x-2*ax+bx),ty=(y-ay)/(y-2*ay+by)
      for(const t of [tx,ty])if(inside(t))point(quadraticAt(x,ax,bx,t),quadraticAt(y,ay,by,t))
      segment(bx,by);break
    }
    case "C":{
      const [_,ax,ay,bx,by,ex,ey]=op
      function margins(p:number,q:number,r:number,s:number){return roots(-p+3*q-3*r+s,2*(p-2*q+r),q-p)}
      for(const t of [...margins(x,ax,bx,ex),...margins(y,ay,by,ey)])
        if(inside(t))point(cubicAt(x,ax,bx,ex,t),cubicAt(y,ay,by,ey,t))
      segment(ex,ey);break
    }
    case "A":{
      const [_,cx,cy,rx,ry,phi,theta,delta,ex,ey]=op
      const a=rx*Math.cos(phi),b=-ry*Math.sin(phi),c=rx*Math.sin(phi),d=ry*Math.cos(phi)
      const tx=Math.atan2(b,a),ty=Math.atan2(d,c)
      for(const t of [theta,theta+delta,tx,tx+Math.PI,ty,ty+Math.PI])if(onArc(t,theta,delta))
        point(cx+a*Math.cos(t)+b*Math.sin(t),cy+c*Math.cos(t)+d*Math.sin(t))
      segment(ex,ey);break
    }
  }
  return loX===Infinity?{x:0,y:0,width:0,height:0}:{x:loX,y:loY,width:hiX-loX,height:hiY-loY}
}

