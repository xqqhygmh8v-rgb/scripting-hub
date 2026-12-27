import type { VehicleSnapshot } from "./domain"
import type { DashboardData } from "./lab-dashboard"
import { doorWindowDetails, tireNotice } from "./formatters"
export { tireNotice }

// 车头向上。侧窗、车门、前后盖及胎压均用同一坐标系。图形只接收固定状态，不插入车主文本。
const body = '<path d="M25 16Q34 8 63 8Q92 8 101 16Q108 23 109 49L107 106L107 174Q111 201 103 220Q97 232 63 232Q29 232 23 220Q15 201 19 174L19 106L17 49Q18 23 25 16Z"'
const silver = '<linearGradient id="body"><stop stop-color="#364A5F"/><stop offset=".04" stop-color="#A4B5C8"/><stop offset=".09" stop-color="#EFF6FD"/><stop offset=".14" stop-color="#6F839A"/><stop offset=".30" stop-color="#ADBCCE"/><stop offset=".58" stop-color="#EDF3F9"/><stop offset=".79" stop-color="#C3D0DC"/><stop offset=".87" stop-color="#8397AD"/><stop offset=".94" stop-color="#E1EBF4"/><stop offset="1" stop-color="#415568"/></linearGradient>'
const glass = '<linearGradient id="glass" x1="0" x2="0.42" y1="0" y2="1"><stop stop-color="#0E1D30"/><stop offset=".44" stop-color="#34485F"/><stop offset=".49" stop-color="#4F687F"/><stop offset=".78" stop-color="#25384E"/><stop offset="1" stop-color="#0A1422"/></linearGradient>'
const side = '<path d="M22 76Q22 53 30 28L37 27L28 72L30 90L24 111L23 165L29 190L26 207L21 186L23 121Z" fill="#F9FCFF" opacity=".57"/>'+
  '<path d="M40 25L32 66M30 94L25 110L25 164L29 179M21 126H26M22 169L26 173" stroke="#50657A" stroke-width="1" fill="none" opacity=".75"/>'+
  '<path d="M22 97L9 100Q3 100 6 95L15 90L22 91Z" fill="url(#body)" stroke="#415166"/>'+
  '<path d="M24 74Q25 80 33 98L33 162L26 181Q21 143 24 74" fill="#0E2033"/>'+
  '<path d="M25 86L31 99L31 122L25 122ZM25 129L31 129L31 158L26 172Z" fill="#536D86"/>'+
  '<path d="M22 33L25 24L44 20L40 26L27 29Z" fill="#172635"/>'+
  '<path d="M26 28L28 25L40 23" stroke="#E4F6FF" stroke-width="2.3" fill="none" stroke-linejoin="round"/>'+
  '<path d="M23 208L30 214L48 216L46 221L28 218Z" fill="#832236"/>'+
  '<path d="M26 212L31 216L46 218" stroke="#FE5B57" stroke-width="2" fill="none" stroke-linecap="round"/>'
const frame = '<svg xmlns="http://www.w3.org/2000/svg" width="126" height="240" viewBox="0 0 126 240"><defs>'+silver+glass+'</defs>'+
  body+' transform="translate(1 4)" fill="#091624" opacity=".12"/>'+body+' fill="url(#body)" stroke="#607285" stroke-width="1.2"/>'+
  '<path d="M30 19Q63 9 96 19M29 205Q63 212 97 205M31 220Q63 229 95 220" fill="none" stroke="#63778A"/>'+
  '<path d="M46 19Q52 16 62 17L61 23H51ZM80 19Q74 16 64 17L65 23H75Z" fill="#132337" stroke="#D8E6F5"/>'+
  '<path d="M31 61L40 26Q63 23 86 26L95 61Q63 51 31 61Z" fill="#FFFFFF" opacity=".22"/>'+
  side+'<g transform="translate(126 0) scale(-1 1)">'+side+'</g>'+
  '<path d="M24 71Q63 56 102 71L91 100Q63 94 35 100ZM35 164Q63 169 91 164L100 190Q63 202 26 190Z" fill="url(#glass)" stroke="#14283F" stroke-width="2"/>'+
  '<rect x="35" y="103" width="56" height="56" rx="8" fill="url(#glass)" stroke="#112336" stroke-width="1.5"/>'+
  '<path d="M36 129H90" stroke="#0B192A" stroke-width="2"/>'+
  '<path d="M31 73Q63 62 95 73M30 185Q63 194 96 185M39 109Q63 105 87 109M37 132H89" fill="none" stroke="#AAC8E5" stroke-width="1.4" opacity=".61"/>'

export function wheelStatus(data:DashboardData,i:number) {
  const state=data.wheels[i]?.status
  if (state==="warning") return "warning"
  if (!data.tireAlert&&data.checks.some(c=>c.severity!=="info"&&tireNotice(c))) return "unknown"
  if (state!=="normal"||data.pressure[i]==null||Number(data.pressure[i])<=0||data.pending||data.failed) return "unknown"
  return "normal"
}
export function chassisMarkup(data:DashboardData) {
  const lamps=[0,1,2,3].map(i=>{
    const status=wheelStatus(data,i)
    const color=status==="warning"?"#F47733":status==="normal"?"#199676":"#919CA8"
    return '<rect x="'+(i%2?113:5)+'" y="'+(i<2?43:163)+'" width="8" height="34" rx="4" fill="'+color+'"/>'
  }).join("")
  return frame+lamps+'</svg>'
}
export const positions=["leftFront","rightFront","leftRear","rightRear"] as const
export function accessMarkup(snapshot:VehicleSnapshot) {
  const {doors,windows}=doorWindowDetails(snapshot)
  const a=snapshot.access
  const alerts=positions.map((key,i)=>{
    const front=i<2
    const door=doors.parts?.[key]==="open"
    const glass=windows.parts?.[key]==="open"
    if(!door&&!glass)return ""
    // 门缝向外展开，单独开窗只点亮玻璃。
    return '<g transform="'+(i%2?'translate(126 0) scale(-1 1)':'translate(0 0)')+'">'+
      (door?'<path d="'+(front?'M20 84L3 118L8 123L21 103Z':'M20 129L3 159L7 167L21 149Z')+'" fill="#F78236" stroke="#B85212" stroke-width="1.5"/>':'')+
      (glass?'<path d="'+(front?'M24 83L32 99V123H24Z':'M24 129H32V159L25 175Z')+'" fill="#FFA442" stroke="#FF7819" stroke-width="1.4"/>':'')+
      '</g>'
  }).join("")
  return frame+alerts+'<g fill="#FF922C" fill-opacity=".52" stroke="#FF871C" stroke-width="2">'+
    (a.roof==="open"?'<rect x="36" y="104" width="54" height="24" rx="5"/>':'')+
    (a.hood==="open"?'<path d="M31 61L40 26Q63 23 86 26L95 61Q63 51 31 61Z"/>':'')+
    (a.trunk==="open"?'<path d="M30 197Q63 204 96 197L96 209L84 218H42L30 209Z"/>':'')+
    '</g></svg>'
}
