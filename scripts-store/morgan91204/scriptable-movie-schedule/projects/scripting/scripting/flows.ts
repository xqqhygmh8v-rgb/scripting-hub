// 資料排程的清單和「多久沒成功算落後」的標準：只有這一份。App 的「排程狀況」（src/core.ts）和伺服器的管理員通知（web/push.js 的 flowAlertPlan）都讀這裡。
// 伺服器和測試直接用 Node 讀這個檔：不要 import 別的檔，也不要用只有編譯後才有的寫法（enum 這類）
export interface DataFlow { id: string; label: string; what: string; every: string; lateH: number /* 超過幾小時沒成功算落後 */; admin?: boolean; own?: boolean /* 有自己的通知（web/push.js 的 liveCheck、macAlert），不併進排程落後的通知 */ }
export const DATA_FLOWS: DataFlow[] = [
  { id: "meta", label: "場次與電影資料", what: "各影城場次、四大評分、海報、即將上映、影展", every: "每小時整點", lateH: 3 },
  { id: "boxoffice", label: "票房", what: "官方約每週二公布上一週的數字", every: "每小時檢查", lateH: 3 },
  { id: "community", label: "片刻評分", what: "清單上的片刻評分和貼文數；電影頁裡的是即時的", every: "每 30 分鐘", lateH: 2 },
  { id: "ratings", label: "歷年電影評分", what: "年度排行裡舊片的四大評分，分批補齊", every: "每 6 小時", lateH: 14 },
  { id: "backup-user", label: "使用者資料備份", what: "評分、貼文、看過的片、特典、收藏、帳號", every: "每天凌晨 4 點", lateH: 30, admin: true },
  { id: "backup", label: "電影資料備份", what: "場次、評分總表、影展劇照", every: "每週一凌晨 3 點", lateH: 24 * 8.5, admin: true },
  { id: "app-live", label: "手機 App 換新版", what: "把網站跑滿 6 小時的程式放給手機 App；沒有新的就不放", every: "每天清晨 5 點", lateH: 24 * 8, admin: true, own: true },
  { id: "mac", label: "Mac Mini 官網場次", what: "秀泰、新光、威秀和十幾間擋雲端機房的影城官網（從站長的 Mac Mini 讀；點進去看每一間）", every: "每小時", lateH: 3, admin: true, own: true },
];
/** 上次成功是 ok（毫秒）的排程，現在算不算落後 */
export const flowLate = (f: DataFlow, ok: number, now: number): boolean => now - ok > f.lateH * 3600e3;
