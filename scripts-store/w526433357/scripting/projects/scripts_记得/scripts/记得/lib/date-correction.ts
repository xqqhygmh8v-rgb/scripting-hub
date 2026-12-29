import { hasOrdinal, isExplicitCreation, type Command } from './natural'
import { UserError } from './ui-message'
const days:Record<string,number>={前天:-2,昨天:-1,今天:0,明天:1,后天:2}
const iso=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
function relative(word:string,now:Date){const d=new Date(now);d.setDate(d.getDate()+days[word]);return d}
// Only handle a single, explicit date correction. Never use fuzzy matching for deletion.
export function correction(text:string,now=new Date()):Command|undefined{
 const s=text.replace(/\s+/g,'')
 // Let the command path resolve numbered or explicitly scoped requests against the actual view.
 if(isExplicitCreation(s)||hasOrdinal(s)||/列表|结果|全部|所有|这些|这几|[「」『』“”"‘’'《》]/.test(s))return
 const m=s.match(/^(.{1,55}?)(?:改一下|更正一下|调整一下|改成|改为|改到|挪到|更正为|调整到)(.+)$/)
 if(!m||/不要|不改|不必|先不|别|取消|删除|提醒|闹钟|或者|还是|[?？]|不需要|不用|无需|暂不|如果|假如|假设|原话|引文|示例|他说|她说/.test(s))return
 if(/^(?:请|帮我|麻烦)*(?:新建|新增|记下|记录|添加)/.test(s))return
 const tail=m[2].replace(/[，,。！!、]/g,'')
 if(!/^(?:时间|日期|其实|应该|也就|就是|就|是|在|到|为|改成|改到|改为|了|啊|的|前天|昨天|今天|明天|后天|(?:周|星期|礼拜)[一二三四五六日天])+$/.test(tail))return
 const words=[...new Set(tail.match(/前天|昨天|今天|明天|后天/g)??[])]
 if(!words.length)return
 if(words.length!==1)throw new UserError('请指定一个新的日期')
 const target=relative(words[0],now)
 for(const w of tail.match(/(?:周|星期|礼拜)[一二三四五六日天]/g)??[]){if('日一二三四五六'[target.getDay()]!==w.slice(-1).replace('天','日'))throw new UserError('星期与日期不一致，请核对后再试')}
 const source=m[1].match(/前天|昨天|今天|明天|后天/g)??[]
 if(source.length>1)return
 const from=source[0]?iso(relative(source[0],now)):undefined
 const recent=/刚才|刚刚|刚加|刚记|上一条/.test(m[1])
 const key=m[1].replace(/^(?:麻烦|帮我|请|把|给我|将)+/,'').replace(/前天|昨天|今天|明天|后天|刚才|刚刚|刚加的|刚记的|上一条|那个|那条|这条|这个|[，,]/g,'').replace(/^的/,'').replace(/(?:的|时间|日期|日程|记录|那次|那件事)+$/,'')
 if(!recent&&key.length<2)throw new UserError('请补充要改期的事项名称')
 return {op:'修改',key,from,day:iso(target),scope:recent?'recent':undefined,recent,correction:true}
}
