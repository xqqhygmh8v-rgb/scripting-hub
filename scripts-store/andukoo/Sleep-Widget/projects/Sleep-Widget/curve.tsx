import {Path2D,PathShape,ZStack} from "scripting"
export function curve(days:{total:number}[],w:number,h:number,tone=0){
 const vals=days.map(d=>d.total).filter(Boolean)
 const lo=Math.min(...vals)-35,hi=Math.max(...vals)+35
 const line=new Path2D(), area=new Path2D(), dots=new Path2D(), empty=new Path2D()
 const frame={width:w,height:h}
 let prev:{x:number,y:number}|undefined
 days.forEach(({total},i)=>{
   const x=w*(i+0.5)/7,y=total?5+(h-11)*(hi-total)/(hi-lo):h-5
   if(total&&prev){
     const mid=(x+prev.x)/2
     for(const p of [line,area]){
       p.move(prev)
       p.addCurve({x,y},{x:mid,y:prev.y},{x:mid,y})
     }
     area.addLine({x,y:h})
     area.addLine({x:prev.x,y:h})
     area.addLine(prev)
   }
   const p=total?dots:empty,r=total?3:2.3,b=r*0.552285
   p.move({x:x+r,y})
   p.addCurve({x,y:y+r},{x:x+r,y:y+b},{x:x+b,y:y+r})
   p.addCurve({x:x-r,y},{x:x-b,y:y+r},{x:x-r,y:y+b})
   p.addCurve({x,y:y-r},{x:x-r,y:y-b},{x:x-b,y:y-r})
   p.addCurve({x:x+r,y},{x:x+b,y:y-r},{x:x+r,y:y-b})
   prev=total?{x,y}:undefined
 })
 return <ZStack frame={frame}>
  <PathShape path={area} fill={tone===4?{light:"#EAE8FF",dark:"rgba(200,195,255,0.18)"}:tone===1?"rgba(200,195,255,0.18)":tone?"rgba(72,52,175,0.14)":"#EAE8FF"} frame={frame}/>
  <PathShape path={line} stroke={{shapeStyle:tone===4?{light:"#7168DC",dark:"#D3CCFF"}:tone===1?"#D3CCFF":tone?"#5143AF":"#7168DC",strokeStyle:{lineWidth:2}}} frame={frame}/>
  <PathShape path={empty} fill={tone===4?{light:"#D8D8E8",dark:"rgba(255,255,255,0.52)"}:tone===1?"rgba(255,255,255,0.52)":tone?"#78849D":"#D8D8E8"} frame={frame}/>
  <PathShape path={dots} fill={tone===4?{light:"#6259D9",dark:"#F4F2FF"}:tone===1?"#F4F2FF":tone?"#443495":"#6259D9"} frame={frame}/>
 </ZStack>
}
