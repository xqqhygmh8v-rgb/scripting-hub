import {Base532Intent,MediaIntent,AIIntent,DownloadIntent,IPRefreshIntent,RefreshIntent} from './app_intents'
import { lightHint549 } from './lifecycle'
import { sites } from './platforms'
import { get, memo as save812, radarLabel, controls531, maintenanceOn, openTap, period523, tunnelBadge } from './storage'
import * as Runtime from 'scripting'
import { PathShape,HStack,VStack,ZStack,Text,Spacer,Image,Button,Link,Capsule,RoundedRectangle,Path,Script } from 'scripting'
import { currentGroup, groupLabel, display500, relative491, measurement, speedReading } from './client'
import { success } from './probes'
type Tone811={light:`#${string}`,dark:`#${string}`}
export const theme500:Record<'canvas'|'card'|'tile'|'blue'|'purple'|'green'|'amber'|'ink'|'muted'|'line'|'soft'|'lavender'|'down'|'up',Tone811>={
 canvas:{light:'#F1F5FA',dark:'#0D1522'},card:{light:'#FFFFFF',dark:'#172233'},tile:{light:'#F3F6FB',dark:'#202F43'},
 blue:{light:'#1468C5',dark:'#78B9FF'},purple:{light:'#6752B1',dark:'#BEB0FF'},green:{light:'#097E63',dark:'#4BDBAD'},
 amber:{light:'#945513',dark:'#FFC479'},ink:{light:'#15263D',dark:'#F0F5FC'},muted:{light:'#586C85',dark:'#A3B4CA'},
 line:{light:'#DBE4ED',dark:'#304157'},soft:{light:'#E6F1FF',dark:'#223B57'},lavender:{light:'#F0EDFF',dark:'#312F52'},
 down:{light:'#205EAA',dark:'#86C1FF'},up:{light:'#6751A3',dark:'#C0B3FF'}}
export const ui542={brand:11.5,title:11,value:11.5,label:9.5,caption:8.5,radius:11,icon:18,gap:6}
const {blue,purple,green,amber,ink,muted}=theme500
const flex={maxWidth:'infinity' as const,alignment:'leading' as const}
const column={minWidth:0,maxWidth:'infinity' as const,alignment:'center' as const}
// One decorative path for an equal-width row. Preserve the old gaps
// (space + 0.5 pt rule + space) and center the rules on the old axes.
function rules810(n:number,gap:number,height:number,inset=0){
  return <PathShape fill={theme500.line} draw={(path,box)=>{
    const pitch=(box.width-2*inset+gap)/n
    for(let i=1;i<n;i++)path.addRect({x:inset+i*pitch-gap/2-.25,y:(box.height-height)/2,width:.5,height})
  }}/>
}
function divider(height:number) {
  return <Capsule frame={{width:0.5,height}} fill={theme500.line}/>
}
const red:Tone811={light:'#B42A3D',dark:'#FF898E'}
function severity(state:string){
  if(['验证','部分','待登录','跳转'].includes(state))return 1
  if(['受限','不可用','拒绝','超时','连接失败','异常','限流','失败','分流差异'].includes(state))return 2
  return 0
}
function sectionStatus(results:string[],old:boolean[]|undefined,start:number){
  let done=0,failed=0,review=0
  for(let i=start;i<start+6;i++){
    const state=results[i]
    if(!state||state==='未测'||old?.[i])continue
    done++
    const level=severity(state)
    if(level===2)failed++
    else if(level===1||state==='未知')review++
  }
  return {start,done,failed,review,missing:6-done}
}
export function cityLabel(city:string) {
  if(!/^[A-Z]{2}( |$)/.test(city))return city
  const code=city.slice(0,2)
  const flag=Array.from(code).map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('')
  const names:Record<string,string>={HK:'香港',SG:'新加坡',TW:'台湾',JP:'日本',US:'美国',KR:'韩国',GB:'英国',DE:'德国',CN:'中国',CA:'加拿大',AU:'澳大利亚',FR:'法国',MO:'澳门'}
  const location=city.slice(3).trim().replace(/^Tokyo$/i,'东京').replace(/^Osaka$/i,'大阪').replace(/^Taipei$/i,'台北').replace(/^Los Angeles$/i,'洛杉矶')
  const label=names[code]||code
  return flag+' '+label+(location&&location!==label&&!/^(Hong Kong|Singapore|Macao)$/i.test(location)?' · '+location:'')
}
function shortISP(ip:any) {
  const full=ip?.isp
  if(!full || full==='未知') return ip?.asn||'—'
  if(full.length<=11) return full
  if(ip.asn) return ip.asn
  const words=full.replace(/\b(Limited|Ltd|Inc|LLC|Corporation|Company|Co)\b[.,]?/gi,'').trim().split(/\s+/)
  return words.length>1 ? words.map((w:string)=>w[0]).join('').slice(0,8).toUpperCase() : full
}
// Native shape styles do not require a background view. All foreground
// children, dynamic colors, spacing and hit rectangles are preserved.
export function plate814(){
 return {style:theme500.card,shape:{type:'rect' as const,style:'continuous' as const,cornerRadius:ui542.radius}}
}
export function pill814(style:Tone811){
 return {style,shape:'capsule' as const}
}
function panel() {
  return <RoundedRectangle cornerRadius={ui542.radius} style="continuous" fill={theme500.card}/>
}
function bar(ratio:number,tint:any,width:number,height=2,compact814=false){
  const v=Math.max(0,Math.min(1,ratio))
  if(compact814&&v>0){
    // Same two rounded caps. Supplying the track as a native background
    // removes the ZStack and keeps the loaded length, including 100%.
    return <Capsule fill={tint} frame={{width:width*v,height}}
      padding={{trailing:width*(1-v)}} background={{style:theme500.line,shape:'capsule'}}/>
  }
  return <ZStack alignment="leading" frame={{width,height}}>
   <Capsule fill={theme500.line} frame={{width,height}}/>
   {v>0?<Capsule fill={tint} frame={{width:width*v,height}}/>:null}
  </ZStack>
}
function metric(gap:number,name:string,value:string,ratio?:number,color=blue,flat=false,compact814=false,packed810=false) {
  const m=/^([0-9.,]+)\s+([A-Za-z]+)$/.exec(String(value))
  // A plain counter has no unit. Retain the 17 pt baseline without a
  // one-child stack or a clear progress placeholder.
  // Keep the digit run monospaced. StyledText spans take a Color, not
  // a dynamic ShapeStyle. Use the system's adaptive secondary unit.
  const number=packed810&&m&&m[1].length<=6&&m[2].length<=3?
    <Text frame={{height:13}} {...(flat&&ratio==null?{padding:{top:.5,bottom:3.5}}:{})}
      lineLimit={1} minScaleFactor={.67} foregroundStyle={ink}
      styledText={{content:[{content:m[1],font:ui542.value,fontWeight:'bold',monospacedDigit:true},
        {content:' '+m[2],font:8.5,fontWeight:'medium',foregroundColor:'secondaryLabel'}]}}/>:
    flat&&!m&&ratio==null?
    <Text font={ui542.value} fontWeight="bold" monospacedDigit foregroundStyle={ink} lineLimit={1} minScaleFactor={0.67}
      frame={{height:13}} padding={{top:.5,bottom:3.5}}>{value}</Text>:
    <HStack spacing={2} frame={{height:13}} {...(flat&&ratio==null?{padding:{top:0.5,bottom:3.5}}:{})}>
       <Text font={ui542.value} fontWeight="bold" monospacedDigit foregroundStyle={ink} lineLimit={1} minScaleFactor={0.67}>{m?m[1]:value}</Text>
       {m?<Text font={8.5} fontWeight="medium" foregroundStyle={muted} lineLimit={1} minScaleFactor={0.7}>{m[2]}</Text>:null}
      </HStack>
  return <VStack alignment="center" spacing={gap} frame={column}>
    <Text font={ui542.label} fontWeight="medium" foregroundStyle={muted} frame={{height:13}} lineLimit={1} minScaleFactor={0.75}>{name}</Text>
    {flat&&ratio==null?number:<VStack spacing={1} frame={{height:17}}>
      {number}
      {ratio!=null?bar(ratio,color,Math.max(28,Math.min(48,(((Number((Runtime as any).Widget?.displaySize?.width)||340)-50)/5)*.68)),2,compact814):<Capsule fill="clear" frame={{width:4,height:2}}/>}
    </VStack>}
  </VStack>
}
// Keep the same five column widths across sizes.
export function statistics558(p:{counterAt680?:number,aggregate:boolean,connected:boolean,download:string,upload:string,count?:number,active?:number,memory:string,memRatio?:number,portrait?:boolean,compact814?:boolean,render814?:number},vertical=7){
  const gap=vertical>=8?5:3
  const pack=!!p.compact814&&p.render814===2&&vertical>=7
  const ruled=pack&&typeof PathShape!=='undefined'
  const cell=(label:string,value:string)=>metric(gap,label,value,undefined,blue,p.portrait!=null,false,pack)
  const pct = Math.round(Math.min(1,Math.max(0,p.memRatio ?? 0))*100)
  // Only the changing statistics strip follows the true sample generation.
  // Repeated calls on the same snapshot leave the interactive root untouched.
  const identity812=p.portrait&&p.counterAt680?String(p.counterAt680):undefined
  return <HStack {...(identity812?{key:identity812}:{})} spacing={ruled?6.5:3} padding={{horizontal:6,vertical}} overlay={ruled?rules810(5,6.5,24,6):undefined} background={p.compact814?plate814():panel()}>
      {cell(p.aggregate?'会话流量':'累计下载',p.download)}
      {ruled?null:divider(24)}
      {cell('累计上传',p.upload)}
      {ruled?null:divider(24)}
      {cell(p.connected?'连接总数':'请求总数',p.count==null?'—':Number(p.count).toLocaleString('en-US'))}
      {ruled?null:divider(24)}
      {cell('活跃请求',p.active==null?'—':Number(p.active).toLocaleString('en-US'))}
      {ruled?null:divider(24)}
      {metric(gap,p.memRatio==null?'内存':'内存 '+pct+'%',p.memory,p.memRatio,pct>=75?red:pct>=60?amber:blue,false,p.compact814,pack)}
    </HStack>
}
export function purityTint558(score:number|null|undefined,old:boolean):Tone811{
  return old||score==null?muted:score<50?red:score<70?amber:score<90?{light:'#107383',dark:'#63CFDC'}:green
}
function gauge(score:number|null|undefined,old=false,light=false) {
  if(typeof score!=='number'||!Number.isFinite(score)||score<0||score>100)score=null
  const tint=purityTint558(score,old)
  const arc=(part:number,color:any)=><PathShape frame={{width:59,height:38}} fill="clear" stroke={{shapeStyle:color,strokeStyle:{lineWidth:4.5,lineCap:'round'}}} draw={(path:any)=>{
    for(let i=0;i<=24;i++){
      const t=Math.PI*part*i/24,pt={x:29.5-25*Math.cos(t),y:29.5-25*Math.sin(t)}
      if(i)path.addLine(pt);else path.move(pt)
    }
  }}/>
  return <ZStack frame={{width:59,height:38}}>
    {light||score===100?null:arc(1,{light:'#CED8E6',dark:'#566078'})}
    {!light&&score!=null&&score>0?arc(Math.min(1,score/100),tint):null}
    <VStack spacing={0} offset={{x:0,y:4}}>
      <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={tint}>{String(score??'—')}</Text>
      <Text font={8} foregroundStyle={muted}>纯净度估算</Text>
    </VStack>
  </ZStack>
}
// Natural Earth vectors with optional precomputed ETOPO1 land and ocean tints.
// The ISO index and the filename come from the bundled atlas, never a user-supplied path.
declare const FileManager:any
const sheets590='AD3AEgAFgAGkAI8ALjAMjAO6AR9AS8ATfAUaAWeAX4AZ4BA8BB2BDhBE7BFaBG5BH4BIdBJgBLdBMfBNaBO5BRcBSiBTbBWeBYhBZlCA5CD6CFmCGhCHdCI9CK2CLaCMcCN2COeCReCUkCV9CWhCY2CZbDE3DJkDKmDM4DOfDZkECeEEdEGkEH7ERaESfEThFI7FJjFKlFMaFO4FR8GAiGB7GDfGE7GFfGGgGHdGIcGMkGNbGPgGQ5GRkGTgGUeGWhGYhHK8HMmHN4HRfHT9HUjIDdIElILaIM3IN4IOcIQmIR3ISiITcJE6JMmJO7JP1KE8KGeKHgKI4KMdKN7KP5KR6KW6KY1KZjLAgLB3LC3LIiLKcLR9LSdLTmLUbLVlLYlMAlMC6MD6MElMF9MGaMHhMKiML5MMiMN6MObMPdMQcMR4MS5MT7MUfMV7MWaMXgMYhMZmNAaNCeNEiNFgNGjNIjNL9NOlNP4NR6NUbNZjOM4PAbPE8PF8PG3PHmPKkPLePM6PR3PSjPTkPWjPYbQA6REhRO8RSiRUkRWjSAdSBaSClSDeSEiSG9SH9SIiSJ3SK9SLfSMbSN8SO1SR5SS5STgSVmSX2SYfSZ5TClTDmTFcTGcTHmTJhTL9TMfTNlTOiTRiTTkTWeTZcUAgUGcUS0UYmUZ2VA7VC1VEeVGfVIdVNbVUbWFkWS1XKdYE7YTjZAhZMlZW8'
let atlas590:{page:number,text:string}|undefined
function atlasEntry550(ip:any,region:boolean){
 const iso=String(ip?.code||'')
 if(!/^[A-Z]{2}$/.test(iso))return
 const i=sheets590.indexOf(iso)
 if(i<0||i%3!==0)return
 const page=parseInt(sheets590[i+2],36)
 if(atlas590?.page!==page){
  try{
   const fm=typeof FileManager==='undefined'?(Runtime as any).FileManager:FileManager
   const file=Path.join((Script as any).directoryPath??(Script as any).directory,'assets','geo'+page+'.txt')
   const text=fm?.readAsStringSync?.(file)
   if(typeof text!=='string'||text.length>41000||text[0]!=='|'||!text.endsWith('|'))return
   atlas590={page,text}
  }catch{return}
 }
 const raw=atlas590.text
 const part=!region&&typeof ip.city==='string'&&ip.city.startsWith(iso+' ')?ip.city.slice(3,63).trim():''
 const folded=part.normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g,'')
 const alias:Record<string,string>={東京:'TOKYO',东京:'TOKYO',東京都:'TOKYO',大阪:'OSAKA',台北:'TAIPEI',臺北:'TAIPEI',首尔:'SEOUL',서울:'SEOUL',伦敦:'LONDON',纽约:'NEWYORK',洛杉矶:'LOSANGELES',巴黎:'PARIS',法兰克福:'FRANKFURT',吉隆坡:'KUALALUMPUR',深圳:'SHENZHEN',北京:'BEIJING',广州:'GUANGZHOU',上海:'SHANGHAI',悉尼:'SYDNEY',曼谷:'BANGKOK',多伦多:'TORONTO',旧金山:'SANFRANCISCO'}
 const city=folded||alias[part.replace(/市$/,'')]||''
 const short=city.replace(/(?:CITY|AMMAIN|SHI)$/,'')
 for(const key of !city?[iso]:short&&short!==city?[iso+city,iso+short,iso]:[iso+city,iso]){
  const mark='|'+key+'~',idx=raw.indexOf(mark)
  if(idx<0)continue
  const j=idx+mark.length,end=raw.indexOf('|',j)
  if(end<=j||end-j>3800)continue
  const a=raw.slice(j,end).split('}')
  if((a.length!==10&&a.length!==8)||!a[0])continue
  const names=a.pop()!
  if(a.some((v,i)=>v&&v.split('{').some(s=>s.length%3||s.length<(i<3||i>6?12:6)||/[^!-\x60]/.test(s))))continue
  return {key,land:a[0],urban:a[1],lakes:a[2],water:a[3],roads:a[4],rail:a[5],divisions:a[6],relief:a[7]||'',depth:a[8]||'',names,level:key===iso?'地区示意':'城市示意'}
 }
}
// Offline world overview. No exit marker, city labels or atlas file when the region is unknown.
const world780={key:'@world',land:">,`@#XB;SC\\*D4!F<$FCUE+UD[JG+EFK3E[<EC3DCVB[8CSJC;QB+<?CTB*SC\"^E\"JCRHCZ7C*VAJNC:*F:1E*2F\"=FJ.IZ/J!`JB5JI`KR)K9^N1POIVNI`XJ-Y2AW:IWC'VJQW:BTJLT\"ZU+#U#ZS3GT<-T$BRDHS5'RM0QU!RMGOT?N%2L\\DH\\*JTDH5#F,+H-'IM*FNZD'=BE>AE6?E>>,`{6X:5.H3%_3M22U2/LP.L$.\\B.<2.2K+ZL,BE*JW)ZZ+2L*:7,:%2B52Z-4*44B#5236*,3RM53'6:A8Z_8S%73)5[87;,7[95#N3T:3D*1\\+0TC1,Q2DF2]/4U#4U/5%$6=)8->7]Q:]]6X:{V/5S'=SFUW60X6EY&.YV^W7KV/5{;YA:Y??9D>1G>\"'=\"(>\"):RJ:*$7AO;YA{5J#7Z'7ZD6::72/5J#{9)A69U59T7)F5)D9)A{Z6.WEYW5NYEXZ6.{U5;U5IT=YSEFU5;{3J*1Z.12$3!_3J*{H6_H>@I63H6_{H[UHK4H+5H[U{Q-:S%UR]_Q-:{@*NA+&@#*@*N{U;^V3SV3FVSZU;^{)*-*26)B<(R9)*-{=R5?\":=R==R5{1Y^0R&0:#0Q[1Y^{5)O5!D6!K5)O",
 urban:'',lakes:'',water:'',roads:'',rail:'',divisions:'',relief:'',depth:'',names:'',level:'全球示意'}
// One passive atlas layer. Decode exactly the same clipped paths as the native
// renderer. Palette indices are shared across both appearances. There are no
// labels, identifiers, user measurements or external images in this layer.
type Pen813={move:(p:Point813)=>void,addLine:(p:Point813)=>void,addQuadCurve:(p:Point813,c:Point813)=>void}
type Point813={x:number,y:number}
type Color813=string|{light:string,dark:string}
type Paint813=(path:(p:Pen813)=>void,fill:Color813,stroke:Color813,width:number)=>void
function tile813(w:number,h:number,dx:number,dy:number,sea:Color813,draw:(paint:Paint813)=>void){
  const width=Math.round(w*2),height=Math.round(h*2)
  if(!(width>=80&&height>=80&&width<=540&&height<=260&&width*height<=123000))return
  // 2x2 coverage at 2 pixels/point. Max 492000 bytes. A separate output has
  // only one byte per pixel. The atlas is never redrawn
  // on a cache hit. No asynchronous image renderer or JS timer is needed.
  const W=width*2,H=height*2,kx=W/w,ky=H/h,start=Date.now()
  const mask=new Uint8Array(W*H)
  const colors:Color813[]=[sea]
  const index=(c:Color813)=>{
    if(c==='clear')return -1
    let n=colors.indexOf(c)
    if(n<0)n=colors.push(c)-1
    if(n>=16)throw Error('色板')
    return n
  }
  let edges=0
  draw((path,fill,stroke,size)=>{
    if(Date.now()-start>100)throw Error('地形时间')
    const f=index(fill),s=index(stroke),r=size*(kx+ky)*.25
    // Use half-open scanline intersections and the nonzero winding rule.
    const bins:number[][]=[],lines:number[]=[]
    let x=0,y=0,ox=0,oy=0,open=false
    function line(u:number,v:number,close=false){
      if(++edges>12000)throw Error('地形容量')
      if(!close&&s>=0)lines.push(x,y,u,v)
      if(f>=0&&y!==v){
        const lo=Math.max(0,Math.ceil(Math.min(y,v)-.5)),hi=Math.min(H,Math.ceil(Math.max(y,v)-.5))
        const m=(u-x)/(v-y)
        for(let j=lo;j<hi;++j){
          const a=Math.min(W,Math.max(0,Math.ceil(x+(j+.5-y)*m-.5)))
          ;(bins[j]||(bins[j]=[])).push(2*a+(v>y?1:0))
        }
      }
      x=u;y=v
    }
    const end=()=>{if(open&&f>=0&&(x!==ox||y!==oy))line(ox,oy,true)}
    path({
      move(p){end();x=ox=kx*(p.x+dx);y=oy=ky*(p.y+dy);open=true},
      addLine(p){line(kx*(p.x+dx),ky*(p.y+dy))},
      addQuadCurve(p,c){
        const a=x,b=y,u=kx*(p.x+dx),v=ky*(p.y+dy)
        const cx=kx*(c.x+dx),cy=ky*(c.y+dy)
        const n=Math.min(32,Math.ceil(Math.sqrt(Math.max(Math.abs(a-2*cx+u),Math.abs(b-2*cy+v)))))
        for(let j=1;j<n;++j){
          const t=j/n,q=1-t
          line(q*q*a+2*q*t*cx+t*t*u,q*q*b+2*q*t*cy+t*t*v)
        }
        line(u,v)
      }
    })
    end()
    if(f>=0)bins.forEach((xs,j)=>{
      xs.sort((a,b)=>a-b)
      let winding=0,last=0
      for(const edge of xs){
        const i=edge>>1
        if(winding&&i>last)mask.fill(f,j*W+last,j*W+i)
        winding+=edge&1?1:-1
        last=i
      }
    })
    // Each segment is a capsule. The union gives round caps and joins.
    for(let i=0;i<lines.length;i+=4){
      const a=lines[i],b=lines[i+1],u=lines[i+2],v=lines[i+3]
      const lo=Math.max(0,Math.ceil(Math.min(a,u)-r-.5)),hi=Math.min(W-1,Math.floor(Math.max(a,u)+r-.5))
      const top=Math.max(0,Math.ceil(Math.min(b,v)-r-.5)),bottom=Math.min(H-1,Math.floor(Math.max(b,v)+r-.5))
      const vx=u-a,vy=v-b,R=r*r,d=vx*vx+vy*vy
      for(let j=top;j<=bottom;j++){
        const py=j+.5-b
        for(let m=lo;m<=hi;m++){
          const px=m+.5-a,t=d?Math.max(0,Math.min(1,(px*vx+py*vy)/d)):0
          const ex=px-t*vx,ey=py-t*vy
          if(ex*ex+ey*ey<=R)mask[j*W+m]=s
        }
      }
    }
  })
  if(colors.length<=1)return
  // The common solid colors stay at their own indices. Mix only boundary
  // pixels and reuse palette entries for all permutations of four samples.
  const codes:number[]=colors.map((_,i)=>i*0x1111)
  const blends=new Map<number,number>()
  // Reuse the coverage mask. Each result is stored after reading its four
  // source samples. The output index never exceeds the second source byte.
  const scan=mask.subarray(0,(width+1)*height)
  for(let j=0;j<height;j++){
    for(let i=0,p=j*W*2,o=j*(width+1)+1;i<width;i++,p+=2,o++){
      let a=mask[p],b=mask[p+1],c=mask[p+W],d=mask[p+W+1]
      if(a===b&&a===c&&a===d){scan[o]=a;continue}
      let t:number
      if(a>b){t=a;a=b;b=t}
      if(c>d){t=c;c=d;d=t}
      if(a>c){t=a;a=c;c=t}
      if(b>d){t=b;b=d;d=t}
      if(b>c){t=b;b=c;c=t}
      const key=(a<<12)|(b<<8)|(c<<4)|d
      let id=blends.get(key)
      if(id==null){
        if(codes.length===256)id=b===c||a===b?b:c
        else{ id=codes.push(key)-1;blends.set(key,id) }
      }
      scan[o]=id
    }
    // The first filter byte overlaps the top-left source sample.
    scan[j*(width+1)]=0
  }
  const palette=(dark:boolean)=>{
    const rgb=colors.map(v=>parseInt((typeof v==='string'?v:dark?v.dark:v.light).slice(1),16))
    const out=new Uint8Array(3*codes.length)
    codes.forEach((q,i)=>{
      for(let j=0;j<3;j++){
        const ch=(k:number)=>(rgb[(q>>k)&15]>>((2-j)*8))&255
        out[i*3+j]=(ch(0)+ch(4)+ch(8)+ch(12)+2)>>2
      }
    })
    return out
  }
  return png813(width,height,scan,palette(false),palette(true),mask)
}
// An indexed PNG with at most two stored DEFLATE blocks. Bounded memory,
// no dependency on the host's compression wrapper. The second appearance
// differs only in PLTE. The pixel stream and all other chunks are identical.
function png813(w:number,h:number,scan:Uint8Array,light:Uint8Array,dark:Uint8Array,work:Uint8Array){
  const size=scan.length
  // Raw blocks use the disjoint tail of the same mask. Keep each final
  // PNG on its own exact-length buffer when crossing the native boundary.
  const limit=size*2+6+5*Math.ceil(size/65535)
  if(limit>work.length)throw Error('地形尺寸')
  const raw=work.subarray(size,limit)
  raw[0]=120;raw[1]=1
  let p=2,a=1,b=0
  for(let i=0;i<size;){
    const n=Math.min(size-i,65535)
    raw[p++]=i+n===size?1:0
    raw[p++]=n;raw[p++]=n>>8;raw[p++]=~n;raw[p++]=~n>>8
    raw.set(scan.subarray(i,i+n),p);p+=n
    for(const end=i+n;i<end;i++){
      a+=scan[i];if(a>=65521)a-=65521
      b+=a;if(b>=65521)b-=65521
    }
  }
  raw[p++]=b>>8;raw[p++]=b;raw[p++]=a>>8;raw[p++]=a
  const table=new Uint32Array(256)
  for(let i=0;i<256;i++){
    let c=i
    for(let j=0;j<8;j++)c=(c>>>1)^(c&1?0xedb88320:0)
    table[i]=c
  }
  let out=new Uint8Array(8+4*12+13+light.length+raw.length)
  out.set([137,80,78,71,13,10,26,10]);p=8
  const u32=(v:number)=>{out[p++]=v>>>24;out[p++]=v>>>16;out[p++]=v>>>8;out[p++]=v}
  const chunk=(name:string,body:Uint8Array)=>{
    u32(body.length)
    const start=p
    for(let i=0;i<4;i++)out[p++]=name.charCodeAt(i)
    out.set(body,p);p+=body.length
    let c=-1
    for(let i=start;i<p;i++)c=(c>>>8)^table[(c^out[i])&255]
    u32(~c)
  }
  chunk('IHDR',new Uint8Array([0,0,w>>8,w,0,0,h>>8,h,8,3,0,0,0]))
  const pos=p
  chunk('PLTE',light);chunk('IDAT',raw);chunk('IEND',new Uint8Array(0))
  const first=out
  out=first.slice();p=pos;chunk('PLTE',dark)
  return {light:first,dark:out}
}
// Static terrain only. No text, link, user data or interaction in these files.
// A failed load can be diagnosed without recording a system path or error text.
function plate813(key:string,skin:string,make:()=>ReturnType<typeof tile813>,note?:any){
  const retrySlot='manual451.tileBackoff813'
  let failed='',stage='接口'
  try{
    const fm=typeof FileManager==='undefined'?(Runtime as any).FileManager:FileManager
    const root=fm?.appGroupDocumentsDirectory
    const dataIO=!!(fm?.writeAsDataSync&&fm?.readAsDataSync&&typeof Data!=='undefined'&&Data.fromUint8Array)
    const byteIO=!!(fm?.writeAsBytesSync&&fm?.readAsBytesSync)
    if(!root||!fm.isLinkSync||!fm.isFileSync||!fm.readDirectorySync||!(dataIO||byteIO))return
    stage='目录'
    const dir=Path.join(root,'LoonRadar504-Tiles813')
    // Some runtimes cannot stat an object before it is created.
    if(!fm.existsSync(dir))fm.createDirectorySync(dir,false)
    if(fm.isLinkSync(dir)||!fm.isDirectorySync(dir))return
    stage='标识'
    const name=key.replace('.svg:','-')
    if(!/^[a-f0-9]{1,8}-\d{1,5}-[a-f0-9]{1,8}$/.test(name))return
    const light=Path.join(dir,name+'-l.png'),dark=Path.join(dir,name+'-d.png')
    const paths=skin==='light'?light:skin==='dark'?dark:{light,dark}
    const slot='manual451.tiles813'
    const records=()=>{const a=get(slot);return Array.isArray(a)?a.slice(0,6):[]}
    stage='记录'
    const old=records().find((x:any)=>x?.name===name)
    const meta=(p:string)=>{
      if(!fm.existsSync(p)||fm.isLinkSync(p)||!fm.isFileSync(p))return
      if(!fm.statSync)return 'local'
      const x=fm.statSync(p)
      // isFileSync already checked the file kind. Do not compare native enum names.
      const size=Number(x.size),time=Number(x.modificationDate)
      if(Number.isInteger(size)&&size>0&&size<125000)return size+'@'+(Number.isFinite(time)?time:0)
    }
    stage='索引'
    if(old&&old.l&&old.d&&meta(light)===old.l&&meta(dark)===old.d){
      stage=''
      return {paths,warm:true}
    }
    const retry=get(retrySlot)
    if(retry?.v===2&&retry.name===name&&retry.at<=Date.now()&&Date.now()-retry.at<1800000){
      stage='退避'+(['尺寸','地形','耗时','写入','复读','校验','索引','转换','存档'].includes(retry.step)?'·'+retry.step:'')
      return
    }
    stage='容量'
    const files=fm.readDirectorySync(dir,false)
    const missing=Number(!fm.existsSync(light))+Number(!fm.existsSync(dark))
    if(files.length+missing>12)return
    // A warm read is cheap. Only defer building a *new* pair when the
    // extension reports very little headroom. Zero can mean unavailable.
    try{
      const room=Device.availableMemory
      if(Number.isSafeInteger(room)&&room>0&&room<2*1024*1024){
        stage='余量有限'
        return
      }
    }catch{}
    stage='地形'
    failed=name
    const pair=make()
    if(!pair){stage='尺寸';return}
    function commit(path:string,bytes:Uint8Array){
      stage='写入'
      if(!fm.existsSync(path)){
        // Do not follow an unresolved directory entry or replace a cached widget asset.
        if(files.some((entry:string)=>entry===path||entry===path.slice(dir.length+1)))return
        let value:Data|null=null
        if(dataIO){
          stage='转换'
          try{value=Data.fromUint8Array(bytes)}catch{}
        }
        if(!value&&!byteIO)return
        stage='写入'
        if(value)fm.writeAsDataSync(path,value)
        else fm.writeAsBytesSync(path,bytes)
      }else if(!fm.statSync)return
      stage='索引'
      const m=meta(path)
      if(!m||m!=='local'&&Number(m.split('@')[0])!==bytes.length)return
      stage='复读'
      const got=dataIO?fm.readAsDataSync(path).toUint8Array():fm.readAsBytesSync(path)
      stage='校验'
      if(!got||got.length!==bytes.length)return
      for(let i=0;i<got.length;i++)if(got[i]!==bytes[i])return
      return m
    }
    const l=commit(light,pair.light),d=l&&commit(dark,pair.dark)
    if(l&&d){
      stage='存档'
      if(save812(slot,[{name,l,d},...records().filter((x:any)=>x?.name!==name).slice(0,5)])!==false){
        failed=''
        stage=''
      }
      return {paths,warm:false}
    }
  }catch(e){
    if(stage==='地形'&&e instanceof Error&&e.message==='地形时间')stage='耗时'
  }finally{
    if(note&&stage)note.stage813=stage
    if(failed)save812(retrySlot,{v:2,name:failed,at:Date.now(),step:stage})
  }
}

function region550(data:NonNullable<ReturnType<typeof atlasEntry550>>,w:number,h:number,skin:string,focus=false,caption='',history=0,textEnd=0,half=false,simplifyNative807=false,flat810=false,track810?:any,atlas813=1,packed810=false){
 const ink=(light:string,dark:string):any=>skin==='light'?light:skin==='dark'?dark:{light,dark}
 const land=ink('#D4E9D4','#224140'),town=ink('#F4F1E9','#33475B'),sea=ink('#ABD8F4','#0D263D')
 const coast=ink('#78B4D1','#4A8297'),road=ink('#FFFFFF','#91AFC4'),casing=ink('#BC945A','#172E41')
 // All layers, text and status markers share one square projection and one crop.
 // The half-map blends into the left pane. Anchor the marker to the visible half.
 const canvas=half?w*1.13:w
 const neutral=data===world780
 let dw=neutral?w*.88:focus?Math.max(w,h):Math.max(w*(half?1.29:1.24),h*1.12)
 // A lone small island can lie outside the short axis of a wide crop.
 // Keep a coastline point in view and let the existing sea fill the sides.
 if(half&&data.land&&data.land.length<=96&&!data.land.includes('{')&&!data.urban&&!data.lakes&&!data.water&&!data.divisions&&!data.rail&&!data.roads){
   const y=((data.land.charCodeAt(1)-33&7)<<6)|(data.land.charCodeAt(2)-33)
   dw=Math.min(dw,Math.max(h*1.12,h*.38/Math.abs(y/511-.5)))
 }
 const dh=neutral?Math.min(h*.83,dw*.6):dw
 const shift=focus?undefined:{x:w*(half?.0765:.105),y:h*.048}
 const offset=shift||{x:0,y:0}
 // A run outside a common clip edge cannot affect the visible polygon or
 // winding. Keep its two end pairs intact for the neighbouring quadratics.
 const unit=dw/511
 const x0=((dw-canvas)/2-offset.x-3)/unit,x1=x0+(canvas+6)/unit
 const y0=((dh-h)/2-offset.y-3)/unit,y1=y0+(h+6)/unit
 const trim=(run:string)=>{
   let edge=0,first=0,copy=0,out=''
   for(let i=0;i<=run.length;i+=3){
     const a=run.charCodeAt(i)-33,b=run.charCodeAt(i+1)-33
     const x=(a<<3)|(b>>3),y=((b&7)<<6)|(run.charCodeAt(i+2)-33)
     const side=i===run.length?0:(x<x0?1:x>x1?2:0)|(y<y0?4:y>y1?8:0)
     if(edge&side){edge&=side;continue}
     if(edge){
       if(!first&&i===run.length)return ''
       if(i-first>12){out+=run.slice(copy,first+6);copy=i-6}
     }
     edge=side;first=i
   }
   return copy?out+run.slice(copy):run
 }
 let NativePath:any
 try{if(typeof Runtime!=='undefined')NativePath=(Runtime as any).Path2D}catch{}
 let paint813:Paint813|undefined
 let collecting810=false
 const vectors810:{d:string,fill:any,stroke:any,lineWidth:number}[]=[]
 const paths=new Map<string,any>()
 const layer=(path:string,fill:any,stroke:any,lineWidth:number)=>{
  if(!path)return null
  const draw=(p:any)=>{
   const step=3,band=path===data.depth||path===data.relief
   const curves=typeof p.addQuadCurve==='function'
   // Replace only near-straight quadratic arcs in both native half-maps.
   // Keep endpoints and drawing order, including closed contours. A control
   // within 0.64 pt of the chord bounds the arc deviation to 0.32 pt.
   const slim=simplifyNative807&&half&&!neutral&&curves
   // Bound the precision of the native half-map command stream only.
   // Compute clipping and the quadratic/line decision on full precision.
   const emit=(v:{x:number,y:number})=>slim?
     {x:Math.round(v.x*1000)/1000,y:Math.round(v.y*1000)/1000}:v
   // Pair only neighbouring segments within a single contour. Control
   // points inside this strip bound both Béziers by the convex hull rule.
   let anchor:any,tail:any,control:any
   const flush809=()=>{
     if(!tail)return
     if(control)p.addQuadCurve(tail,control);else p.addLine(tail)
     anchor=tail;tail=control=undefined
   }
   const segment809=(to:any,c?:any)=>{
     if(!slim){if(c)p.addQuadCurve(to,c);else p.addLine(to);return}
     if(tail){
       const dx=to.x-anchor.x,dy=to.y-anchor.y,len=dx*dx+dy*dy
       let previous=0
       const inside=(q:any)=>{
         if(!q)return true
         const u=q.x-anchor.x,v=q.y-anchor.y,s=u*dx+v*dy,d=u*dy-v*dx
         if(s<previous||s>len||d*d>.1225*len)return false
         previous=s;return true
       }
       if(len>0&&inside(control)&&inside(tail)&&inside(c)){
         p.addLine(to);anchor=to;tail=control=undefined;return
       }
       flush809()
     }
     tail=to;control=c
   }
   let start:any
   for(const raw of path.split('{')){
    const run=neutral?raw:trim(raw)
    let prev:any=null
    for(let j=0;j<run.length;j+=step){
    const a=run.charCodeAt(j)-33,b=run.charCodeAt(j+1)-33
    const x=((a<<3)|(b>>3))/511,y=(((b&7)<<6)|(run.charCodeAt(j+2)-33))/511
    const v={x:x*dw,y:y*dh}
    if(!prev){anchor=emit(v);p.move(anchor);start=v}
    else if(!curves)p.addLine(v)
    else {
      // One quadratic per vertex. Leave the clipped edges and long segments straight.
      const close=band||Math.abs(prev.x-v.x)+Math.abs(prev.y-v.y)<dw*.088
      const edge=prev.x===0||prev.x===dw||prev.y===0||prev.y===dh
      const t=j===step||edge||!close?0:band?.5:.44
      if(t){
        const end={x:prev.x+(v.x-prev.x)*t,y:prev.y+(v.y-prev.y)*t}
        let line=false
        if(slim){
          const dx=end.x-start.x,dy=end.y-start.y,vx=prev.x-start.x,vy=prev.y-start.y
          const len=dx*dx+dy*dy,cross=vx*dy-vy*dx,dot=vx*dx+vy*dy
          line=len>0&&dot>=0&&dot<=len&&cross*cross<=.4096*len
        }
        segment809(emit(end),line?undefined:emit(prev))
        start=end
      }else if(j>step){segment809(emit(prev));start=prev}
      if(j+step===run.length)segment809(emit(v))
    }
    prev=v
    }
    flush809()
   }
  }
  if(paint813){paint813(draw,fill,stroke,lineWidth);return null}
  if(collecting810){
    let d=''
    const point=(v:any)=>Math.round((v.x+(canvas-dw)/2+offset.x)*10)+' '+Math.round((v.y+(h-dh)/2+offset.y)*10)
    if(path===data.roads&&stroke===road&&vectors810.length&&vectors810[vectors810.length-1].stroke===casing)d=vectors810[vectors810.length-1].d
    else draw({move:(p:any)=>{d+='M'+point(p)},addLine:(p:any)=>{d+='L'+point(p)},
      addQuadCurve:(p:any,c:any)=>{d+='Q'+point(c)+' '+point(p)}})
    if(d)vectors810.push({d,fill,stroke,lineWidth})
    return null
  }
  let shape=paths.get(path)
  if(!shape&&typeof NativePath==='function'){
    try{
      const value=new NativePath()
      if(typeof value.addQuadCurve==='function'){
        draw(value);paths.set(path,value);shape=value
      }else NativePath=undefined
    }catch{NativePath=undefined}
  }
  return <PathShape frame={{width:dw,height:dh}} offset={shift} fill={fill}
     stroke={{shapeStyle:stroke,strokeStyle:{lineWidth,lineCap:'round',lineJoin:'round'}}}
     {...(shape?{path:shape}:{draw})}/>
 }
 // Fade to the host surface even when the user overrides the map appearance.
 const veil=(alpha:number)=>focus?{light:'rgba(241,245,250,'+alpha+')',dark:'rgba(13,21,34,'+alpha+')'}:
    {light:'rgba(255,255,255,'+alpha+')',dark:'rgba(23,34,51,'+alpha+')'}
 const stops=focus?h>450?[[0,1],[.13,.98],[.24,.63],[.34,.04],[.64,.04],[.79,.95],[1,1]]:
   [[0,1],[.21,.97],[.34,.08],[.59,.07],[.73,.97],[1,1]]:
   half?[[0,1],[.066,.988],[.094,.965],[.127,.886],[.16,.76],[.221,.447],[.279,.16],[.336,.043],[.41,0],[1,0]]:
   [[0,1],[.20,1],[.29,.97],[.36,.76],[.48,.16],[.63,0],[1,0]]
 const fade=(mode:'light'|'dark')=>({gradient:stops.map(([location,a])=>({location,color:veil(a)[mode]})),
   startPoint:focus?'top':'leading',endPoint:focus?'bottom':'trailing'})
 const gradient:any={light:fade('light'),dark:fade('dark')}
 if(neutral)return <ZStack frame={{width:canvas,height:h}} clipShape={{type:'rect',cornerRadius:0}}>
  <RoundedRectangle cornerRadius={0} fill={sea} frame={{width:canvas,height:h}}/>
  {layer(data.land,land,coast,.55)}
  <RoundedRectangle cornerRadius={0} fill={gradient} frame={{width:canvas,height:h}}/>
 </ZStack>
 const size=focus?15:10.5
 const pin=history===2?'#8495AB':history===1?'#E8932D':'#06B682'
 const glow=history?pin:'#16CA94'
 const halo=(alpha:number):`rgba(${number},${number},${number},${number})`=>history===2?
   `rgba(132,149,171,${alpha})`:history?`rgba(232,147,45,${alpha})`:`rgba(22,202,148,${alpha})`
 const geo=ink('#3E6370','#C2D8E6')
 const labels=()=>{
  const placed:{x:number,y:number,r:number}[]=[],text:any[]=[]
  const font=focus?10:half&&w>=155?8:7.5
  if((!data.names&&!half)||!focus&&canvas<138)return null
  for(const item of data.names.split(';').slice(0,6)){
   const [name,a,b]=item.split(',')
   if(!/^[A-Za-z\u3400-\u9fff]{1,10}$/.test(name)||!/^\d{1,3}$/.test(a)||!/^\d{1,3}$/.test(b))continue
   const cx=(+a/511-.5)*dw+offset.x,cy=(+b/511-.5)*dh+offset.y
   const limit=(focus?.235:.5)*h-font
   const r=font*name.length*(/^[A-Za-z]/.test(name)?.31:.5)+2
   // Never move the marker. Allow a short label to clear the live controls.
   if(cx-r<(focus?-.47:half?-.34:-.245)*canvas)continue
   const x=textEnd?Math.max(cx,textEnd-w/2+r):cx
   if(x-cx>font*2||x+r>.479*canvas)continue
   let y=Math.max(-limit,Math.min(limit,cy))
   if(Math.abs(y-cy)>6)continue
   if(textEnd){
     // A label nudged right may need one line above or below a neighbour.
     if(x>cx&&Math.abs(x-offset.x)<r+size&&Math.abs(y-offset.y)<12)
       y=offset.y+(cy<offset.y?-12.1:12.1)
     for(const v of placed)if(Math.abs(v.x-x)<r+v.r+3&&Math.abs(v.y-y)<font+5)
       y=v.y+(y<v.y?-1:1)*(font+5.1)
     if(Math.abs(y)>limit||Math.abs(y-cy)>font+5)continue
   }
   if(Math.abs(x-offset.x)<r+size&&Math.abs(y-offset.y)<(focus&&caption?35:12))continue
   if(placed.some(v=>Math.abs(v.x-x)<r+v.r+3&&Math.abs(v.y-y)<font+5))continue
   placed.push({x,y,r})
   text.push(<Text key={item} font={font} fontWeight="semibold" lineLimit={1} foregroundStyle={geo} offset={{x,y}}>{name}</Text>)
   if(placed.length===(focus?4:3))break
  }
  if(!text.length&&half&&data.level==='城市示意'&&/^[A-Za-z\u3400-\u9fff ]{1,14}$/.test(caption)){
    return <Text font={font} fontWeight="semibold" lineLimit={1} foregroundStyle={geo}
      offset={{x:offset.x,y:offset.y+18}}>{caption}</Text>
  }
  return text
 }
 // Draw only the fixed atlas in a tightly bounded local image. Keep labels,
 // tap targets, annotation, dynamic clock and gradient in their native views.
 const terrain810=()=>[
   layer(data.depth,ink('#99CEEE','#0A2035'),'clear',0),
   layer(data.land,land,coast,focus?.8:.58),
   layer(data.relief,ink('#B7DCBD','#2D504A'),'clear',0),
   layer(data.urban,town,ink('#E2E4D6','#394F5C'),.31),
   layer(data.lakes,sea,coast,focus?.65:.4),
   layer(data.water,'clear',ink('#79BFEB','#437D9E'),focus?1.35:.9),
   layer(data.divisions,'clear',ink('#B2BEAE','#506667'),focus?.75:.45),
   layer(data.rail,'clear',ink('#ACA6A0','#62798E'),focus?.75:.51),
   layer(data.roads,'clear',casing,focus?1.85:1.38),
   layer(data.roads,'clear',road,focus?1.05:.74)
 ]
 // Reuse immutable local atlas fragments. No IP, label, node, timestamp or
 // user text is encoded. Keep at most six light/dark pairs. If space is
 // unavailable use the identical inline graphic, never replace another tile.
 // Only cache the last immutable atlas pair. Never cache the view, labels,
 // marker, actions or user data. Verify both files before reusing their paths.
 const head='<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.round(canvas*2)+'" height="'+Math.round(h*2)+'" viewBox="0 0 '+Math.round(canvas*10)+' '+Math.round(h*10)+'" preserveAspectRatio="none">'
 const stamp812=(s:string)=>{
   let a=2166136261,b=5381
   for(let i=0;i<s.length;i++){
     const n=s.charCodeAt(i)
     a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n
   }
   return (a>>>0).toString(16)+'-'+s.length+'.svg:'+(b>>>0).toString(16)
 }
 const key812='manual451.atlas812'
 const local810=(key:string,source?:string|{light:string,dark:string})=>{
   try{
     const fm=typeof FileManager==='undefined'?(Runtime as any).FileManager:FileManager
     const root=fm?.appGroupDocumentsDirectory
     if(!root||!fm.isLinkSync||!fm.readDirectorySync)return
     const dir=Path.join(root,'LoonRadar504-Atlas810')
     if(!fm.existsSync(dir))fm.createDirectorySync(dir,false)
     if(fm.isLinkSync(dir)||!fm.isDirectorySync(dir))return
     if(!source){
       const old=get(key812)
       if(old?.key!==key)return
       const check=(tag:string)=>{
         if(typeof tag!=='string'||!/^[a-f0-9]{1,8}-[1-9]\d{0,4}\.svg:[a-f0-9]{1,8}$/.test(tag))return
         const path=Path.join(dir,tag.split(':')[0])
         if(!fm.existsSync(path)||fm.isLinkSync(path)||!fm.isFileSync(path))return
         const value=fm.readAsStringSync(path)
         if(value&&value.length<=32768&&value.startsWith(head)&&stamp812(value)===tag&&/^(<path d="[MLQZ0-9., -]+" fill="(none|#[a-fA-F0-9]{6})" stroke="(none|#[a-fA-F0-9]{6})" stroke-width="[0-9]+" stroke-linecap="round" stroke-linejoin="round"\/>)+<\/svg>$/.test(value.slice(head.length)))return path
       }
       const light=check(old.light),dark=light&&check(old.dark)
       if(light&&dark)return {light,dark}
       return
     }
     const file=(value:string,tag:string)=>{
       const name=tag.split(':')[0]
       const path=Path.join(dir,name)
       if(!fm.existsSync(path)){
         if(fm.readDirectorySync(dir,false).length>=12)return
         fm.writeAsStringSync(path,value)
       }
       if(!fm.isLinkSync(path)&&fm.isFileSync(path)&&fm.readAsStringSync(path)===value)return path
     }
     if(typeof source==='string')return file(source,stamp812(source))
     const l=stamp812(source.light),d=stamp812(source.dark)
     const light=file(source.light,l),dark=light&&file(source.dark,d)
     if(light&&dark){
       const old=get(key812)
       if(key&&(!old?.at||old.at>Date.now()||old.at<Date.now()-60000)&&
          (old?.key!==key||old.light!==l||old.dark!==d))save812(key812,{key,light:l,dark:d,at:Date.now()})
       return {light,dark}
     }
   }catch{}
 }
 const background810=()=>{
   if(flat810&&half&&!focus&&canvas>0&&h>0&&canvas<=360&&h<=260){
     try{
       if(track810)track810.path813=true
       if(atlas813===2)return terrain810()
       const crop=[1,canvas,h,dw,dh,offset.x,offset.y,simplifyNative807,
         data.land,data.urban,data.lakes,data.water,data.roads,data.rail,data.divisions,data.relief,data.depth]
       if(atlas813===0){
         // Keep labels, gradients, time, controls and measured counts native.
         // Reuse a tile only across identical projections and appearances.
         const before=Date.now()
         const tile=plate813(stamp812(JSON.stringify([...crop,skin])),skin,()=>
           tile813(canvas,h,(canvas-dw)/2+offset.x,(h-dh)/2+offset.y,sea,paint=>{
             paint813=paint
             try{terrain810()}finally{paint813=undefined}
           }),track810)
         if(track810)track810.tileMs813=Math.max(0,Date.now()-before)
         if(tile){
           const image=<Image filePath={tile.paths} renderingMode="original" resizable frame={{width:canvas,height:h}}/>
           if(image){
             if(track810){track810.tile813=true;track810.warm813=tile.warm}
             return image
           }
         }
       }
       const SVG=(Runtime as any).SVG
       if(SVG){
         const key=skin==='light'||skin==='dark'?'':stamp812(JSON.stringify(crop))
         const warm=key?local810(key):undefined
         if(warm){
           const image=<SVG filePath={warm} renderingMode="original" resizable frame={{width:canvas,height:h}}/>
           if(image){
             if(track810){track810.warm812=true;track810.local810=true;track810.svg810=true}
             return image
           }
         }
         if(track810?.stage813==='余量有限')return terrain810()
         collecting810=true
         terrain810()
         const code=(mode:'light'|'dark')=>{
           const color=(v:any)=>v==='clear'?'none':typeof v==='string'?v:v[mode]
           const tags=vectors810.map(({d,fill,stroke,lineWidth})=>
             '<path d="'+d+'" fill="'+color(fill)+'" stroke="'+color(stroke)+'" stroke-width="'+Math.round(lineWidth*10)+'" stroke-linecap="round" stroke-linejoin="round"/>').join('')
           return head+tags+'</svg>'
         }
         const light=code('light')
         if(vectors810.length&&light.length<=32768&&!/NaN|Infinity/.test(light)){
           const source=skin==='light'?light:skin==='dark'?code('dark'):{light,dark:code('dark')}
           const filePath=local810(key,source)
           if(track810)track810.local810=!!filePath
           const image=<SVG {...(filePath?{filePath}:{code:source})} renderingMode="original" resizable frame={{width:canvas,height:h}}/>
           if(image){if(track810)track810.svg810=true;return image}
         }
       }
     }catch{}finally{collecting810=false}
   }
   return terrain810()
 }
 return <ZStack frame={{width:canvas,height:h}} clipShape={{type:'rect',cornerRadius:0}}>
  <RoundedRectangle cornerRadius={0} fill={sea} frame={{width:canvas,height:h}}/>
  {background810()}
  <RoundedRectangle cornerRadius={0} fill={gradient} frame={{width:canvas,height:h}}/>
  {labels()}
  {packed810&&!focus&&!neutral?
   <Capsule frame={{width:25,height:25}} offset={offset} fill={{
     center:'center',startRadius:0,endRadius:12.5,stops:[
       {location:0,color:pin},{location:.26,color:pin},{location:.26,color:'#FFFFFF'},
       {location:.42,color:'#FFFFFF'},{location:.42,color:halo(0.3236)},
       {location:.66,color:halo(0.3236)},{location:.66,color:halo(0.11)},{location:1,color:halo(0.11)}
     ]}}/>:[
  focus?null:<Capsule offset={offset} fill={glow} opacity={.11} frame={{width:25,height:25}}/>,
  <Capsule offset={offset} fill={glow} opacity={.24} frame={{width:size+6,height:size+6}}/>,
  <Capsule offset={offset} fill="#FFFFFF" frame={{width:size,height:size}}/>,
  <Capsule offset={offset} fill={pin} frame={{width:size-4,height:size-4}}/>]}
  {focus&&caption&&h>=340?<Text font={10} fontWeight="semibold" foregroundStyle={history?geo:green} lineLimit={1}
   frame={{maxWidth:142}} padding={{horizontal:8,vertical:4}} background={<Capsule fill={theme500.card}/>}
   offset={{x:offset.x,y:offset.y+25}}>{caption}</Text>:null}
 </ZStack>
}

// Keep snapshot freshness separate from the independently confirmed tunnel clock.
function snapshotStyle556(stamp:number,health:number){
  const age=Date.now()-stamp
  const valid=Number.isFinite(stamp)&&stamp>0&&age>=0
  const extOn=typeof maintenanceOn==='function'&&maintenanceOn()
  const overdue=valid&&extOn&&age>=period523()*120000
  const stale=!valid||health>=2||age>=3600000||overdue
  const delayed=stale||health===1||age>=1200000
  const color=!valid?red:delayed?amber:blue
  const fill:Tone811=!valid?{light:'#FDE8EB',dark:'#48262E'}:delayed?{light:'#FFF1E1',dark:'#483226'}:theme500.soft
  return {valid,color,fill,warning:stale?(extOn?'待触发':'待刷新'):''}
}
function modeTint556(mode:string){
  if(mode==='全局代理')return purple
  if(mode==='全局直连')return green
  if(/失败|授权|检查权限|检查端口/.test(mode))return red
  if(/缓存|部分|待刷新/.test(mode))return amber
  return mode==='自动分流'||mode==='已连接'?blue:muted
}

// The four widget families share a 22 pt header. Reserve space for both timers
// so a new digit or a switch to relative time cannot move the settings link.
function headerLayout556(small:boolean){
  const raw=Number((Runtime as any).Widget?.displaySize?.width)
  const w=Number.isFinite(raw)&&raw>0?raw:small?155:340
  const narrow=small||w<350,roomy=!small&&w>=371,wide=!small&&w>=460
  const tiny=small?w<155:w<310,micro=small&&w<139
  return {
    small,tiny,micro,narrow,roomy,wide,tight:small||w<334,
    wave:small?w>=135:w>=316,
    spacing:tiny?2:w<356?3:w<381?4:6,
    title:tiny?52:wide?74:w>=324||small?65:60,
    version:tiny?22:wide?33:26,
    mode:small?micro?29:tiny?32:35:tiny?33:narrow?37:wide?45:roomy?40:39,
    timer:small?micro?37:tiny?39:42:tiny?39:narrow?42:wide?55:roomy?47:45
  }
}
function dateLabel770(){
  try{return (Runtime as any).DateLabel}catch{return undefined}
}
// Both moving clocks are native labels. The optional one-shot reference
// replaces exactly one label, never the header, hit targets or timeline.
function sampledClock813(start:number){
  const total=Math.max(0,Math.floor((Date.now()-start)/1000))
  const m=Math.floor(total/60),h=Math.floor(m/60)
  const two=(n:number)=>String(n).padStart(2,'0')
  return (h?h+':'+two(m%60):String(m))+':'+two(total%60)
}
export function TunnelClock(p:{evidence813?:{leaf813?:number},clock813?:number,startedAt?:number,seconds?:number,stamp:number,health:number,compact?:boolean,layout?:ReturnType<typeof headerLayout556>}){
  const Timer=dateLabel770()
  const start=Number(p.startedAt)
  const valid=start>=1000000000000&&start<=p.stamp&&p.stamp<=Date.now()&&Number.isFinite(start)
  const {tone,label}=tunnelBadge(p.seconds??(valid?Math.floor((p.stamp-start)/1000):undefined),p.stamp,p.health)
  const consistent=p.seconds==null||Math.abs((p.stamp-start)/1000-p.seconds)<60
  const live=Timer&&valid&&consistent&&tone!=='muted'
  const color=!live?muted:tone==='new'?blue:green
  const s=p.layout||headerLayout556(!!p.compact)
  const font=s.tiny?8:s.narrow?8.8:s.wide?11:s.roomy?9.8:9.3
  const icon=s.tiny?8:s.narrow?9:s.roomy?11:10
  let Interval:any
  if(live&&p.clock813===2)try{Interval=(Runtime as any).TimerIntervalLabel}catch{}
  // Record the leaf that was actually assembled, even when an older
  // runtime falls back or a stale tunnel suppresses live time.
  if(p.evidence813)p.evidence813.leaf813=!live?3:p.clock813===1?1:Interval?2:0
  return <HStack spacing={s.roomy?3:2}>
    <Image systemName={live?'clock':'clock.badge.exclamationmark'} font={icon} frame={{width:icon,height:12}} foregroundStyle={color}/>
    {live&&p.clock813===1?<Text font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.7} frame={{width:s.timer}}>{sampledClock813(start)}</Text>:
     live&&Interval?<Interval from={new Date(start)} to={new Date(Math.max(Date.now()+7*86400000,start+365*86400000))} countsDown={false} showsHours font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.7} frame={{width:s.timer}}/>:
     live?<Timer date={new Date(start)} style="timer" font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.7} frame={{width:s.timer}}/>:
      <Text font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.75} frame={{width:s.timer}}>{label}</Text>}
  </HStack>
}
export function Fresh491(p:any){
  const opt=p.options||display500()
  const s=p.layout||headerLayout556(!!p.small)
  const state=p.state||snapshotStyle556(p.stamp,p.health||0)
  const {valid,color,fill}=state
  const mini=s.small,button=p.action!=null,readOnly=p.action===3
  const showTime=opt.clock&&(!button||!mini)
  if(!button&&!opt.dot&&!showTime)return null
  const Relative=showTime&&valid&&dateLabel770()
  const moving=Relative&&relative491()
  const date=new Date(p.stamp)
  const time=valid?[date.getHours(),date.getMinutes()].map(x=>String(x).padStart(2,'0')).join(':'):'无数据'
  const font=s.tiny?8:s.narrow?9:s.wide?11:s.roomy?10:9.5
  const icon=mini?12:s.narrow?10:s.roomy?12:11
  const dot=mini&&!button&&showTime
  const glyph=button?(p.action===2?'arrow.up.right':'arrow.clockwise'):dot?'circle.fill':'clock.arrow.circlepath'
  const symbolSize=button?icon:dot?4:8
  const showIcon=!readOnly&&(button?opt.dot||!showTime||p.action===2:opt.dot)
  const caption=showTime&&valid&&!!p.source&&!s.narrow&&(!moving||s.roomy)&&!readOnly
  const pad=caption&&moving?3:s.narrow?4:s.roomy&&!moving?6:5
  const timerWidth=mini?s.tiny?30:33:s.tight?34:s.narrow?36:s.roomy?38:37
  return <HStack spacing={dot?1:s.narrow||caption&&moving?2:3} frame={button?(showTime?{height:22}:{width:22,height:22}):undefined} padding={button&&showTime?{horizontal:pad}:undefined} background={button&&!readOnly?(p.compact814?pill814(fill):<Capsule fill={fill}/>):undefined}>
    {readOnly?<Text font={8} lineLimit={1} foregroundStyle={muted}>只读</Text>:null}
    {caption?<Text font={moving?8:8.5} fontWeight="medium" foregroundStyle={color} lineLimit={1} minScaleFactor={.75}>{p.source}</Text>:null}
    {showIcon?<Image systemName={glyph} font={symbolSize} foregroundStyle={color} frame={{width:symbolSize,height:button?14:10}}/>:null}
    {!showTime?null:moving?<Relative date={date} style="timer" monospacedDigit font={font} fontWeight="semibold" foregroundStyle={color} lineLimit={1} minScaleFactor={0.65} frame={{width:timerWidth}}/>:
      <Text font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.72}>{time}</Text>}
    {moving&&!s.tight?<Text font={8} foregroundStyle={color} lineLimit={1}>前</Text>:null}
  </HStack>
}
export function PanelHeader(p:any){
  const mode531=controlMode(),mini=!!p.small,health=p.health||0
  // Header time describes the counters. Intent receipts always identify the original frame.
  const counters=!mini&&p.counterAt680!=null
  const shown=counters&&p.counterAt680||p.stamp
  const s=headerLayout556(mini),options=display500(),state=snapshotStyle556(shown,health)
  const version=options.version?<Text font={s.tiny?6.5:s.wide?9:7.5} fontWeight="medium" lineLimit={1} minScaleFactor={0.76} frame={{width:s.version}} foregroundStyle={{light:'#657589',dark:'#93A5BC'}}>{radarLabel}</Text>:null
  const nameFont=s.tiny?9.5:s.wide?13:s.title===60?10.5:ui542.brand
  const markSize=s.tiny?10:s.narrow?11:s.wide?15:13
  const brand=<HStack spacing={s.narrow?2:3}>
    {s.wave?<Image systemName="waveform.path.ecg" font={markSize-1} frame={{width:markSize,height:16}} foregroundStyle={blue}/>:null}
    <Text font={nameFont} fontWeight="bold" foregroundStyle={ink} lineLimit={1} frame={{width:s.title}} minScaleFactor={p.mark?0.6:0.78}>{p.instanceCode||(p.mark?'Loon Radar '+p.mark.slice(0,2):'Loon Radar')}</Text>
    {version&&state.warning?<VStack spacing={0} frame={{width:s.version,height:22}}>
      {version}
      <Text font={s.tiny?6.5:7.5} fontWeight="semibold" lineLimit={1} minScaleFactor={.76} foregroundStyle={state.color}>{state.warning}</Text>
    </VStack>:version}
  </HStack>
  const refresh=()=><Fresh491 compact814={p.compact814} action={mode531} layout={s} options={options} state={state} health={health} stamp={shown} source={counters?(p.counterAt680?'统计':'快照'):''}/>
  const snapshot=tapControl('base',()=><Button intent={Base532Intent({family:String((Runtime as any).Widget?.family||'systemLarge'),slot:p.slot||'默认',stamp:Number(p.stamp)||0,frame:Number(p.frame532)||0})} buttonStyle="plain">{refresh()}</Button>,refresh)
  const clock=p.preparedClock813??<TunnelClock clock813={p.clock813} layout={s} startedAt={p.startedAt} seconds={p.uptime} stamp={p.tunnelStamp??p.stamp} health={p.tunnelHealth??health}/>
  const modeColor=modeTint556(p.mode)
  const label=<Text font={s.micro?7.2:s.tiny?8:mini?8.6:s.narrow?9:s.wide?11:9.6} fontWeight="medium" foregroundStyle={modeColor} lineLimit={1} minScaleFactor={0.75} frame={{width:s.mode}}>{p.mode}</Text>
  if(mini){
    const show=options.clock||options.dot
    return <VStack spacing={s.tiny?3:5}>
      <HStack spacing={2}>{brand}<Spacer minLength={0}/>{snapshot}</HStack>
      <HStack spacing={s.tiny?1:2}>
        {label}<Spacer minLength={0}/>{clock}
        {show?<Spacer minLength={0}/>:null}
        {show?<Fresh491 layout={s} options={options} state={state} health={health} stamp={p.stamp}/>:null}
      </HStack>
    </VStack>
  }
  return <HStack spacing={counters&&!s.wide?Math.min(s.spacing,3):s.spacing}>
    {brand}{snapshot}<Spacer minLength={0}/>
    {clock}{divider(12)}
    {mode531===3?label:<Link url="loon://"><HStack spacing={2} frame={{height:22}}>
      {label}<Image systemName="chevron.right" font={s.narrow?7:8} foregroundStyle={modeColor} frame={{width:s.narrow?5:6,height:10}}/>
    </HStack></Link>}
    {mode531!==3?<Link url={p.setupURL}><Image systemName="gearshape" font={s.narrow?12:13} foregroundStyle={muted} frame={{width:s.roomy?22:20,height:22}}/></Link>:null}
  </HStack>
}
// Root policy shared with the p1 data card. Preserve the native modifier
// order and direct child list of each layout, including the live clock.
export function portraitColumn814(canvas:JSX.Element,spacing:number,inset:number,standard?:{instant:boolean}){
  const frame={maxWidth:'infinity' as const,maxHeight:'infinity' as const}
  if(!standard)return {spacing,padding:inset,frame,background:canvas}
  return {...(standard.instant?{contentTransition:'identity' as const}:{}),
    spacing,padding:{horizontal:12,vertical:inset},background:canvas,frame:{...frame,alignment:'center' as const}}
}

export function Radar(p:{block620?:undefined} & Record<string,unknown>):JSX.Element
export function Radar(p:Record<string,unknown>):JSX.Element|(()=>JSX.Element)
export function Radar(p:any) {
  const block=p.block620||((_:string,_w:number,v:any)=>()=>v)
  const last = p.report
  const tall=!!p.portrait
  const height=p.height528||Number((Runtime as any).Widget?.displaySize?.height)||550
  const short=height<(tall?555:363)
  const rowGap=short?4:height>=(tall?590:371)?7:ui542.gap
  const tileGap=short||tall?4:5,inset=short?6:8
  const tileY=short||tall?3:3.5
  const edge=short?4:tall?height>=590?9:6:height>=371?7:5
  const halfMap=p.display550?.style==='map'&&!p.mini550
  const sections814=tall&&halfMap&&p.render814>=1&&typeof p.composeTraffic814==='function'
  const packed810=sections814&&p.render814===2
  const rawIP=last?.ip
  const ipAt=Number(last?.ipWhen),now=Date.now()
  const validIP=Number.isFinite(ipAt)&&ipAt>0&&ipAt<=now
  const ipAge=validIP?now-ipAt:Infinity
  const expired=!!last?.cached||ipAge>=3600000
  const uncertain=!!last?.routeUnverified||!!last?.ipError||last?.verification==='待检测'||/冲突|分歧/.test((last?.verification||'')+(rawIP?.kind||''))
  // History must come from the route-matched cache, never the selected group label.
  const known=!!last?.matched570&&validIP&&ipAge<7200000
  const cityCode=/^([A-Z]{2})(?: |$)/.exec(rawIP?.city||'')?.[1]
  const untrusted=uncertain||!validIP||ipAge>=7200000||last?.matched570===false||
    (expired&&!known)||!!(cityCode&&rawIP?.code&&cityCode!==rawIP.code)
  const ip=halfMap&&untrusted?undefined:rawIP
  const verify=!ip?'待检测':ipAge>=7200000?'待重测':expired?'缓存':last?.verification||'待核对'
  const checks:string[] = last?.results ?? []
  const stamp=!ip?'待检测':validIP?new Date(ipAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'待核对'
  const rechecked=ip&&validIP&&last?.ipRechecked>ipAt&&last.ipRechecked<=now&&!last.routeUnverified
  const ipNote=ipAge>=7200000?'待重新检测':expired?'历史采样':rechecked?'复核 '+new Date(last.ipRechecked).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):ip&&last?.ipWhen?'采样 '+stamp:''
  const dns = (d:any)=>d?.ok?'✓':d?.empty?'无记录':d?.timeout?'超时':d?'异常':'—'
  const speed=p.downTest??speedReading(p.rows)
  const lightTap={family:String((Runtime as any).Widget?.family||'systemLarge'),slot:p.slot||'默认',stamp:Number(p.stamp)||0,frame:Number(p.frame532)||0}
  const lightHint=typeof lightHint549==='function'?lightHint549(lightTap.family,lightTap.slot,speed):''
  const reading=p.result??measurement(p.rows)
  const delay=reading.value==='点刷新'?'待测速':reading.value
  const tested=reading.time
  const ms=/^\d+ ms$/.test(delay)?parseInt(delay,10):null
  const delayInk:Tone811=reading.age>=3&&tested?muted:reading.age>=1&&tested?{light:'#54758A',dark:'#A0B7C9'}:ms==null?(/超时|失败/.test(delay)?red:muted):ms<=100?green:ms<=200?blue:ms<=400?amber:red
  const downStamp559=speed.time&&speed.deep&&speed.ok?speed.time+' · 深测值':speed.time
  const downloadLabel559=controlMode()===3?downStamp559||'暂无记录':lightHint||
    ((speed.time?speed.deep&&speed.ok?downStamp559:speed.time+' · 轻测':'轻测 ≤4 MiB')+' ›')
  const speedInk:Tone811=speed.old||speed.age>=3?muted:speed.age>=1?{light:'#54758A',dark:'#A0B7C9'}:speed.ok?blue:speed.time?red:blue
  // Inset the value and caption inside the full native hit area.
  const actionNote=(label:string,color:typeof blue,width:number)=>
    <Text font={ui542.caption} fontWeight="medium" monospacedDigit foregroundStyle={color} lineLimit={1}
      minScaleFactor={.6} frame={{width:width-6,height:12}}>{label}</Text>
  const measurementTile=(download:boolean,native=false,span=0,hit=0,brief=false)=>{
    const color=download?speedInk:delayInk
    const unit=download?(speed.ok?'Mbps':''):(ms!=null?'ms':'')
    const value=download?(speed.ok||speed.time?speed.value:controlMode()===3?'待测速':speed.reason==='线路不符'?'重新测速':'点击测速'):(ms==null?delay:String(ms))
    const old=download?speed.time&&(speed.old||speed.age>=0.5):tested&&reading.age>=0.5
    // Leave a failed, busy or throttled attempt visible. The detail keeps the exact time.
    const clock=download?speed.time:tested
    const simple=download?speed.ok&&clock&&(!lightHint||/ · 轻测 ›$| 历史 · 重试 ›$/.test(lightHint)):tested
    const note=brief&&simple?(old?'旧 ':'')+clock.replace(/(:\d\d):\d\d$/,'$1')+(download&&speed.deep?' 深测':''):
      download?downloadLabel559:controlMode()===3?tested||'暂无记录':(tested?tested+' · 重测':'点测延迟')+' ›'
    const compactValue=brief&&unit&&(value.length>=4||span<70)
    const joinUnit=packed810&&unit&&span>=70&&!compactValue
    return <VStack spacing={2} frame={span?{width:span,height:hit}:column} background={native&&!span?<RoundedRectangle cornerRadius={6} fill={theme500.card}/>:undefined}>
      <HStack spacing={compactValue?1.5:2} frame={brief?{width:span-8,height:18}:{height:18}}>
        <Image systemName={download?'arrow.down.circle.fill':'bolt.fill'} font={compactValue?9.5:brief?11:span?10:11} foregroundStyle={color}/>
        {joinUnit?<Text lineLimit={1} minScaleFactor={.62} foregroundStyle={color}
          styledText={{content:[{content:value,font:brief?16:13.5,fontWeight:'bold',monospacedDigit:true},
          {content:' '+unit,font:8.3,fontWeight:'semibold'}]}}/>:
        <Text font={brief&&unit?(compactValue?(span<64?12:14):16):span?(unit?13.5:10.5):15} fontWeight="bold" monospacedDigit foregroundStyle={span&&download&&!speed.ok&&!speed.time&&speed.reason==='线路不符'?ink:color} lineLimit={1} minScaleFactor={0.62}>{value}</Text>}
        {unit&&!joinUnit?<Text font={compactValue?7.5:span?8.3:9} fontWeight="semibold" foregroundStyle={color} lineLimit={1} minScaleFactor={.8}>{unit}</Text>:null}
      </HStack>
      {span?actionNote(note,old?amber:brief&&simple?muted:blue,span):<Text font={ui542.caption} monospacedDigit foregroundStyle={old?amber:blue} lineLimit={1} minScaleFactor={.65} frame={{height:12}}>{note}</Text>}
    </VStack>
  }
  const profile=p.display550||{style:'info',skin:'auto'}
  const focused=profile.style==='ip',mini=!!p.mini550
  const width=Number((Runtime as any).Widget?.displaySize?.width)||340
  const available=Math.max(184,Math.min(720,width-24-inset*2))
  const narrow=available<291
  const confirmed=known&&rechecked&&now-last.ipRechecked<1800000&&last.ipRechecked>(last.failed570||0)
  const history=expired&&!confirmed?(last?.failed570?2:1):0
  const ready=ip&&!uncertain&&(!expired||known)&&!p.light&&!p.stable&&profile.style!=='info'
  const info=ready?atlasEntry550(ip,profile.region):undefined
  // Never carry maps between widget runs. Only the pure background may
  // survive a same-run rebuild. The detail link and intents always rebind.
  const mapView700=(entry:NonNullable<typeof info>,w:number,h:number,skin:string,focus=false,caption='',state=0,end=0,half=false)=>{
    const memo=p.mapFrame700
    const key=JSON.stringify([entry.key,w,h,skin,focus,caption,state,end,half,!!p.flat810,p.atlas813,packed810])
    if(memo?.key===key)return memo.view
    if(memo){memo.svg810=false;memo.local810=false;memo.warm812=false;memo.tile813=false;memo.warm813=false;memo.tileMs813=undefined;memo.stage813=undefined;memo.path813=false}
    const view=region550(entry,w,h,skin,focus,caption,state,end,half,half,!!p.flat810,memo,p.atlas813,packed810)
    if(memo){memo.key=key;memo.view=view;memo.bitmap=undefined}
    return view
  }
  const focusPanel=focused&&!mini
  const hasMini=!!info&&!focusPanel
  const shade=uncertain||expired
  const tint=shade?muted:ip?.risk==='高风险'?red:ip?.risk==='中风险'?amber:ip?.risk==='低风险'?green:muted
  const kind=ip?.kind==='未知'?(ip.networkKind||'未分类'):ip?.kind||'—'
  const pending=halfMap&&!ip
  const place=pending?'待定位':cityLabel(ip?.city||(halfMap&&ip?.code)||last?.ipError||(last?.ipWhen?'未获取':'待检测'))
  const origin=pending?'出口 IP':last?.source||'出口 IP'
  const mapState=(info||halfMap&&ip)&&expired?(confirmed?'复核一致':history===2?'历史 · 待复查':'历史采样'):''
  const status=pending?(last?.ipError==='出口变化'?'出口变化':last?.routeUnverified?'线路待核':
    rawIP||last?.ipError?'待复查':'待检测'):last?.routeUnverified?'线路待核':uncertain&&ip?'出口待核':mapState||verify
  const dnsName=last?.a||last?.aaaa?(last.dnsOld?'旧 ':'')+(['缓存','未知'].includes(last.a?.kind)?'DNS':last.a?.kind||'DNS'):'DNS 未检测'
  const dnsValue=last?.a||last?.aaaa?dnsName+' · A '+dns(last.a)+'  AAAA '+dns(last.aaaa):dnsName
  const left=Math.floor(available*.406)
  const confirmTint=uncertain?amber:mapState?confirmed?green:history===2?muted:amber:expired?muted:verify.includes('源核对')?green:ink
  const verificationIcon=uncertain?'exclamationmark.circle':!ip?'questionmark.circle':
    expired&&!confirmed?'clock':status.includes('待')?'questionmark.circle':'checkmark.seal'
  const sampleLabel=controlMode()===3?'IP 采样':last?.cached?'复查 IP':ip?'IP 采样':'测 IP'
  const sampleTime=pending?(controlMode()===3?'待核':rawIP||last?.ipError?'重试':'检测'):!ip&&last?.ipError?(controlMode()===3?'未获取':'重试'):ip&&expired&&validIP?'旧 '+stamp:stamp
  const sampling=()=> <HStack spacing={3} padding={{horizontal:5}} frame={{height:short?17:19,maxWidth:'infinity'}} background={<Capsule fill={theme500.lavender}/>}>
    {controlMode()===3?null:<Image systemName="arrow.clockwise" font={8} foregroundStyle={purple}/>}
    <Text font={ui542.caption} fontWeight="medium" lineLimit={1} minScaleFactor={.65} foregroundStyle={purple}>{sampleLabel}</Text>
    <Text font={9} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={.6} foregroundStyle={expired&&ip?amber:purple}>{sampleTime}</Text>
  </HStack>
  const tiny=(str:string,color:any=muted,weight:'medium'|'semibold'='medium')=><Text font={ui542.caption} fontWeight={weight} lineLimit={1} minScaleFactor={.64} foregroundStyle={color}>{str}</Text>
  const ipButton=()=>tapControl('ip',()=><Button intent={IPRefreshIntent(lightTap)} buttonStyle="plain">{sampling()}</Button>,sampling)
  const overview=()=> <HStack spacing={narrow?3:5} frame={{maxWidth:'infinity',height:short?51:54}} padding={{horizontal:inset,vertical:short?6:7}} background={panel()}>
    <VStack alignment="leading" spacing={short?2:3} frame={{width:left,alignment:'leading'}}>
      <HStack spacing={3} frame={{height:16}}>
       <Text font={narrow?11.5:13} fontWeight="bold" foregroundStyle={ink} lineLimit={1} minScaleFactor={.62}>{place}</Text>
       {ip?<Text font={ui542.caption} lineLimit={1} minScaleFactor={.68} fontWeight="medium" foregroundStyle={uncertain?amber:muted} padding={{horizontal:3,vertical:1}} background={<RoundedRectangle cornerRadius={4} fill={theme500.tile}/>}>{kind}</Text>:null}
      </HStack>
      <HStack spacing={4} frame={{height:11}}>
       {ip?tiny(ip.asn||shortISP(ip),blue,'semibold'):null}
       {tiny(rechecked&&!expired?origin+' · '+ipNote:origin)}
      </HStack>
      {ipButton()}
    </VStack>
    {divider(short?40:45)}
    <VStack alignment="leading" spacing={3} frame={flex}>
      <HStack spacing={3} frame={{height:14}}>
       {tiny('估算风险')}
       <Spacer minLength={0}/>
       {tiny(ip?.risk||'未知',tint,'semibold')}
      </HStack>
      <HStack spacing={3} frame={{height:13}}>
       <Image systemName={verificationIcon} font={10} foregroundStyle={confirmTint}/>
       {tiny(status,confirmTint,'semibold')}
      </HStack>
      <Text font={9} fontWeight="medium" foregroundStyle={muted} lineLimit={1} minScaleFactor={.6} frame={{height:13}}>{dnsValue}</Text>
    </VStack>
    {gauge(ip?.score,shade||ip?.risk!=='低风险',p.light||p.stable)}
  </HStack>
  const groupName=groupLabel(p.rows)
  const testControl=(download:boolean,span=0,hit=0,brief=false)=>{
    const frame=span?{width:span,height:hit}:column
    if(groupName==='请选组'){
      const hint=tiny(download?'暂不可测':'等待选组')
      return span?<VStack frame={frame}>{hint}</VStack>:hint
    }
    const body=()=>measurementTile(download,false,span,hit,brief)
    return download?tapControl('download',()=><Button intent={DownloadIntent(lightTap)} buttonStyle="plain" frame={frame}>{measurementTile(true,true,span,hit,brief)}</Button>,body):
      tapControl('latency',()=><Button intent={RefreshIntent(mini?undefined:lightTap)} buttonStyle="plain" frame={frame}>{body()}</Button>,body)
  }
  const selectGroup=()=> <VStack spacing={2} frame={column}>
   {tiny('测速策略')}{tiny(p.rows?'选择测速组 ›':'检查连接 ›',blue,'semibold')}
  </VStack>
  const speedRow=()=> <HStack spacing={4} padding={{horizontal:6,vertical:short?4:6}} background={panel()}>
    {groupName==='请选组'?controlMode()===3?selectGroup():<Link url={p.setupURL} frame={column}>{selectGroup()}</Link>:
     <VStack spacing={2} frame={column}>
      <HStack spacing={3} frame={{height:16}}>
       <Image systemName="point.3.connected.trianglepath.dotted" font={10} foregroundStyle={purple}/>
       <Text font={ui542.title} fontWeight="bold" lineLimit={1} minScaleFactor={.68} foregroundStyle={ink}>{currentGroup()||'测速策略'}</Text>
      </HStack>
      <Text font={9.5} fontWeight="semibold" lineLimit={1} minScaleFactor={.68} foregroundStyle={purple} frame={{height:13}}>{groupName}</Text>
     </VStack>}
    {divider(25)}
    {testControl(false)}
    {divider(25)}
    {testControl(true)}
  </HStack>
  // One surface for the exit, selected test route and three independent intents.
  const networkCard=()=>{
    const w=available+inset*2
    const h=mini?Math.max(92,Math.min(118,Math.floor(height-30))):short?107:rowGap===7?118:117
    const tight=h<116,smallText=narrow||tight
    const text=(s:string,sz:number,c:any=ink,bold=false)=><Text font={sz} fontWeight={bold?'semibold':'medium'} foregroundStyle={c} lineLimit={1} minScaleFactor={.64}>{s}</Text>
    const tag=smallText?8.6:9.5
    const route=groupName==='请选组'
    const routeName=groupName.replace(/^[\u{1F1E6}-\u{1F1FF}]{2}\s*/u,'')||groupName
    const compact=(s:string,n:number)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s
    const safe=!shade&&ip?.risk==='低风险'
    const badge:Tone811=safe?{light:'#E0F5ED',dark:'#173E39'}:!shade&&ip?.risk==='高风险'?{light:'#FDE8EB',dark:'#48262E'}:
      !shade&&ip?.risk==='中风险'?{light:'#FFF1E1',dark:'#483226'}:theme500.tile
    // Layout follows the chosen mode even if the map file or detail URL is unavailable.
    if(halfMap){
      const mapW=w/2,bleed=mapW*1.13
      const leading=narrow?7:12,inner=mapW-leading-(narrow?4:9)
      const topH=tight?29:32,summaryH=tight?22:24,keyH=tight?40:44
      const keyW=(inner-.5)/2
      // Only short display fields travel with this snapshot. No IP, route object or persistent state.
      const field=(v:any)=>compact(String(v??'—').slice(0,128).replace(/\S*::\S*|[\x00-\x1f\x7f]|https?:\/\/\S+|(?:\d{1,3}\.){3}\d{1,3}|(?:[\da-f]{0,4}:){3,}[\da-f:]+/gi,'…'),36)
      let url=''
      try{
        const oldLag=tested&&reading.age>=.5
        const failed=speed.failed||speed.reason==='沿用历史'
        const oldDownload=speed.time&&(speed.old||speed.age>=.5)
        const downloadAt=downStamp559?(failed?'上次失败，旧 ':oldDownload?'旧 ':'')+downStamp559:'—'
        const data=[place,ip?.asn||shortISP(ip),kind,origin,status,ip?.risk||'未知',ip?.score,
          compact(field(currentGroup()||'测速策略'),10),routeName,dnsValue,delay,oldLag?'旧 '+tested:tested||'—',
          speed.ok?speed.value+' Mbps':speed.reason||speed.value,downloadAt].map(field)
        const name=(Script as any).name||(Script as any).metadata?.name||'Loon Radar Share 504'
        url=Script.createRunURLScheme(name,{view:'exit690',sample:JSON.stringify([...data,ip?ipAt:0,rechecked?last.ipRechecked:0,last?.dnsWhen||0])})
      }catch{}
      // Preserve the complete place in the detail even on a narrow device.
      const areaTitle=place.split(' · ')[0]
      const city=place.slice(areaTitle.length+3)
      const title=Array.from(place).length<=(narrow||expired?7:11)?place:areaTitle
      const ipRow=()=> <HStack spacing={3} frame={{width:inner,height:topH}}>
        <Text font={narrow?16:19} fontWeight="bold" foregroundStyle={ink} lineLimit={1} minScaleFactor={.55}>{title}</Text>
        <Spacer minLength={0}/>
        <HStack spacing={3} padding={{horizontal:narrow?4:6,vertical:3}} background={sections814?pill814(expired?theme500.tile:theme500.soft):<Capsule fill={expired?theme500.tile:theme500.soft}/>}>
          {controlMode()===3?null:<Image systemName="arrow.clockwise" font={9} foregroundStyle={expired?amber:blue}/>}
          {text('IP '+sampleTime,tag,expired?amber:blue,true)}
        </HStack>
      </HStack>
      const dnsFault=[last?.a,last?.aaaa].find(q=>q&&!q.ok&&!q.empty)
      const risk=ip?.risk&&ip.risk!=='未知'?ip.risk:'风险待核'
      const warning=last?.dnsOld?'DNS 缓存':dnsFault?'DNS '+dns(dnsFault):''
      const caution=expired&&(ip?.risk==='高风险'||ip?.risk==='中风险')
      const summary=block('出口',inner,<HStack spacing={3} frame={{width:inner,height:summaryH}}>
        <HStack spacing={2} padding={{horizontal:5,vertical:2}} background={sections814?pill814(badge):<Capsule fill={badge}/>}>
          {safe?<Image systemName="checkmark.shield" font={tag} foregroundStyle={tint}/>:null}
          {text(pending?status:caution?'旧'+ip?.risk:mapState||risk,tag+.5,caution?amber:expired?confirmTint:tint,true)}
        </HStack>
        <Spacer minLength={0}/>
        {warning?text(warning,tag,amber,true):ip?.score==null?text('未评分',tag,muted):<HStack spacing={4}>
          {text('纯净度',tag+.5,muted)}
          <Text font={smallText?12:14} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={.65} foregroundStyle={purityTint558(ip?.score,shade||!safe)}>{String(ip?.score??'—')}</Text>
        </HStack>}
      </HStack>)
      // Draw once behind both halves. Keep the link and all three intents outside static layers.
      const view=mapView700(info||world780,mapW,h,profile.skin,false,info?city:'',info?history:0,0,true)
      const map=info?block('地图',bleed,view,h):()=>view
      const backdrop=()=> <HStack spacing={0} frame={{width:w,height:h,alignment:'trailing'}} background={sections814?plate814():panel()} clipShape={{type:'rect',cornerRadius:ui542.radius}}>
        {map()}
      </HStack>
      return ()=> <HStack spacing={0} frame={{width:w,height:h}} background={backdrop()}>
        <VStack spacing={tight?2:3} alignment="leading" frame={{width:inner}} padding={{leading}}>
          {tapControl('ip',()=><Button intent={IPRefreshIntent(lightTap)} buttonStyle="plain">{ipRow()}</Button>,ipRow)}
          {summary()}
          <Capsule frame={{width:inner,height:.6}} fill={theme500.line}/>
          <HStack spacing={0} frame={{width:inner,height:keyH}}>
            {route&&controlMode()!==3?<Link url={p.setupURL} frame={{width:keyW,height:keyH}}>{selectGroup()}</Link>:testControl(false,keyW,keyH,true)}
            {divider(29)}
            {testControl(true,keyW,keyH,true)}
          </HStack>
        </VStack>
        <Spacer minLength={0}/>
        {url&&controlMode()!==3?<Link url={url}><RoundedRectangle cornerRadius={ui542.radius} frame={{width:mapW,height:h}} fill={theme500.card} opacity={.012}/></Link>:null}
      </HStack>
    }
    const side=narrow?6:10
    const body=Math.round(w*(narrow?.684:.657))-side
    const gap=narrow?4:7
    const col1=Math.floor((body-gap)*.53),col2=body-gap-col1
    const leftFrame={width:col1,alignment:'leading' as const},rightFrame={width:col2,alignment:'leading' as const}
    const first=tight?17:20,other=tight?13:14
    const selector=()=> <HStack spacing={narrow?2:3} frame={{...leftFrame,height:other}}>
      <Image systemName="point.3.connected.trianglepath.dotted" font={tag+1} foregroundStyle={purple}/>
      {route?text(p.rows?'选择测速组 ›':'检查连接 ›',tag,blue,true):text(compact(currentGroup()||'测速策略',narrow?5:7),tag+.35,ink,true)}
      {route?null:<Image systemName="chevron.right" font={7} foregroundStyle={muted}/>}
      {route?null:text(compact(routeName,narrow?3:4),tag+.25,purple,true)}
    </HStack>
    const resultDNS=(q:any)=>text(dns(q),tag-0.45,last?.dnsOld||!q?muted:q.ok?green:amber,true)
    const hero=hasMini&&h>=105
    const selectedRoute=route&&controlMode()!==3?<Link url={p.setupURL}>{selector()}</Link>:selector()
    const dnsRow=<HStack spacing={narrow?2:3} frame={{width:col2,height:other,alignment:'leading'}}>
          {text(dnsName,tag-.4,muted)}
          {last?.a||last?.aaaa?text('A',tag-.4,ink,true):null}
          {last?.a||last?.aaaa?resultDNS(last.a):null}
          {last?.a||last?.aaaa?text('AAAA',tag-.5,muted):null}
          {last?.a||last?.aaaa?resultDNS(last.aaaa):null}
        </HStack>
    const confirmation=<HStack spacing={3} frame={{width:col2,height:other,alignment:'leading'}}>
          <Image systemName={verificationIcon} font={tag+2} foregroundStyle={confirmTint}/>
          {text(status,tag+.25,confirmTint,true)}
        </HStack>
    const score=hasMini?<Text font={smallText?11.5:13.5} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={.66} foregroundStyle={purityTint558(ip.score,shade||ip.risk!=='低风险')}>{String(ip.score??'—')}</Text>:null
    const identityLine=rechecked&&!expired?origin+' · '+ipNote:origin
    const details=hero?<VStack alignment="leading" spacing={tight?1:2} frame={{width:body,alignment:'leading'}}>
      <HStack spacing={5} frame={{height:first}}>
        <Text font={smallText?14:17} fontWeight="bold" lineLimit={1} minScaleFactor={.6} foregroundStyle={ink}>{place}</Text>
        <HStack spacing={2} padding={{horizontal:5,vertical:2}} background={sections814?pill814(badge):<Capsule fill={badge}/>}>
          {safe?<Image systemName="checkmark.shield" font={tag} foregroundStyle={tint}/>:null}
          {text(ip.risk||'未知',tag-.5,tint,true)}
        </HStack>
      </HStack>
      <HStack spacing={3} frame={{height:tight?11:12}}>
        {text(ip.asn||shortISP(ip),tag,blue,true)}
        <Capsule fill={muted} frame={{width:2,height:2}}/>
        {text(kind,tag,muted)}
        <Capsule fill={muted} frame={{width:2,height:2}}/>
        {text(identityLine,tag,muted)}
      </HStack>
      <HStack spacing={4} frame={{height:tight?13:15}}>
        {text('纯净度',tag-.35,muted)}{score}{divider(10)}{confirmation}
      </HStack>
      <HStack spacing={gap}>{selectedRoute}{dnsRow}</HStack>
    </VStack>:<HStack spacing={gap} frame={{width:body}}>
      <VStack spacing={tight?4:5} alignment="leading" frame={leftFrame}>
        <HStack spacing={4} frame={{width:col1,height:first,alignment:'leading'}}>
          <Text font={smallText?13:16} fontWeight="bold" lineLimit={1} minScaleFactor={.6} foregroundStyle={ink}>{place}</Text>
          {ip?<Text font={smallText?8:9} fontWeight="medium" lineLimit={1} minScaleFactor={.66} foregroundStyle={uncertain?amber:muted}
           padding={{horizontal:4,vertical:2}} background={<Capsule fill={theme500.tile}/>}>{kind}</Text>:null}
        </HStack>
        <HStack spacing={3} frame={{width:col1,height:other,alignment:'leading'}}>
          {ip?text(ip.asn||shortISP(ip),tag+.6,blue,true):null}
          {ip?<Capsule fill={muted} frame={{width:2,height:2}}/>:null}
          {text(identityLine,tag+.2,muted)}
        </HStack>
        {selectedRoute}
      </VStack>
      <VStack spacing={tight?4:5} alignment="leading" frame={rightFrame}>
        <HStack spacing={narrow?2:3} frame={{width:col2,height:first,alignment:'leading'}}>
          {text(hasMini?'纯净度':'估算风险',tag-.35,muted)}
          {hasMini?score:null}
          <Capsule fill={tint} frame={{width:3.6,height:3.6}}/>
          {text(ip?.risk||'未知',tag,tint,true)}
        </HStack>
        {confirmation}
        {dnsRow}
      </VStack>
    </HStack>
    const barH=hero?(tight?32:36):Math.max(32,Math.min(41,h-(tight?65:76)))
    // HH:mm:ss plus the latency action needs more room than the IP time.
    const ipW=Math.round(body*.27),lagW=Math.round(body*.335),downW=body-ipW-lagW-1
    const ipTile=()=> <VStack spacing={2} frame={{width:ipW,height:barH}}>
      <HStack spacing={3} frame={{height:18}}>
        {controlMode()===3?null:<Image systemName="arrow.clockwise" font={10} foregroundStyle={purple}/>}
        {text(sampleLabel,smallText?9.8:10.5,purple,true)}
      </HStack>
      {actionNote(sampleTime+(controlMode()===3?'':' ›'),expired&&ip?amber:controlMode()===3?muted:purple,ipW)}
    </VStack>
    const mapW=Math.round(w*.475)
    const map=hasMini?block('地图',mapW,mapView700(info!,mapW,h,profile.skin,false,'',history,side+body+2-(w-mapW)),h):null
    const identity=route?()=>details:block('出口',body,details)
    const pinArea=()=>hasMini?<HStack spacing={0} frame={{maxWidth:'infinity',height:h}} background={panel()} clipShape={{type:'rect',cornerRadius:ui542.radius}}>
      <Spacer minLength={0}/>
      {map()}
    </HStack>:panel()
    return ()=> <HStack spacing={0} frame={{maxWidth:'infinity',height:h}} background={pinArea()}>
      <RoundedRectangle cornerRadius={0} frame={{width:side,height:1}} fill="clear"/>
      <VStack spacing={hero?(tight?3:4):tight?4:6} alignment="leading" frame={{width:body}}>
        {identity()}
        <Capsule frame={{width:body,height:.6}} fill={theme500.line}/>
        <HStack spacing={0} frame={{width:body,height:barH}}>
          {tapControl('ip',()=><Button intent={IPRefreshIntent(lightTap)} buttonStyle="plain">{ipTile()}</Button>,ipTile)}
          {divider(24)}
          {testControl(false,lagW,barH)}
          {divider(24)}
          {testControl(true,downW,barH)}
        </HStack>
      </VStack>
      <Spacer minLength={0}/>
      {hasMini?null:gauge(ip?.score,shade||ip?.risk!=='低风险',p.light||p.stable)}
      {hasMini?null:<Spacer minLength={0}/>}
    </HStack>
  }
  // Only resolve the standard portrait clock once. Leave p1 and other
  // families on their existing paths. No clock state persists across wakes.
  const preparedClock813=tall&&p.clock813!=null&&p.mapFrame700?TunnelClock({
    evidence813:p.mapFrame700,clock813:p.clock813,layout:headerLayout556(false),
    startedAt:p.startedAt,seconds:p.uptime,stamp:p.tunnelStamp??p.stamp,health:p.tunnelHealth??p.health??0
  }):undefined
  const top=<PanelHeader compact814={sections814} preparedClock813={preparedClock813} clock813={p.clock813} counterAt680={mini||focusPanel&&info?undefined:p.counterAt680} instanceCode={p.instanceCode} tunnelStamp={p.tunnelStamp} tunnelHealth={p.tunnelHealth} frame532={p.frame532} slot={p.slot} mark={p.mark} startedAt={p.startedAt} uptime={p.uptime} mode={p.mode} setupURL={p.setupURL} health={p.health} stamp={p.stamp}/>
  if(mini)return <VStack spacing={height>=153?5:2} padding={{horizontal:12,vertical:2}} frame={{maxWidth:'infinity',maxHeight:'infinity'}}>{top}{networkCard()()}</VStack>
  if(focusPanel){
   const masked=profile.masked&&ip&&!shade&&/^(?:\d{1,3}\.\*\.\*\.\d{1,3}|[a-f0-9]{1,4}:\*:\*:[a-f0-9]{1,4})$/i.test(ip.mask550||'')
   if(!info)return <VStack spacing={rowGap} padding={{horizontal:12,vertical:edge}} frame={{maxWidth:'infinity',maxHeight:'infinity'}}>
    {top}{statistics558(p,short?4:6)}{overview()}
    {tiny(uncertain?'出口待核对':expired?'等待新采样':p.light||p.stable?'轻量显示':'暂无离线地图')}
    {speedRow()}
   </VStack>
   const network=[ip.asn,ip.isp&&ip.isp!=='未知'&&ip.isp!==ip.asn?ip.isp:''].filter(Boolean).join(' · ')
   return <VStack spacing={rowGap} padding={{horizontal:12,vertical:edge}} background={mapView700(info,width,height,profile.skin,true,place.replace(/^[^ ]+ /,''),history)} frame={{maxWidth:'infinity',maxHeight:'infinity'}}>
    {top}
    <HStack spacing={6} frame={{maxWidth:'infinity',height:tall?62:short?41:50}} padding={{horizontal:4}}>
     <VStack alignment="leading" spacing={tall?6:3}>
      <Text font={tall?25:short?17:20} fontWeight="bold" lineLimit={1} minScaleFactor={.64} foregroundStyle={ink}>{masked?ip.mask550:place}</Text>
      <HStack spacing={5}>{masked?tiny(place,blue):null}{tiny(kind,blue,'semibold')}{tiny('· '+info.level)}</HStack>
     </VStack>
     <Spacer minLength={0}/>
     <VStack alignment="trailing" spacing={2}>
      {tiny('纯净度估算')}{tiny(ip.risk||'未知',tint,'semibold')}
     </VStack>
     <Text font={tall?33:26} fontWeight="bold" monospacedDigit foregroundStyle={tint} lineLimit={1}>{String(ip.score??'—')}</Text>
    </HStack>
    <Spacer minLength={0}/>
    <VStack spacing={tall?7:4} padding={{horizontal:4,vertical:short?5:7}}>
     <HStack spacing={5}>
      <Text font={11} fontWeight="semibold" lineLimit={1} minScaleFactor={.62} foregroundStyle={ink}>{network||'网络信息待核对'}</Text>
      <Spacer minLength={0}/>
      <HStack frame={{width:101}}>{ipButton()}</HStack>
     </HStack>
     <HStack spacing={4}>
      {tiny(rechecked?origin+' · '+ipNote:origin)}
      {tiny(status,confirmTint,'semibold')}
      <Spacer minLength={0}/>{tiny(dnsValue)}
     </HStack>
    </VStack>
    {speedRow()}
   </VStack>
  }
  // Both service headers keep the same height even when a group completes.
  const first=sectionStatus(checks,last?.old,tall&&!p.mediaPanel?6:0)
  const second=tall?null:sectionStatus(checks,last?.old,6)
  const wide=tall&&width>=320
  const roomy=width>=340
  const secondary:Tone811={light:muted.light,dark:'#B3C3D8'}
  const iconDir=(Script as any).directoryPath ?? (Script as any).directory
  const iconSize=wide?20:ui542.icon
  // Only the full portrait's six small, packaged service glyphs participate.
  // Keep decoded objects local to one widget call, including alignment retries.
  const icons813=tall&&p.flat810&&p.icons813===1?p.mapFrame700:undefined
  if(icons813){
    icons813.triedIcons813=0
    icons813.loadedIcons813=0
  }
  const serviceIcon813=(id:string|number)=>{
    const filePath=Path.join(iconDir,'assets',id+'.jpg')
    if(!icons813)return {filePath}
    icons813.triedIcons813++
    try{
      if(!icons813.iconMap813){
        icons813.iconMap813=new Map<string,UIImage|null>()
        try{
          const room=Device.availableMemory
          icons813.skipIcons813=Number.isSafeInteger(room)&&room>0&&room<2*1024*1024
        }catch{}
      }
      const images:Map<string,UIImage|null>=icons813.iconMap813
      if(!images.has(filePath)&&images.size<6&&!icons813.skipIcons813&&typeof UIImage!=='undefined'){
        images.set(filePath,null)
        const loaded=UIImage.fromFile(filePath)
        if(loaded&&loaded.width>0&&loaded.height>0&&loaded.width<=100&&loaded.height<=100)images.set(filePath,loaded)
      }
      const image=images.get(filePath)
      if(image){icons813.loadedIcons813++;return {image}}
    }catch{}
    return {filePath}
  }
  const tile=(i:number)=>{
    const [name,,appID]=sites[i]
    const reason=last?.why?.[i]
    const state=checks[i]??(reason==='限时延后'?'稍后补测':reason||'待核对')
    const history=last?.old?.[i]&&checks[i],area=last?.regions?.[i]
    const detail=history?'历史':area&&area!=='—'?area:''
    const level=severity(state)
    const tint=history?secondary:state==='限流'?amber:level===2?red:level===1?amber:
      success(state)||state==='可达'?green:secondary
    // Combine only bounded two-line cells. Details, long translations,
    // error text and narrow displays keep independent shrink-to-fit lines.
    if(packed810&&wide&&!detail&&!p.stable&&!p.light&&!p.compactRetry&&
       width>=360&&name.length<=10&&/^[\u4e00-\u9fff]{1,5}$/.test(state)){
      return <HStack spacing={5} padding={{vertical:tileY,horizontal:2}} frame={{...flex,minWidth:0}}>
        <Image {...serviceIcon813(appID)} resizable frame={{width:iconSize,height:iconSize}} clipShape={{type:'rect',cornerRadius:4}}/>
        <Text frame={{...flex,height:24}} lineLimit={2} minScaleFactor={.75} foregroundStyle={tint}
          styledText={{paragraphStyle:{lineSpacing:2},content:[
           {content:name+'\n',font:10,fontWeight:'semibold',foregroundColor:'label'},
           {content:state,font:ui542.caption,fontWeight:'medium'}]}}/>
      </HStack>
    }
    if(tall&&p.stable)return <VStack alignment="leading" spacing={2} frame={flex}>
      <Text font={10} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={ink}>{name}</Text>
      <Text font={9} lineLimit={1} minScaleFactor={0.65} foregroundStyle={tint}>{detail?detail+' · '+state:state}</Text>
    </VStack>
    return <HStack spacing={wide?5:roomy?4:3} padding={{vertical:tileY,horizontal:wide?2:0}} frame={{...flex,minWidth:0}}>
      {p.light?<Text font={10} fontWeight="bold" frame={{width:iconSize,height:iconSize}} foregroundStyle={i<6?blue:purple}>{name.slice(0,2)}</Text>:<Image {...serviceIcon813(appID)} resizable frame={{width:iconSize,height:iconSize}} clipShape={{type:'rect',cornerRadius:4}}/>}
      <VStack alignment="leading" spacing={2} frame={flex}>
        <Text font={wide?10:ui542.label} frame={{height:12}} fontWeight="semibold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.75}>{name}</Text>
        {p.compactRetry||tall&&detail&&tint===secondary?<Text font={ui542.caption} lineLimit={1} minScaleFactor={.65} frame={{height:10}} foregroundStyle={tint}>{detail?detail+' · '+state:state}</Text>:
        !detail?<Text font={ui542.caption} fontWeight="medium" foregroundStyle={tint} frame={{height:10}} lineLimit={1} minScaleFactor={0.65}>{state}</Text>:
        <HStack spacing={2} frame={{height:10}}>
          {detail?<Text font={ui542.caption} foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.7}>{detail}</Text>:null}
          <Text font={ui542.caption} fontWeight="medium" foregroundStyle={tint} lineLimit={1} minScaleFactor={0.65}>{detail?'· '+state:state}</Text>
        </HStack>}
      </VStack>
    </HStack>
  }
  const header=({start,done,failed,missing,review}:typeof first)=>{
    const color=start?purple:blue
    const count=<Text font={ui542.caption} monospacedDigit foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.72}>{(wide?'已测 ':'')+done+'/6'}</Text>
    // Reviews and failures are part of the tested count. Pending samples are separate.
    const label=()=> <HStack spacing={wide?5:roomy?3:2} frame={{height:short?15:18}}>
      <Image systemName={start?'sparkles':'play.rectangle.fill'} foregroundStyle={color} font={10}/>
      <Text font={ui542.title} fontWeight="bold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.78}>{start?'AI 服务':'流媒体'}</Text>
      {missing&&!tall?<VStack spacing={1}>{count}{bar(done/6,color,16,1.5)}</VStack>:count}
      {missing&&tall?bar(done/6,color,wide?(width>=360?44:30):20,2,sections814):null}
      {review&&wide?<Text font={ui542.caption} foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.72}>{'含 '+review+' 项待核'}</Text>:null}
      <Spacer minLength={0}/>
      {failed?<Text font={ui542.caption} fontWeight="semibold" foregroundStyle={red} lineLimit={1} minScaleFactor={0.72}>{'异常 '+failed}</Text>:null}
      {missing&&(wide||!failed)?<Text font={ui542.caption} fontWeight="medium" foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.72}>{'待补 '+missing}</Text>:null}
      {review&&!wide&&!failed&&!missing?<Text font={ui542.caption} fontWeight="medium" foregroundStyle={amber} lineLimit={1} minScaleFactor={0.72}>{'待核 '+review}</Text>:null}
      {controlMode()!==3?<Text font={ui542.caption} fontWeight="semibold" foregroundStyle={color} lineLimit={1} minScaleFactor={0.78} padding={{horizontal:4,vertical:2}} background={sections814?pill814(start?theme500.lavender:theme500.soft):<Capsule fill={start?theme500.lavender:theme500.soft}/>}>↻ 检测</Text>:null}
    </HStack>
    return tapControl(start?'ai':'media',()=><Button buttonStyle="plain" intent={start?AIIntent(undefined):MediaIntent(undefined)}>{label()}</Button>,label)
  }
  const serviceRow=(i:number)=>packed810&&wide&&typeof PathShape!=='undefined'?
    <HStack spacing={14.5} overlay={rules810(3,14.5,19)}>{tile(i)}{tile(i+1)}{tile(i+2)}</HStack>:
    <HStack spacing={wide?7:roomy?5:3}>
    {tile(i)}{divider(19)}{tile(i+1)}{tall?divider(19):null}{tall?tile(i+2):null}
  </HStack>
  const section=(info:typeof first)=><VStack spacing={tileGap} padding={inset} frame={flex} background={panel()}>
    {header(info)}
    {serviceRow(info.start)}{serviceRow(info.start+2)}{serviceRow(info.start+4)}
  </VStack>
  // Match p1's single column. In the standard profile each section
  // owns its own visible children and hit areas. Keep the clock live.
  if(sections814){
    const statsGap=short?4:height>=590?8:7
    const statsView=statistics558({...p,portrait:true,compact814:true},statsGap)
    const net=networkCard()()
    const traffic=p.composeTraffic814()
    const services=<VStack spacing={tileGap} padding={inset} frame={flex} background={plate814()}>
      {header(first)}{serviceRow(first.start)}{serviceRow(first.start+3)}
    </VStack>
    return <VStack {...portraitColumn814(p.canvas640,rowGap,edge,{instant:p.motion813===1})}>
      {top}{net}{statsView}{traffic}{services}
    </VStack>
  }
  // Only the two passive rows can be composited. Keep the entire header interactive.
  const tiles=tall&&!p.flat810?block(first.start?'AI':'流媒体',width-24-2*inset,<VStack spacing={tileGap}>
    {serviceRow(first.start)}{serviceRow(first.start+3)}
  </VStack>):null
  const totals=block('统计',width-24,statistics558({...p,portrait:tall},short?4:tall&&height>=590?8:7))
  const network=profile.style==='map'?networkCard():overview
  // Keep a stable root like the data page. Do not force the host to
  // replace the entire tree, clock and controls for each sample.
  // A single SwiftUI content-transition setting on the portrait root.
  // The view tree, snapshot identity, controls and live label stay native.
  const instant813=tall&&halfMap&&p.motion813===1
  const assemble=()=> <VStack {...(instant813?{contentTransition:'identity' as const}:{})} spacing={rowGap} padding={{horizontal:12,vertical:edge}} background={p.canvas640} frame={{maxWidth:'infinity',maxHeight:'infinity',alignment:'center'}}>
    {top}
    {network()}
    {profile.style==='map'?null:speedRow()}
    {totals()}
    {tall?(typeof p.chart==='function'?p.chart():p.chart):null}
    {second?<HStack spacing={rowGap}>{section(first)}{section(second)}</HStack>:
      <VStack spacing={tileGap} padding={inset} frame={flex} background={panel()}>{header(first)}{p.flat810?serviceRow(first.start):tiles()}{p.flat810?serviceRow(first.start+3):null}</VStack>}
  </VStack>
  return p.block620?assemble:assemble()
}

let selected531:number|undefined
export function resetControls531(mode?:number){selected531=mode}
export function controlMode(){
 if(selected531!==undefined)return selected531
 return selected531=readControls531()
}
function readControls531(){
 const w=(Runtime as any).Widget
 if(w?.family!=='systemExtraLargePortrait')return openTap()?1:0
 return controls531()||0
}
export function tapControl(key:string,native:()=>any,content:()=>any){
 const mode=controlMode()
 if(mode===3)return content()
 if(!mode||mode===1&&(key==='base'||key==='board'))return native()
 const name=(Script as any).name||(Script as any).metadata?.name||'Loon Radar Share 504'
 const url=Script.createRunURLScheme(name,{view:'tap',task:key})
 return <Link url={url}>{content()}</Link>
}
