/**
 * 多语言：zh-Hans / zh-Hant / en / ja
 * 语言来自 Device.preferredLanguages[0]（也兼容 preferredLanguage / systemLanguageTag / language）。
 * 用法：T(lang, "w.updated") 或 T(lang, "tick.live", { code, depart })
 * 词典每行 4 列：简体 / 繁體 / English / 日本語
 */

export type Lang = "zh-Hans" | "zh-Hant" | "en" | "ja"
export const LANGS: Lang[] = ["zh-Hans", "zh-Hant", "en", "ja"]
type Row = [string, string, string, string]

export const D: Record<string, Row> = {
  // ── 日期 / 星期 ──────────────────────────────────────────────
  "wd.0": ["周日", "週日", "Sun", "日"],
  "wd.1": ["周一", "週一", "Mon", "月"],
  "wd.2": ["周二", "週二", "Tue", "火"],
  "wd.3": ["周三", "週三", "Wed", "水"],
  "wd.4": ["周四", "週四", "Thu", "木"],
  "wd.5": ["周五", "週五", "Fri", "金"],
  "wd.6": ["周六", "週六", "Sat", "土"],
  "date.cn": ["{m}月{d}日 {wd}", "{m}月{d}日 {wd}", "{mon} {d} {wd}", "{m}月{d}日 {wd}"],
  "date.today": ["今天", "今天", "Today", "今日"],
  "date.tomorrow": ["明天", "明天", "Tomorrow", "明日"],
  "date.after": ["后天", "後天", "In 2 days", "明後日"],
  "date.yesterday": ["昨天", "昨天", "Yesterday", "昨日"],

  // ── 席别 ────────────────────────────────────────────────────
  "seat.second": ["二等", "二等", "2nd", "2等"],
  "seat.first": ["一等", "一等", "1st", "1等"],
  "seat.business": ["商务", "商務", "Biz", "ビジネス"],
  "seat.hardSleeper": ["硬卧", "硬臥", "Hard slp", "硬臥"],
  "seat.softSleeper": ["软卧", "軟臥", "Soft slp", "軟臥"],
  "seat.hardSeat": ["硬座", "硬座", "Hard seat", "硬座"],
  "seat.noSeat": ["无座", "無座", "No seat", "立席"],
  "seat.premium": ["其他", "其他", "Other", "その他"],
  "seatf.second": ["二等座", "二等座", "Second class", "2等席"],
  "seatf.first": ["一等座", "一等座", "First class", "1等席"],
  "seatf.business": ["商务座", "商務座", "Business class", "ビジネス席"],
  "seatf.hardSleeper": ["硬卧", "硬臥", "Hard sleeper", "硬臥"],
  "seatf.softSleeper": ["软卧", "軟臥", "Soft sleeper", "軟臥"],
  "seatf.hardSeat": ["硬座", "硬座", "Hard seat", "硬座"],
  "seatf.noSeat": ["无座", "無座", "Standing", "立席"],
  "seatf.premium": ["特等/动卧/软座", "特等/動臥/軟座", "Premium / Sleeper / Soft seat", "特等・動臥・軟座"],

  // ── 余票值 ──────────────────────────────────────────────────
  "seat.many": ["有", "有", "Yes", "あり"],
  "seat.none": ["无", "無", "No", "なし"],
  "seat.wait": ["候补", "候補", "Wait", "補欠"],
  "seat.dash": ["—", "—", "—", "—"],

  // ── 组件静态文字 ─────────────────────────────────────────────
  "w.updated": ["更新", "更新", "Upd", "更新"],
  "w.arrPrefix": ["到 ", "到 ", "Arr ", "着 "],
  "w.th.dep": ["发车", "發車", "Dep", "発車"],
  "w.th.train": ["车次", "車次", "Train", "列車"],
  "w.th.station": ["站名", "站名", "Station", "駅名"],
  "w.th.class": ["席别", "席別", "Class", "席種"],
  "w.th.seats": ["余票", "餘票", "Seats", "残席"],
  "w.updatedAt": ["数据更新于 {t}", "資料更新於 {t}", "updated {t}", "{t} 更新"],
  "w.notice.stale": ["数据较旧 · 更新于 {t}", "資料較舊 · 更新於 {t}", "Stale · updated {t}", "データが古い · {t} 更新"],
  "w.notice.expired": ["快照已过期 · 打开 TrainBoard 同步", "快照已過期 · 開啟 TrainBoard 同步", "Snapshot expired · open TrainBoard to sync", "スナップショット切れ · TrainBoard で同期"],
  "w.empty": ["暂无数据 · 打开 TrainBoard 同步", "暫無資料 · 開啟 TrainBoard 同步", "No data · open TrainBoard to sync", "データなし · TrainBoard で同期"],
  "w.openSync": ["打开 TrainBoard 同步", "開啟 TrainBoard 同步", "Open TrainBoard to sync", "TrainBoard で同期"],
  "w.noMatch": ["没有符合条件的车次", "沒有符合條件的車次", "No trains match", "条件に合う列車がありません"],
  "w.tryOther": ["换个日期或时段试试", "換個日期或時段試試", "Try another date or time", "日付・時間帯を変えてみてください"],
  "w.lastDeparted": ["今日末班车已发出", "今日末班車已發出", "Last train has departed", "本日の終電は出発済み"],
  "w.tomorrow": ["请明日再查", "請明日再查", "Check again tomorrow", "また明日"],
  "w.depMins": ["分钟后发车", "分鐘後發車", "min to go", "分後"],
  "w.depHours": ["小时后发车", "小時後發車", "hr to go", "時間後"],
  "w.soon": ["即将发车", "即將發車", "Departing", "まもなく発車"],
  "w.status.live": ["● 有票", "● 有票", "● Available", "● あり"],
  "w.status.wait": ["● 候补", "● 候補", "● Waitlist", "● 補欠"],
  "w.status.none": ["● 无票", "● 無票", "● Sold out", "● 満席"],
  "w.status.departed": ["已发出", "已發出", "Departed", "発車済み"],
  "tick.live": [
    "本次列车 {code} 已经开始检票 · {depart} 开 · 请前往检票口候车",
    "本次列車 {code} 已開始檢票 · {depart} 開 · 請前往檢票口候車",
    "Train {code} is boarding · departs {depart} · proceed to the gate",
    "{code} は改札開始 · {depart} 発 · ホームへお進みください",
  ],
  "tick.soon": [
    "{code} 次 {depart} 开 · 即将停止检票，请尽快前往检票口",
    "{code} 次 {depart} 開 · 即將停止檢票，請盡快前往檢票口",
    "Train {code} leaves {depart} · gate closing soon",
    "{code} {depart} 発 · まもなく改札終了",
  ],
  "tick.count": [
    "共有 {n} 趟列车 · 其中 {k} 趟{seat}有余票",
    "共有 {n} 趟列車 · 其中 {k} 趟{seat}有餘票",
    "{n} trains · {k} with {seat} available",
    "全 {n} 本 · {seat} 残あり {k} 本",
  ],
  "tick.waitAll": [
    "全部车次需候补 · 可在 12306 提交候补订单等待兑现",
    "全部車次需候補 · 可在 12306 提交候補訂單等待兌現",
    "All trains waitlist only · submit a waitlist order in 12306",
    "全列車キャンセル待ち · 12306 で申し込み可能",
  ],
  "tick.soldAll": [
    "全部车次无票 · 请更换日期、席别或候车次",
    "全部車次無票 · 請更換日期、席別或候車次",
    "All sold out · try another date or class",
    "全列車満席 · 日付・席種を変えてください",
  ],

  // ── 通知 ────────────────────────────────────────────────────
  "n.departTitle": ["TrainBoard · {code}", "TrainBoard · {code}", "TrainBoard · {code}", "TrainBoard · {code}"],
  "n.departBody": [
    "{day} {date} {from}→{to} · {code} {depart} 发车 · {min} 分钟后开检",
    "{day} {date} {from}→{to} · {code} {depart} 發車 · {min} 分鐘後開檢",
    "{day} {date} {from}→{to} · {code} departs {depart} · boarding in {min} min",
    "{day} {date} {from}→{to} · {code} {depart} 発 · 改札開始まで {min} 分",
  ],
  "n.ticketTitle": ["TrainBoard · 有余票了", "TrainBoard · 有餘票了", "TrainBoard · Tickets available", "TrainBoard · 空席あり"],
  "n.seats": ["{n} 张", "{n} 張", "{n} seats", "{n} 席"],
  "n.off": ["未开启发车提醒", "未開啟發車提醒", "Departure reminders off", "発車リマインドはオフ"],
  "n.unsupported": ["当前环境不支持通知", "目前環境不支援通知", "Notifications unavailable here", "この環境では通知を利用できません"],
  "n.scheduled": ["已安排 {n} 条发车提醒", "已安排 {n} 條發車提醒", "Scheduled {n} departure reminders", "発車リマインドを {n} 件登録"],
  "n.none": ["没有需要提醒的车次（已过提醒时间）", "沒有需要提醒的車次（已過提醒時間）", "No trains to remind (already past)", "リマインド対象なし"],
  "n.ticketSent": ["已发送余票提醒", "已發送餘票提醒", "Ticket alert sent", "空席通知を送信"],
  "n.schedFail": ["通知安排失败：{e}", "通知安排失敗：{e}", "Failed to schedule: {e}", "通知の登録に失敗：{e}"],
  "n.notifyFail": ["通知失败：{e}", "通知失敗：{e}", "Notification failed: {e}", "通知に失敗：{e}"],

  // ── 错误 ────────────────────────────────────────────────────
  "err.station": [
    "未找到车站：「{name}」。请写完整站名（如 北京南）或电报码（VNP）",
    "找不到車站：「{name}」。請寫完整站名（如 北京南）或電報碼（VNP）",
    "Station not found: “{name}”. Use the full station name (e.g. 北京南) or its 3-letter code (VNP).",
    "駅が見つかりません：「{name}」。駅名（例：北京南）または電報略号（VNP）で入力してください",
  ],
  "err.stationEmpty": ["请填写出发站和到达站", "請填寫出發站和到達站", "Please enter origin and destination", "出発駅と到着駅を入力してください"],
  "err.sameStation": ["出发站和到达站相同", "出發站和到達站相同", "Origin and destination are the same", "出発駅と到着駅が同じです"],
  "err.dateFormat": ["日期格式应为 yyyy-MM-dd", "日期格式應為 yyyy-MM-dd", "Date must be yyyy-MM-dd", "日付は yyyy-MM-dd 形式で入力してください"],
  "err.notOnSale": [
    "该日期暂无数据（超出 15 天预售期或尚未开售）",
    "該日期暫無資料（超出 15 天預售期或尚未開售）",
    "No data for this date (outside the 15-day sales window or not on sale yet)",
    "この日付のデータなし（15日前販売期間外または未発売）",
  ],
  "err.blockedHtml": [
    "12306 返回了网页而不是数据（风控或需要验证）",
    "12306 回傳了網頁而不是資料（風控或需要驗證）",
    "12306 returned a web page instead of data (bot check or verification required)",
    "12306 がデータではなく Web ページを返しました（アクセス制限または認証）",
  ],
  "err.badContent": ["12306 返回内容无法解析", "12306 回傳內容無法解析", "12306 response could not be parsed", "12306 の応答を解析できません"],
  "err.badJson": ["12306 返回的 JSON 无法解析", "12306 回傳的 JSON 無法解析", "12306 JSON could not be parsed", "12306 の JSON を解析できません"],
  "err.statusFalse": ["12306 返回 status:false", "12306 回傳 status:false", "12306 returned status:false", "12306 が status:false を返しました"],
  "err.statusFalseMsg": ["12306 返回 status:false：{msg}", "12306 回傳 status:false：{msg}", "12306 status:false: {msg}", "12306 status:false：{msg}"],
  "err.rateLimit": ["12306 限流，请稍后再试", "12306 限流，請稍後再試", "12306 is rate limiting – try again later", "12306 のアクセス制限中です。しばらくお待ちください"],
  "err.redirectError": [
    "12306 返回 302 到错误页（可能被风控/需要 Cookie）",
    "12306 回傳 302 到錯誤頁（可能被風控/需要 Cookie）",
    "12306 redirected to an error page (bot check / cookie required)",
    "12306 がエラーページへリダイレクトしました（制限または Cookie が必要）",
  ],
  "err.http": ["12306 返回 HTTP {status}", "12306 回傳 HTTP {status}", "12306 returned HTTP {status}", "12306 が HTTP {status} を返しました"],
  "err.notFound": ["12306 路径不存在（HTTP 404）：{pth}", "12306 路徑不存在（HTTP 404）：{pth}", "12306 path not found (HTTP 404): {pth}", "12306 のパスが見つかりません（HTTP 404）：{pth}"],
  "err.stationTableHttp": ["获取车站表失败：HTTP {status}", "取得車站表失敗：HTTP {status}", "Failed to load station list: HTTP {status}", "駅一覧の取得に失敗：HTTP {status}"],
  "err.stationTableParse": [
    "12306 车站表解析失败（可能被风控或站点改版）",
    "12306 車站表解析失敗（可能被風控或站點改版）",
    "Could not parse the 12306 station list (bot check or site change)",
    "12306 の駅一覧を解析できません（制限またはサイト改変）",
  ],
  "err.stationTableFail": ["获取车站表失败：{msg}", "取得車站表失敗：{msg}", "Failed to load station list: {msg}", "駅一覧の取得に失敗：{msg}"],
  "err.timeout": ["{label}超时（{s} 秒）", "{label}逾時（{s} 秒）", "{label} timed out ({s}s)", "{label}がタイムアウトしました（{s} 秒）"],
  "err.fail": ["{label}失败：{msg}", "{label}失敗：{msg}", "{label} failed: {msg}", "{label}に失敗：{msg}"],
  "err.queryFail": ["12306 余票查询失败：{msg}", "12306 餘票查詢失敗：{msg}", "12306 query failed: {msg}", "12306 の残席照会に失敗：{msg}"],
  "err.redirectFail": ["12306 跳转后失败：{msg}", "12306 跳轉後失敗：{msg}", "12306 redirect failed: {msg}", "12306 のリダイレクト後に失敗：{msg}"],
  "err.readFail": ["{label}读取响应失败：{msg}", "{label}讀取回應失敗：{msg}", "{label}: failed to read response: {msg}", "{label}の応答を読み取れません：{msg}"],
  "err.syncFail": ["查询失败：{msg}", "查詢失敗：{msg}", "Query failed: {msg}", "照会に失敗：{msg}"],
  "err.pastDate": ["日期不能早于今天", "日期不能早於今天", "Date cannot be earlier than today", "日付は今日以降にしてください"],
  "lbl.stationTable": ["获取车站表", "取得車站表", "Loading stations", "駅一覧の取得"],
  "lbl.init": ["读取 12306 查询入口", "讀取 12306 查詢入口", "Reading 12306 entry", "12306 入口の取得"],
  "lbl.query": ["12306 余票查询", "12306 餘票查詢", "12306 query", "12306 残席照会"],
  "lbl.response": ["余票查询", "餘票查詢", "response", "応答"],

  // ── 主脚本页 ────────────────────────────────────────────────
  "ui.close": ["关闭", "關閉", "Close", "閉じる"],
  "ui.kicker": ["12306 · 余票大屏", "12306 · 餘票大屏", "12306 · LIVE BOARD", "12306 · 残席ボード"],
  "ui.noSnapshot": ["尚未同步", "尚未同步", "Not synced yet", "未同期"],
  "ui.sec.trip": ["行程", "行程", "Trip", "行程"],
  "ui.from": ["出发站", "出發站", "From", "出発駅"],
  "ui.fromPh": ["如 北京南 / 上海虹桥，或电报码 VNP", "如 北京南 / 上海虹橋，或電報碼 VNP", "e.g. 北京南 / 上海虹桥, or code VNP", "例：北京南 / 上海虹橋、または電報略号 VNP"],
  "ui.to": ["到达站", "到達站", "To", "到着駅"],
  "ui.toPh": ["如 上海虹桥 / 杭州，或电报码 AOH", "如 上海虹橋 / 杭州，或電報碼 AOH", "e.g. 上海虹桥 / 杭州, or code AOH", "例：上海虹橋 / 杭州、または電報略号 AOH"],
  "ui.swap": ["对调", "對調", "Swap", "入れ替え"],
  "ui.day.custom": ["指定", "指定", "Pick", "指定"],
  "ui.date.willQuery": ["将查询：{d}（{rel}）", "將查詢：{d}（{rel}）", "Will query: {d} ({rel})", "検索日：{d}（{rel}）"],
  "ui.date.pickTitle": ["查询日期（{d}）", "查詢日期（{d}）", "Date ({d})", "検索日（{d}）"],
  "ui.sec.pref": ["筛选与偏好", "篩選與偏好", "Filters & preferences", "絞り込みと設定"],
  "ui.pref.seat": ["偏好席别", "偏好席別", "Preferred class", "優先席種"],
  "ui.pref.fav": ["收藏车次", "收藏車次", "Favorite trains", "お気に入り列車"],
  "ui.pref.favPh": ["G1 G3 或 北京南（空格/逗号分隔，留空=全部）", "G1 G3 或 北京南（空格/逗號分隔，留空=全部）", "G1 G3 or 北京南 (space/comma; empty = all)", "G1 G3 や 北京南（空白・カンマ区切り、空＝すべて）"],
  "ui.pref.window": ["出发时段", "出發時段", "Departure window", "出発時間帯"],
  "ui.pref.windowHint": ["留空=不限", "留空=不限", "empty = any", "空＝指定なし"],
  "ui.pref.from": ["从", "從", "From", "開始"],
  "ui.pref.to": ["到", "到", "To", "終了"],
  "ui.pref.look": ["组件外观", "組件外觀", "Widget look", "ウィジェット表示"],
  "ui.pref.lookAuto": ["自动", "自動", "Auto", "自動"],
  "ui.pref.lookPaper": ["纸质", "紙質", "Paper", "紙"],
  "ui.pref.waitlist": ["无票时显示「候补」", "無票時顯示「候補」", "Show “Waitlist” when sold out", "満席時「補欠」と表示"],
  "ui.pref.maxRows": ["大号行数上限", "大號行數上限", "Large widget rows", "大サイズ行数"],
  "ui.pref.rowsN": ["{n} 行", "{n} 行", "{n} rows", "{n} 行"],
  "ui.pref.foot": ["收藏车次与出发时段都可留空，表全部车次。", "收藏車次與出發時段都可留空，表全部車次。", "Leave favorites and time window empty to list all trains.", "お気に入りと時間帯は空欄で全列車を表示します。"],
  "ui.sec.notify": ["通知（可选，本地）", "通知（可選，本地）", "Notifications (local, optional)", "通知（任意・ローカル）"],
  "ui.notify.foot": [
    "只安排本地通知，不登录、不自动下单。后台不会主动抓取 12306；「有票提醒」在每次同步时比较新旧快照后发送。",
    "只安排本地通知，不登入、不自動下單。背景不會主動抓取 12306；「有票提醒」在每次同步時比較新舊快照後發送。",
    "Local notifications only – no sign-in, no orders. Scripts cannot poll 12306 in the background; the ticket alert compares the new snapshot with the previous one at each sync.",
    "ローカル通知のみ（ログイン・予約は行いません）。バックグラウンドで 12306 を取得することはできず、「空席通知」は同期時に新旧スナップショットを比較して送信します。",
  ],
  "ui.notify.depart": ["发车前提醒", "發車前提醒", "Remind before departure", "発車前リマインド"],
  "ui.notify.off": ["关闭", "關閉", "Off", "オフ"],
  "ui.notify.minN": ["发车前 {n} 分钟", "發車前 {n} 分鐘", "{n} min before", "発車 {n} 分前"],
  "ui.notify.ticket": ["出现有票时提醒", "出現有票時提醒", "Alert when tickets appear", "空席が出たら通知"],
  "ui.sync": ["同步余票", "同步餘票", "Sync tickets", "残席を更新"],
  "ui.syncing": ["正在查询 12306…", "正在查詢 12306…", "Querying 12306…", "12306 に問い合わせ中…"],
  "ui.sync.ok": ["同步成功：{n} 趟（共 {total} 趟）", "同步成功：{n} 趟（共 {total} 趟）", "Synced: {n} trains (of {total})", "同期完了：{n} 本（全 {total} 本）"],
  "ui.sync.keepOld": ["已保留上次快照", "已保留上次快照", "previous snapshot kept", "前回のスナップショットを保持"],
  "ui.sync.last": ["上次同步：{from} → {to} · {day} {date} · {n} 趟（共 {total}）", "上次同步：{from} → {to} · {day} {date} · {n} 趟（共 {total}）", "Last sync: {from} → {to} · {day} {date} · {n} trains (of {total})", "前回の同期：{from} → {to} · {day} {date} · {n} 本（全 {total}）"],
  "ui.sync.diffDate": [" · 与当前日期不同", " · 與當前日期不同", " · different from selected date", " · 選択日と異なります"],
  "ui.sync.none": ["还没有快照。点下方「同步余票」写入快照，组件即可显示。", "還沒有快照。點下方「同步餘票」寫入快照，組件即可顯示。", "No snapshot yet. Tap “Sync tickets” below and the widget will show the result.", "スナップショットがありません。下の「残席を更新」を押すとウィジェットに表示されます。"],
  "ui.results": ["本次结果（{n} 趟）", "本次結果（{n} 趟）", "Results ({n} trains)", "今回の結果（{n} 本）"],
  "ui.results.empty": ["没有符合条件的车次：试试清空收藏车次或放宽出发时段。", "沒有符合條件的車次：試試清空收藏車次或放寬出發時段。", "No trains match: clear favorites or widen the departure window.", "条件に合う列車がありません。お気に入りを空にするか時間帯を広げてください。"],
  "ui.suspended": ["暂停发售", "暫停發售", "Suspended", "発売中止"],
  "ui.about": ["说明", "說明", "About", "説明"],
  "ui.about.text": [
    "数据来自 12306 公开余票接口（kyfw.12306.cn），不登录、不查个人信息、无下单功能。余票字段：数字=剩余张数，「有」=有票未显示张数，「无」=无票（全部无票时显示「候补」），「*」=未开售。余票变化快，以 12306 官方为准。",
    "資料來自 12306 公開餘票介面（kyfw.12306.cn），不登入、不查個人資訊、無下單功能。餘票欄位：數字=剩餘張數，「有」=有票未顯示張數，「無」=無票（全部無票時顯示「候補」），「*」=未開售。餘票變化快，以 12306 官方為準。",
    "Data comes from 12306's public availability API (kyfw.12306.cn). No sign-in, no personal data, no bookings. Values: number = seats left, “有” = available (count not shown), “无” = none (“候补” waitlist when the whole train is sold out), “*” = not on sale yet. Availability changes quickly – 12306 is authoritative.",
    "データは 12306 の公開残席 API（kyfw.12306.cn）から取得しています。ログイン・個人情報・予約機能はありません。残席の表記：数字＝残数、「有」＝空席あり（数非公開）、「无」＝満席（全席満席は「候補」）、「*」＝未発売。残席は変動が早いため、12306 公式を優先してください。",
  ],
}

/* ------------------------------------------------------------------ */
/* 语言检测与查询                                                       */
/* ------------------------------------------------------------------ */

export function detectLang(raw?: string | null): Lang {
  const s = String(raw ?? "").toLowerCase().replace(/_/g, "-")
  if (s.startsWith("zh")) {
    if (s.includes("hant") || s.includes("-tw") || s.includes("-hk") || s.includes("-mo")) return "zh-Hant"
    return "zh-Hans"
  }
  if (s.startsWith("ja")) return "ja"
  if (s.startsWith("en")) return "en"
  if (s.startsWith("yue")) return "zh-Hant"
  return "en"
}

/** 读取系统首选语言：Device.preferredLanguages[0]（兼容 preferredLanguage / systemLanguageTag） */
export function currentLang(): Lang {
  try {
    const d: any = (globalThis as any).Device
    if (!d) return "zh-Hans"
    let raw: string | undefined
    if (typeof d.preferredLanguage === "string" && d.preferredLanguage) raw = d.preferredLanguage
    else if (Array.isArray(d.preferredLanguages) && d.preferredLanguages.length) raw = d.preferredLanguages[0]
    else if (typeof d.systemLanguageTag === "string") raw = d.systemLanguageTag
    else if (typeof d.language === "string") raw = d.language
    return detectLang(raw)
  } catch {
    return "zh-Hans"
  }
}

export function T(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const row = D[key]
  let s = row ? row[Math.max(0, LANGS.indexOf(lang))] : key
  if (vars) {
    for (const k of Object.keys(vars)) {
      s = s.split("{" + k + "}").join(String(vars[k]))
    }
  }
  return s
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export function weekdayText(lang: Lang, dow: number): string {
  return T(lang, "wd." + (((dow % 7) + 7) % 7))
}

export function monthShort(enMonth0: number): string {
  return MONTHS_EN[((enMonth0 % 12) + 12) % 12]
}

export function seatLabelText(lang: Lang, key: string, full = false): string {
  const k = (full ? "seatf." : "seat.") + key
  return D[k] ? T(lang, k) : key
}
