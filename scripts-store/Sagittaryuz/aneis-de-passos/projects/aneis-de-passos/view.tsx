import {Canvas,ZStack,Link,Rectangle,Image,Text} from "scripting"
import {metrics,metricValue,pillValue,progress,type Report,type Values} from "./activity"

import {assetsBackground} from "./background"

const backgroundColor="#1E1E1E"
let backgroundImage:UIImage|null|undefined
function marketBackground(){
  if(backgroundImage===undefined){try{backgroundImage=UIImage.fromBase64String(assetsBackground)||null}catch{backgroundImage=null}}
  return backgroundImage
}
export function drawRings(ctx:any,values:Values,cx:number,cy:number,diameter:number,showIcons:boolean,dim=false,arcLabels=false){
  const open=showIcons||arcLabels;
  const first=open?Math.PI*.75:-Math.PI/2,sweep=open?Math.PI*1.5:Math.PI*2;
  ctx.save();ctx.globalAlpha=dim?.44:1
  metrics.forEach((m,i)=>{
    const radius=diameter*(outerRadius-i*(arcLabels?.10:.126)),stroke=diameter*(arcLabels?.08:ringHalfStroke*2)
    const ratio=progress(values[m.slot],m.goal)
    ctx.lineWidth=stroke;ctx.lineCap="round";ctx.strokeStyle=m.track
    ctx.beginPath();ctx.arc(cx,cy,radius,first,first+sweep);ctx.stroke()
    if(values[m.slot]===null||(!showIcons&&ratio<=0))return
    const end=first+ratio*sweep
    ctx.strokeStyle=m.color
    if(ratio>0){ctx.beginPath();ctx.arc(cx,cy,radius,first,end);ctx.stroke()}
    const x=cx+radius*Math.cos(first),y=cy+radius*Math.sin(first)
    ctx.fillStyle=m.color;ctx.beginPath();ctx.arc(x,y,stroke/2,0,2*Math.PI);ctx.fill()
    if(showIcons){
      const side=stroke*.65
      ctx.drawImage({systemName:m.symbol,tintColor:"white"},x-side/2,y-side/2,side,side)
    }
  })
  ctx.restore()
}
const outerRadius=.434, ringHalfStroke=.053;
const ringTopExtent=outerRadius+ringHalfStroke;
const ringBottomExtent=outerRadius*Math.SQRT1_2+ringHalfStroke;
const compactExtent=outerRadius+.04;
const compactBottom=outerRadius*Math.SQRT1_2+.04;
// Same 146-point grid and fit as Popular Scripting (Ativos), with the
// first and last visible rows inset from the vertically centered content band.
export function compactLayout(w:number,h:number){
  const s=Math.max(0,Math.min(1,(w-12)/146,(h-16)/146)),scaleY=Math.max(0,(h-16)/146);
  const contentW=146*s,pad=(w-contentW)/2,top=8+5*scaleY,bottom=8+141*scaleY;
  const dayRadius=5.3*s,letterY=top+dayRadius,miniY=letterY+13.1*s,miniDiameter=11*s;
  const ringTop=miniY+miniDiameter*ringTopExtent+2.2*s;
  const diameter=Math.max(0,Math.min(contentW/(2*compactExtent),(bottom-ringTop)/(compactExtent+compactBottom)));
  const cy=ringTop+diameter*compactExtent;
  return {scale:s,pad,contentW,top,bottom,ringTop,letterY,dayRadius,miniY,miniDiameter,diameter,cy};
}
export function arcLabelPlacement(r:number,stroke:number,ratio:number,width:number){
  const start=Math.PI*.75,sweep=Math.PI*1.5,end=start+ratio*sweep;
  const cap=ratio>0?2*Math.asin(Math.min(1,stroke/(4*r))):0;
  const fit=Math.min(1,r*1.48/width),half=width*fit/(2*r),margin=stroke*.16/r;
  // Anchor the trailing edge to progress. A tiny segment cannot fit
  // the whole value, so keep it readable by using the adjacent dark track.
  const iconClear=stroke*.58/r;
  const before=end-iconClear-half-margin;
  const angle=before-half>=start-cap+margin?before:end+iconClear+half+margin;
  return {angle,end,fit,cap,direction:Math.sin(angle)>0?-1:1};
}
// Scripting's Canvas takes a numeric system font. A very short
// same-color pass adds visual weight without moving the measured glyph.
function boldInk(ctx:any,t:string,x:number,y:number,size:number){
  const d=size*.039;
  ctx.fillText(t,x-d,y);ctx.fillText(t,x+d,y);
  ctx.fillText(t,x,y-d);ctx.fillText(t,x,y+d);
  ctx.fillText(t,x,y);
}
export function drawArcValue(ctx:any,text:string,cx:number,cy:number,r:number,stroke:number,ratio:number){
  const chars=Array.from(text.toLocaleUpperCase("pt-BR"));
  const size=stroke*.79;
  ctx.save();ctx.font=size;ctx.textAlign="center";ctx.textBaseline="middle";
  const widths=chars.map(ch=>Math.max(.35*size,ctx.measureText(ch).width));
  const width=widths.reduce((a,b)=>a+b,0);
  const {angle,end,fit,cap,direction}=arcLabelPlacement(r,stroke,ratio,width);
  let offset=-width*fit/2;
  for(let i=0;i<chars.length;i++){
    const char=chars[i],advance=widths[i]*fit,a=angle+direction*(offset+advance/2)/r;
    offset+=advance;
    if(char===" ")continue;
    const half=advance/(2*r),edge=end+cap;
    const onFill=ratio>0&&a+half<=edge;
    const crosses=ratio>0&&a-half<edge&&!onFill;
    ctx.save();ctx.translate(cx+r*Math.cos(a),cy+r*Math.sin(a));ctx.rotate(a+direction*Math.PI/2);ctx.scale(fit,fit);
    // One low-opacity pass, less than half a point at typical 2x2 sizes.
    ctx.fillStyle=onFill?"rgba(0,0,0,0.23)":"rgba(0,0,0,0.39)";
    ctx.fillText(char,0,size*.046);
    if(crosses){
      ctx.fillStyle="#101010";
      const outline=size*.070;
      for(const [dx,dy] of [[-outline,0],[outline,0],[0,-outline],[0,outline]])ctx.fillText(char,dx,dy);
    }
    ctx.fillStyle=onFill?"#101010":"#FFFFFF";
    boldInk(ctx,char,0,0,size);
    ctx.restore();
  }
  ctx.restore();
}
const weekLabels=["D","S","T","Q","Q","S","S"]
// The iOS bridge accepts a number for system font size. A CSS font
// shorthand silently fell back to the same font size on the iPhone.
function label(ctx:any,t:string,x:number,y:number,size:number,color:string,align="left",weight=400,maxWidth=Infinity){
  t=t.toLocaleUpperCase("pt-BR")
  ctx.save()
  ctx.font=size
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle"
  const measured=ctx.measureText(t)
  const width=Number.isFinite(measured.width)&&measured.width>0?measured.width:size*.60*t.length
  const height=measured.actualBoundingBoxAscent+measured.actualBoundingBoxDescent
  const fit=Math.min(1,maxWidth/width,Number.isFinite(height)&&height>size?size/height:1)
  if(fit<1){
    ctx.translate(x,y)
    ctx.scale(fit,fit)
    if(weight>=700)boldInk(ctx,t,0,0,size);else ctx.fillText(t,0,0)
  }else if(weight>=700)boldInk(ctx,t,x,y,size);else ctx.fillText(t,x,y)
  ctx.restore()
  return width*fit
}
// Largest diameter that fits the actual 270-degree arc between header and pills.
export function cardLayout(w:number,h:number,wide=w>200,large=wide&&h>240,missing=false){
  const scale=Math.max(.45,Math.min(w,h)/160);
  // Same centered content frame as Ativos: 6 pt horizontal minimum,
  // Same lateral fit as Ativos; vertical insets match the visible ink in the iOS comparison.
  const designWidth=wide?304:146,designHeight=large?201:146;
  const marketScale=Math.max(0,Math.min(1,(w-12)/designWidth,(h-16)/designHeight));
  const contentW=designWidth*marketScale,pad=(w-contentW)/2;
  const edgeY=12.5,edgeBottom=12;
  const legendH=(missing?31:23)*scale,pillH=11.5*scale,pillY=h-edgeBottom-legendH;
  const ringTop=edgeY+36*scale,ringBottom=pillY-5*scale;
  const diameter=Math.max(0,Math.min((w-2*pad)/.974,(ringBottom-ringTop)/.85));
  const miniDiameter=Math.min(contentW/7*.74,19*scale);
  const miniY=edgeY+22*scale,miniBottom=miniY+miniDiameter*ringTopExtent;
  // Center the visible arc, not the containing circle: the rings open at the bottom.
  const cy=(miniBottom+pillY)/2+diameter*(ringTopExtent-ringBottomExtent)/2;
  const gap=4*scale,columnWidth=(contentW-2*gap)/3;
  const pillW=Math.min(columnWidth,44*scale);
  const centers=[pad+pillW/2,w/2,w-pad-pillW/2];
  return {scale,pad,edgeY,edgeBottom,contentW,pillH,pillY,pillW,columnWidth,centers,diameter,cy,miniDiameter,miniY,miniBottom,ringTopExtent,ringBottomExtent};
}
export function drawCard(ctx:any,w:number,h:number,data:Report,wide:boolean,large=wide&&h>240){
  if(!wide){
    const g=compactLayout(w,h),{scale:s,pad,contentW,letterY,dayRadius,miniY,miniDiameter,diameter,cy}=g;
    const column=contentW/7;
    data.week.forEach((day,i)=>{
      const edge=Math.max(dayRadius,miniDiameter*ringTopExtent);
      const x=pad+edge+i*(contentW-2*edge)/6,active=+day.date===+data.today.date,future=day.date>data.today.date;
      if(active){ctx.fillStyle=metrics[0].color;ctx.beginPath();ctx.arc(x,letterY,dayRadius,0,Math.PI*2);ctx.fill()}
      label(ctx,weekLabels[i],x,letterY,7.2*s,active?"#101010":future?"#96969C":"#E9E9EB","center",700,column*.84);
      drawRings(ctx,day.values,x,miniY,miniDiameter,false,future);
    });
    if(diameter>0){
      drawRings(ctx,data.today.values,w/2,cy,diameter,false,false,true);
      metrics.forEach((m,i)=>{
        const value=data.today.values[m.slot];
        const ratio=progress(value,m.goal),r=diameter*(outerRadius-i*.10),stroke=diameter*.08;
        drawArcValue(ctx,value===null?"–":metricValue(m,value),w/2,cy,r,stroke,ratio);
        const end=Math.PI*(.75+1.5*ratio),side=stroke*.60;
        const x=w/2+r*Math.cos(end),y=cy+r*Math.sin(end);
        ctx.drawImage({systemName:m.symbol,tintColor:ratio>0?"#101010":m.color},x-side/2,y-side/2,side,side);
      });
    }
    return;
  }
  const missing=data.today.values.some(v=>v===null);
  const {scale:s,pad,edgeY,edgeBottom,contentW,pillH,pillY,pillW,columnWidth,centers,diameter,cy,miniDiameter,miniY}=cardLayout(w,h,wide,large,missing);
  const left=pad,column=contentW/7;
  data.week.forEach((day,i)=>{
    const x=left+(i+.5)*column,active=+day.date===+data.today.date;
    const future=day.date>data.today.date;
    const letterY=edgeY+5.7*s;
    if(active){ctx.fillStyle=metrics[0].color;ctx.beginPath();ctx.arc(x,letterY,5.7*s,0,Math.PI*2);ctx.fill()}
    label(ctx,weekLabels[i],x,letterY,8*s,active?"#FFFFFF":future?"#77777D":"#B2B2BA","center",700,column*.84);
    if(diameter>0)drawRings(ctx,day.values,x,miniY,miniDiameter,false,future);
  });
  if(diameter>0)drawRings(ctx,data.today.values,w/2,cy,diameter,true);
  metrics.forEach((m,i)=>{
    const center=centers[i],x=center-pillW/2,r=Math.min(pillW,pillH)/2;
    ctx.fillStyle=m.color;ctx.beginPath();
    ctx.arc(x+r,pillY+r,r,Math.PI/2,Math.PI*1.5);
    ctx.arc(x+pillW-r,pillY+r,r,Math.PI*1.5,Math.PI*2.5);
    ctx.closePath();ctx.fill();
    label(ctx,pillValue(m,data.today.values[m.slot]),center,pillY+18.4*s,8.2*s,m.color,"center",400,columnWidth-4*s);
  });
  if(missing)
    label(ctx,"Toque para conferir Saúde",w/2,h-edgeBottom-2.7*s,6*s,"#B0B1B7","center",400,w*.86);
}
export function ActivityView({data,width,height,wide=width>200,large=wide&&height>240,link}:{data:Report;width:number;height:number;wide?:boolean;large?:boolean;link?:string}){
  const frame={width,height},background=marketBackground()
  const {scale,pillH,pillW,pillY,centers}=cardLayout(width,height,wide,large,data.today.values.some(v=>v===null))
  const description=metrics.map(m=>m.name+": "+(data.today.values[m.slot]===null?"sem leitura":metricValue(m,data.today.values[m.slot]!))).join(", ")
  return <ZStack frame={frame} clipped widgetBackground={backgroundColor} accessibilityLabel={description}>
    {background?<Image image={background} resizable renderingMode="original" frame={frame}/>:null}
    <Canvas frame={frame} opaque={false} draw={(ctx,size)=>drawCard(ctx,size.width,size.height,data,wide,large)}/>
    {wide?metrics.map((m,i)=><Text key={m.type} font={7.2*scale} fontWeight="bold" foregroundStyle="#000000"
      lineLimit={1} minScaleFactor={.75} frame={{width:pillW-4*scale,height:pillH}}
      position={{x:centers[i],y:pillY+pillH/2}}>{m.name.toUpperCase()}</Text>):null}
    {link?<Link url={link} accessibilityLabel={description+". Abrir Anéis de Passos"} frame={frame}>
      <Rectangle fill="black" opacity={.001} frame={frame}/>
    </Link>:null}
  </ZStack>
}
