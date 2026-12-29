/** Only locally authored, user-facing copy may cross the display boundary verbatim. */
export class UserError extends Error {}

export function isCalendarPermissionError(error: unknown): boolean {
  const text = error && typeof error === 'object' && 'message' in error ? error.message : error
  return typeof text === 'string' && /权限|未授权|不允许访问|访问被拒绝|拒绝访问|access[ _-]*denied|permission[ _-]*(?:denied|not[ _-]*granted)|not[ _-]*authori[sz]ed|unauthori[sz]ed|authori[sz]ation[ _-]*(?:denied|required)|(?:full|read)[ _-]*access|write[ _-]*only/i.test(text)
}

/** Never copy raw host text, paths or identifiers to UI. */
export function calendarReadMessage(error: unknown): string {
  return isCalendarPermissionError(error) ? '请在 iPhone 设置中允许访问日历，再刷新列表。' : '暂时无法读取日历，请稍后刷新。'
}

export function userMessage(error: unknown, fallback = '暂时未能完成，请稍后重试'): string {
  if (error instanceof UserError) return error.message
  const text = error instanceof Error ? error.message : String(error ?? '')
  if (/闹钟暂未取消/.test(text)) return '闹钟暂未取消，请稍后重试'
  if (/另一入口|同步锁|抢占锁|写锁|页面正在关闭/.test(text)) return '正在处理其他操作，请稍后重试'
  if (/已变化|刚有更新|已有更新|刚有变化|内容发生变化|另一.*修改|已更新，请/.test(text)) return '记录刚有更新，请刷新后再试'
  if (/不存在或已删除|已被删除|条目已不存在|已不在首页/.test(text)) return '这条记录已不在列表中，请刷新后再试'
  if (/日历.*不可写|所选日历|目标日历不存在/.test(text)) return '所选日历暂不可用，请重新选择'
  if (text.includes('请在 iPhone 设置中检查日历访问权限')) return '请在 iPhone 设置中允许访问日历'
  if (/完整读取权限|日历权限|提醒事项权限|日历.*权限|提醒事项.*权限/.test(text)) return '请检查系统日历和提醒事项的访问权限'
  if (/与记得不同|不同版本|选择保留|同步冲突/.test(text)) return '这条记录与系统不一致，请选择保留哪一版'
  if (/还没配置 DeepSeek|DeepSeek 返回 40[13]/.test(text)) return '请在设置中检查 DeepSeek 密钥'
  if (/网络请求|超时|timed out|offline/i.test(text)) return '网络连接不畅，请稍后重试'
  if (/内容较长|识别结果过长|一次最多识别/.test(text)) return '内容较多，请分段发送'
  if (/DeepSeek|JSON|识别结果|没有内容可以分析|没识别出/.test(text)) return '这次没能识别，请换个说法再试'
  if (/写前日志|保存回读|主数据库|备份校验|上次保存未完成/.test(text)) return '暂时无法确认保存结果，请重新打开查看'
  if (/补偿撤回失败|新 ID|回读未确认|CAS 失败|原引用|移动后未返回/.test(text)) return '请先在系统日历或提醒事项中核对这条记录'
  if (/附件已保存在本机|部分附件仅保存在本机/.test(text)) return '附件已保存在本机，暂未同步到 iCloud'
  if (/补充日期后即可添加到日历/.test(text)) return '补充日期后即可添加到日历'
  if (/小组件刷新/.test(text)) return '小组件稍后更新'
  if (/旧通知清理|旧提醒清理/.test(text)) return '请在系统中核对提醒时间'
  if (/图片暂时无法读取|图片读取失败/.test(text)) return '暂时无法读取图片，请重新选择'
  if (/序号不在/.test(text)) return '请核对列表里的序号'
  if (/一次最多操作/.test(text)) return '一次最多选择 10 条记录'
  if (/条数与当前/.test(text)) return '条数与当前列表不同，请重新选择'
  return fallback
}

export function userMessages(errors: readonly string[], fallback = '系统同步暂未完成，请稍后重试'): string {
  return [...new Set(errors.filter(Boolean).map(e => userMessage(e, fallback)))].join('；')
}
