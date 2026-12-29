import type {Item} from './types'
export type Lens='全部'|'仅记录'|'日历'|'提醒'|'附件'|'待核对'

/** Old alarm refs alone are not work; a pending state or orphan intent is. */
export function shouldScan(item: Item): boolean {
  return !!(item.sync?.calendarEventId || item.sync?.reminderId || item.pendingStateSync ||
    item.pendingContentSync || item.pendingCalendarMoveId || item.pendingReminderSync)
}
export function flags(i:Item,issue=false){
 const calendar=!!i.sync?.calendarEventId, reminder=!!i.sync?.reminderId
 const check=!!(issue||i.pendingContentSync?.length||i.pendingStateSync||i.pendingCalendarMoveId||Object.keys(i.pendingReminderSync??{}).length||Object.keys(i.restoreReview??{}).length)
 const attachment=!!(i.imagePath||i.attachments?.length)
 const label=check?'待核对':calendar?(reminder?'日历 · 提醒':'日历'):reminder?'提醒':'仅记录'
 return {calendar,reminder,attachment,check,label}
}
export function inLens(i:Item,l:Lens,issue=false){
 const f=flags(i,issue)
 return l==='全部'||(l==='日历'?f.calendar:l==='提醒'?f.reminder:l==='附件'?f.attachment:l==='待核对'?f.check:f.label==='仅记录')
}
export function reviewLens(items: Item[], issues: Record<string, string>, selected: Lens): { count: number; lens: Lens } {
  const count = items.filter(item => inLens(item, '待核对', !!issues[item.id])).length
  return { count, lens: selected === '待核对' && !count ? '全部' : selected }
}
export function buckets(items:Item[],now=new Date(),agenda=false){
 const groups=new Map<string,Item[]>(),day=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime()
 for(const item of items){
  const time=agenda?item.dueAt:item.createdAt
  const d=new Date(time??0),diff=+new Date(d.getFullYear(),d.getMonth(),d.getDate())-day
  const label=!time?'未指定日期':diff===0?'今天':diff===-86400000?'昨天':diff===86400000?'明天':`${d.getFullYear()===now.getFullYear()?'':d.getFullYear()+'年'}${d.getMonth()+1}月${d.getDate()}日 · 周${'日一二三四五六'[d.getDay()]}`
  const key=agenda?label:label+'录入';if(!groups.has(key))groups.set(key,[]);groups.get(key)!.push(item)
 }
 return [...groups.entries()]
}
export function contextItems(rows:Item[],ids:string[],index?:number,count?:number){
 const map=new Map(rows.map(i=>[i.id,i])),list=ids.map(id=>map.get(id))
 if(!list.length||list.some(i=>!i)||new Set(ids).size!==ids.length)throw Error('这组记录已变化，请重新选择')
 if(index!=null){if(!Number.isInteger(index)||index<1||index>list.length)throw Error('序号不在当前结果内');return [list[index-1]!]}
 if(count!=null&&count!==list.length)throw Error('条数与当前结果不一致，请用右上角多选核对')
 if(list.length>10)throw Error('一次最多操作 10 条，请缩小范围')
 return list as Item[]
}
