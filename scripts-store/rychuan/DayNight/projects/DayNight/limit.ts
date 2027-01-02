const taps="daynight.q47.taps"
export const pending="daynight.refresh.Q47"
export function permit(){
 const t=Date.now()
 const list=(Storage.get<number[]>(taps)||[]).filter(v=>t>=v&&t-v<60000)
 if(list.length>=3)return false
 Storage.set(taps,[...list,t])
 return !list.some(v=>t-v<2500)
}
