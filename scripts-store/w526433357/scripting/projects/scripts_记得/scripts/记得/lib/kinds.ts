export const KIND_DEFINITIONS = [
  { id:"meeting", label:"会议", icon:"person.3", rule:"会议、验收会、评审会、工作讨论；优先于工作" },
  { id:"exam", label:"考试", icon:"pencil.and.outline", rule:"考试、报考、考试报名、准考证、考试成绩查询；注册土木工程师基础考试属于考试，不是笔记" },
  { id:"travel", label:"出行", icon:"tram", rule:"火车、航班、汽车、交通行程及交通票；即使包含票价也不是记账" },
  { id:"stay", label:"住宿", icon:"bed.double", rule:"酒店预订、入住、退房；即使含费用也优先住宿" },
  { id:"activity", label:"活动", icon:"star", rule:"演出、电影、聚会、运动等活动及入场票" },
  { id:"work", label:"工作", icon:"briefcase", rule:"工作任务、项目交付、材料提交；明确会议或考试时优先会议或考试" },
  { id:"life", label:"生活", icon:"house", rule:"购物、缴费、就医等日常事务" },
  { id:"expense", label:"记账", icon:"yensign.circle", rule:"主要目的是记录收入或支出，不是仅仅出现了金额" },
  { id:"todo", label:"待办", icon:"checklist", rule:"需要执行但不属于上述明确主题的行动项" },
  { id:"note", label:"笔记", icon:"note.text", rule:"无明确行动且不属于上述主题的纯资料或信息，最后兜底" },
  { id:"ticket", label:"票券", icon:"ticket", rule:"不能确定具体用途的票券；交通票优先出行，演出票优先活动" },
] as const
export type CurrentKind = typeof KIND_DEFINITIONS[number]["id"]
export function isCurrentKind(value: unknown): value is CurrentKind {
  return typeof value === "string" && KIND_DEFINITIONS.some(k => k.id === value)
}
export function kindLabel(kind: string): string {
  return kind === "pickup" ? "取件" : KIND_DEFINITIONS.find(k => k.id === kind)?.label ?? "待办"
}
export function kindIcon(kind: string): string {
  return kind === "pickup" ? "shippingbox" : KIND_DEFINITIONS.find(k => k.id === kind)?.icon ?? "checklist"
}
export const KIND_PROMPT = KIND_DEFINITIONS.map(k => `${k.id}（${k.label}）：${k.rule}`).join("；")
