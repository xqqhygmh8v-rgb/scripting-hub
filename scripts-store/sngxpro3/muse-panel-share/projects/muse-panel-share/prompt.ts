export const SETUP_PROMPT = `请帮我实装「Muse 用量面板」小组件的数据同步，全流程你自己完成，最后把数据地址给我。

背景：我手机上装了 Scripting 小组件脚本「MusePanelShare」，它会定时拉取一个固定 JSON 地址显示我的 Muse 用量。数据需要由你每小时同步到免登录托管平台 superjsonblob.com（已验证：POST 创建、PUT 更新、GET 读取，地址固定不变）。

请按下面步骤做：

1. 读取我的真实用量
- 运行 subscription-status status，解析：每周额度已用百分比、重置时间、追加额度已用百分比与剩余（亿 token）、是否订阅。
- token 明细不用建空间也能拿：用 muse.db 查 agent.agent_message_token_usage 表（字段 input_tokens、output_tokens、created_at 是秒级时间戳，不是毫秒；按日期/小时分组时先乘 1000 换算成毫秒，或直接用秒级边界）。据此算：累计 totalTokens/inputTokens/outputTokens/records（行数）、firstRecordAt（最早 created_at 秒级转 ISO 时间）、daily（按 Asia/Shanghai 日期分组求和，最近 7 天）、hourlyToday（今天按小时分组）。分类 chat/background/other：如果能从 agent 信息区分就分，区分不了就全部计入 chat、其余填 0，不要编造。
- 云存储：用 du 实测主目录总占用和主要子目录（头像资产、文件仓、用户文件等按实际目录归类），填 cloud.usedBytes 和 categories；totalBytes 只有确知配额时才填，不知道就填 0。
- 媒体资产：统计 workspace 里图片/视频文件数量与总字节，填 media。
- 活跃数据（space.activity）：用 muse.db 查——msgsToday：runtime.messages 今天（Asia/Shanghai）的行数；activeDays：runtime.messages 按日期去重的天数；goalsActive：goals.goals 里 status='active' 的行数；spacesCount：spaces.spaces 行数；chatsCount：chat.chats 行数。cronCount 和 cronNextText 用 cron.list 数我自己的启用任务（不含系统任务）并写下一次运行的简短说明。查不到的字段省略，不要编造。
- 如果我有「用量与账单」空间，也可以直接用 artifact.invoke_action 调 getdashboard 拿现成 snapshot，字段对齐即可；没有空间就用上面几条自己算，效果一样。

2. 组装 JSON（字段名必须完全一致）
{
  "current": {
    "when": 当前毫秒时间戳,
    "usedPct": 每周已用百分比数字,
    "resetText": "Dec 29 at 10:16 AM CST" 这种英文格式的重置时间,
    "extraUsedPct": 追加额度已用百分比或 null,
    "extraLeftYi": 追加额度剩余亿 token 数字或 null,
    "plan": "免费版" 或 "订阅版"
  },
  "history": [历次 current 条目数组，保留最近 45 天，每小时一条],
  "space": {
    "capturedAt": 空间快照时间,
    "cloud": {"usedBytes": 数字, "totalBytes": 数字, "categories": [{"label": "分类名", "bytes": 数字}]},
    "daily": [{"date": "2026-12-24", "chat": 数字, "background": 数字, "other": 数字, "space": 数字}],
    "hourlyToday": [{"hour": 数字, "chat": 数字, "background": 数字, "other": 数字, "space": 数字}],
    "media": {"imageCount": 数字, "videoCount": 数字, "imageBytesApprox": 数字, "videoBytesApprox": 数字},
    "activity": {"msgsToday": 数字, "activeDays": 数字, "goalsActive": 数字, "cronCount": 数字,
      "cronNextText": "约15:27 用量同步", "spacesCount": 数字, "chatsCount": 数字},
    "totals": {"totalTokens": 数字, "inputTokens": 数字, "outputTokens": 数字, "records": 数字,
      "byCategory": {"chat": 数字, "background": 数字, "other": 数字, "space": 数字}, "firstRecordAt": "时间"}
  }
}

3. 首次托管
- POST https://superjsonblob.com/api/jsonBlob，Content-Type: application/json，body 为上面的 JSON。
- 从响应 Location 头或 id 字段得到地址：https://superjsonblob.com/api/jsonBlob/<id>
- 把这个地址存到你工作区的私有配置文件里（不要写进记忆、不要发到任何频道或群聊）。
- GET 一次该地址，确认能读回刚写入的数据。

4. 每小时静默同步
- 建一个每小时运行的定时任务：重新读用量（和空间快照，如有），更新 history 后 PUT 同一个地址（Content-Type: application/json，body 为完整 JSON）。实测 Python urllib 的 PUT 会被该站断开连接，用 curl -X PUT 更稳；GET 验证时注意剥掉代理的 Connection Established 头块再解析 JSON。
- 同步成功不要给我发消息；只有连续失败影响面板时才简短告知。
- 如果 PUT 返回 404（地址失效），重新 POST 建一个新地址，并把新地址发给我让我换绑。

5. 交付
- 把数据地址发给我，并提醒我：粘贴到 Scripting 里「MusePanelShare」脚本设置页的「数据地址」，保存后添加桌面小组件（长按桌面 → 添加小组件 → Scripting → MusePanelShare，参数留空）。
- 提醒我这个地址是链接即钥匙：知道地址的人能读也能改，只放用量数据，不要外传。

注意：全程不要让我提供任何账号、密码或 Key；不要用需要登录的托管；数据必须是我的真实用量，读不到的字段省略或填 null，绝不编造。`

export const GIST_PROMPT = `请帮我实装「Muse 用量面板」小组件的数据同步，全流程你自己完成，最后把数据地址给我。

背景：我手机上装了 Scripting 小组件脚本「MusePanelShare」，它会定时拉取一个固定 JSON 地址显示我的 Muse 用量。数据需要由你每小时同步到我自己的 GitHub secret Gist（不公开、搜不到，只有拿到链接的人能看）。这条路线需要你有我的 GitHub Gist 权限：如果你的 GitHub 连接没有 gist 权限，先告诉我并引导我重新连接授权，不要让我在聊天里发 token。

请按下面步骤做：

1. 读取我的真实用量（与免登录版完全相同）
- 运行 subscription-status status，解析：每周额度已用百分比、重置时间、追加额度已用百分比与剩余（亿 token）、是否订阅。
- token 明细不用建空间也能拿：用 muse.db 查 agent.agent_message_token_usage 表（字段 input_tokens、output_tokens、created_at 是秒级时间戳，不是毫秒；按日期/小时分组时先乘 1000 换算成毫秒，或直接用秒级边界）。据此算：累计 totalTokens/inputTokens/outputTokens/records（行数）、firstRecordAt（最早 created_at 秒级转 ISO 时间）、daily（按 Asia/Shanghai 日期分组求和，最近 7 天）、hourlyToday（今天按小时分组）。分类 chat/background/other：如果能从 agent 信息区分就分，区分不了就全部计入 chat、其余填 0，不要编造。
- 云存储：用 du 实测主目录总占用和主要子目录（头像资产、文件仓、用户文件等按实际目录归类），填 cloud.usedBytes 和 categories；totalBytes 只有确知配额时才填，不知道就填 0。
- 媒体资产：统计 workspace 里图片/视频文件数量与总字节，填 media。
- 活跃数据（space.activity）：用 muse.db 查——msgsToday：runtime.messages 今天（Asia/Shanghai）的行数；activeDays：runtime.messages 按日期去重的天数；goalsActive：goals.goals 里 status='active' 的行数；spacesCount：spaces.spaces 行数；chatsCount：chat.chats 行数。cronCount 和 cronNextText 用 cron.list 数我自己的启用任务（不含系统任务）并写下一次运行的简短说明。查不到的字段省略，不要编造。
- 如果我有「用量与账单」空间，也可以直接用 artifact.invoke_action 调 getdashboard 拿现成 snapshot，字段对齐即可；没有空间就用上面几条自己算，效果一样。

2. 组装 JSON（字段名必须完全一致）
{
  "current": {
    "when": 当前毫秒时间戳,
    "usedPct": 每周已用百分比数字,
    "resetText": "Dec 29 at 10:16 AM CST" 这种英文格式的重置时间,
    "extraUsedPct": 追加额度已用百分比或 null,
    "extraLeftYi": 追加额度剩余亿 token 数字或 null,
    "plan": "免费版" 或 "订阅版"
  },
  "history": [历次 current 条目数组，保留最近 45 天，每小时一条],
  "space": {
    "capturedAt": 空间快照时间,
    "cloud": {"usedBytes": 数字, "totalBytes": 数字, "categories": [{"label": "分类名", "bytes": 数字}]},
    "daily": [{"date": "2026-12-24", "chat": 数字, "background": 数字, "other": 数字, "space": 数字}],
    "hourlyToday": [{"hour": 数字, "chat": 数字, "background": 数字, "other": 数字, "space": 数字}],
    "media": {"imageCount": 数字, "videoCount": 数字, "imageBytesApprox": 数字, "videoBytesApprox": 数字},
    "activity": {"msgsToday": 数字, "activeDays": 数字, "goalsActive": 数字, "cronCount": 数字,
      "cronNextText": "约15:27 用量同步", "spacesCount": 数字, "chatsCount": 数字},
    "totals": {"totalTokens": 数字, "inputTokens": 数字, "outputTokens": 数字, "records": 数字,
      "byCategory": {"chat": 数字, "background": 数字, "other": 数字, "space": 数字}, "firstRecordAt": "时间"}
  }
}

3. 首次托管（GitHub secret Gist）
- 用 GitHub API POST /gists 创建 secret Gist（public: false），文件名固定 muse-usage.json，内容为上面的 JSON 字符串，description 写「Muse 用量面板数据（勿公开）」。
- 数据地址用不带 commit 的 raw 地址：https://gist.githubusercontent.com/<我的GitHub用户名>/<gist_id>/raw/muse-usage.json（这个地址始终指向最新版，更新后不用换绑）。不要用带 commit hash 的地址。
- 把 gist_id 和数据地址存到你工作区的私有配置文件里（不要写进记忆、不要发到任何频道或群聊）。
- GET 一次数据地址，确认能读回刚写入的数据（注意 raw 有几分钟 CDN 缓存，刚更新完读到旧数据先等一会再验）。

4. 每小时静默同步
- 建一个每小时运行的定时任务：重新读用量，更新 history 后用 GitHub API PATCH /gists/<gist_id> 更新 muse-usage.json 内容（完整 JSON）。
- 同步成功不要给我发消息；只有连续失败影响面板时才简短告知。
- 如果 PATCH 返回 404/403（Gist 被删或权限失效），重新创建一个 secret Gist，并把新数据地址发给我让我换绑。

5. 交付
- 把数据地址发给我，并提醒我：粘贴到 Scripting 里「MusePanelShare」脚本设置页的「数据地址」，保存后添加桌面小组件（长按桌面 → 添加小组件 → Scripting → MusePanelShare，参数留空）。
- 提醒我这个地址是链接即钥匙：知道地址的人能读（改不了，改需要我的 GitHub 权限），不要外传。

注意：全程不要让我提供任何账号、密码或 Key；数据必须是我的真实用量，读不到的字段省略或填 null，绝不编造。`

export function promptFor(hosting: 'blob' | 'gist'): string {
  return hosting === 'gist' ? GIST_PROMPT : SETUP_PROMPT
}
