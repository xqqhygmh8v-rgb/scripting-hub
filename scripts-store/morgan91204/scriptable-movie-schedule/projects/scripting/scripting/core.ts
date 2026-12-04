// 資料層：型別、設定檔、網路、四個來源的讀取。畫面在 main.tsx。
import { PARSERS_JS } from "./parsers.gen";
import { platform } from "./platform";
import { GEO } from "./geo";
import { AT_BUILTIN, AT_COVERED, AT_SKIP, AT_REGIONS } from "./at-list";
import type { Movie, Version, TwCinema, TwDay, MultiDay, SpotMovie, LuxFilm, NwacEvent, AtTheater, AtDay, TwMovie, TwMovieDay, TwMovieCinema } from "./parsers";
export type { TwMovie, TwMovieDay, TwMovieCinema } from "./parsers";
export type { Movie, Version } from "./parsers";

// ───────────────────────── 資料模型 ─────────────────────────

export type Source = "tw" | "eslite" | "spot-hs" | "spot-taipei" | "lux" | "nwac" | "at";

export interface Cinema {
  id: string;
  name: string;
  city: string;
  district: string;
  source: Source;
  url: string; // 官方或場次通時刻表
  address?: string;
  aliases?: string;
}

export interface Pick {
  cinema: Cinema;
  address: string;
  booking: string;
  sourceUrl: string;
  date: string; // 片單日期（營業日）
  movie: Movie;
  version: Version;
  time: string;
}

export interface Settings {
  favorites: string[];
  safariOpen?: boolean; // 網頁版（加到主畫面的）：外部連結直接用 Safari 開，不用內建瀏覽器（只存在這台裝置；預設關）
  recentCinemas?: string[]; // 最近查看的影城（最多 6 間，新的在前；只存在這台裝置）
  calendar?: string;
  ads: number;
  tmdbToken?: string; // TMDB API Read Access Token：有填才會幫沒有片長的電影補片長
  maps?: MapsApp; // 導航用哪個地圖（預設 Apple 地圖）
  favMovies?: FavMovie[]; // 收藏電影（含影展片）
  favIssuers?: string[]; // 收藏發行商（官方票房資料裡的名稱）
  installSeen?: number; // 第一次用瀏覽器開啟時，看過「加到主畫面」的說明了
  installOff?: boolean; // 首頁最上面「加到主畫面」的提醒按掉了
  installLogin?: boolean; // 在瀏覽器登入之後，看過「接著加到主畫面」的說明了
  firstRunAsked?: boolean; // 第一次從主畫面開啟時，問過要不要開通知了
  notifyAsked?: boolean | number; // 上次問「要不要開通知」的時間（寫短評、追蹤別人之後問；兩個禮拜內不重複問）
  notifyNudgeOff?: boolean; // 社群頁籤上「還沒開通知」的提醒按掉了
  myEmoji?: string[]; // 編輯個人檔案時自己加進清單的表情符號（只是方便再選，存在這台裝置）
  genreSaid?: string[]; // 這台回報過類別的片（鍵；回報過就不再問「類別是不是…」）
  seenWeek?: string; // 看過的最新一週票房（結束日；每台裝置各自記）
  seenLog?: string; // 看過的最新一段更新內容（每台裝置各自記，不同步）
  notify?: NotifyPrefs; // 收藏電影通知要哪幾種（網頁版；沒設過 = 全部都要）
}
/** 收藏電影通知種類：open 開放場次了、rel 上映了、end 快下檔了、fest 影展開始了 */
export interface NotifyPrefs {
  open: boolean; rel: boolean; end: boolean; fest: boolean;
  favc?: boolean; fmt?: boolean; pre?: boolean; rate?: boolean; week?: boolean; flist?: boolean; cweek?: boolean; reply?: boolean; follow?: boolean; admin?: boolean;
  fmts?: string[]; // 特殊廳有場次時：要哪幾種廳（IMAX、杜比…）
  preDays?: number; // 上映前幾天提醒（預設 3）
  quietOn?: boolean; quietFrom?: number; quietTo?: number; // 勿擾時段（預設開，22 點到 9 點）
  endMax?: number; // 快下檔：放映的影城剩下幾間以下才通知（自己填，1 到 30；預設 3）
  endScope?: "all" | "city" | "fav"; // 舊的寫法（只能三選一）；現在看 endFav 和 endCities
  endFav?: boolean; // 算收藏影城
  endCities?: string[]; // 算這些縣市（可以好幾個）；跟收藏影城可以一起選，兩邊合起來算；都沒選 = 全台
}
/** 「快下檔」算哪些影城：收藏影城要不要算、哪些縣市（都沒有 = 全台） */
export function notifyEndPick(p: NotifyPrefs): { fav: boolean; cities: string[] } {
  const fav = p.endFav !== undefined ? !!p.endFav : p.endScope === "fav";
  return { fav, cities: p.endFav === undefined && p.endScope === "fav" ? [] : p.endCities || [] };
}
/** 「快下檔」算哪些影城的說法：「全台」「台北市、新北市」「收藏影城」「收藏影城＋台北市」 */
export function notifyEndScope(p: NotifyPrefs): string {
  const { fav, cities: cs } = notifyEndPick(p);
  const ct = cs.length > 3 ? `${cs.slice(0, 2).join("、")}等 ${cs.length} 個縣市` : cs.join("、");
  return [fav ? "收藏影城" : "", ct].filter(Boolean).join("＋") || "全台";
}
/** 交給通知伺服器的整包設定：要哪幾種、快下檔的門檻與範圍、收藏的片（只有片名鍵、片名、影展代碼）。
 *  收藏影城只有在範圍有選「收藏影城」時才傳 */
export function notifyPayload(s: Settings): { prefs: Record<string, boolean>; opt: { fmts: string[]; preDays: number; quiet: { on: boolean; from: number; to: number }; cinemas: string[] }; endCfg: { max: number; scope: string; cities: string[]; cinemas: string[] }; favs: ReturnType<typeof notifyFavs> } {
  const p = notifyPrefs(s);
  const pick = notifyEndPick(p);
  const scope = pick.fav && pick.cities.length ? "mix" : pick.fav ? "fav" : pick.cities.length ? "city" : "all";
  return {
    prefs: Object.fromEntries(NOTIFY_KINDS.map((k) => [k.id, !!p[k.id]])),
    // 收藏影城只有開了「收藏影城開始放映時」或「收藏影城每週新片」才傳
    opt: { fmts: (p.fmts || []).filter((f) => (FORMATS as readonly string[]).indexOf(f) >= 0), preDays: p.preDays || 3, quiet: notifyQuiet(p), cinemas: p.favc || p.cweek ? s.favorites.slice(0, 80) : [] },
    endCfg: { max: Math.min(30, Math.max(1, p.endMax || 3)), scope, cities: pick.cities, cinemas: pick.fav ? s.favorites.slice(0, 80) : [] },
    favs: notifyFavs(s),
  };
}
export type NotifyKind = "open" | "rel" | "end" | "fest" | "favc" | "fmt" | "pre" | "rate" | "week" | "flist" | "cweek" | "reply" | "follow" | "admin";
/** 通知種類。group：fav = 跟著收藏的電影走；all = 不用收藏也會發（預設關） */
export const NOTIFY_KINDS: { id: NotifyKind; label: string; note: string; group: "fav" | "all" | "social" | "admin" }[] = [
  { id: "open", label: "開放場次時", note: "還沒排片的片，戲院開始排場次、可以訂票了", group: "fav" },
  { id: "pre", label: "上映前提醒", note: "上映前幾天提醒一次", group: "fav" },
  { id: "rel", label: "上映時", note: "收藏的片正式上映的那一天", group: "fav" },
  { id: "favc", label: "收藏影城開始放映時", note: "你收藏的影城排了這部片（今天或明天有場次）", group: "fav" },
  { id: "fmt", label: "特殊廳有場次時", note: "IMAX、杜比、4DX 等你選的廳別開始有場次", group: "fav" },
  { id: "rate", label: "評分出爐時", note: "有了 IMDb 或番茄指數", group: "fav" },
  { id: "end", label: "快下檔時", note: "放映的影城變少到你設定的間數以下", group: "fav" },
  { id: "fest", label: "影展開始時", note: "收藏的影展片所屬的影展開始了", group: "fav" },
  { id: "cweek", label: "收藏影城每週新片", note: "每週四早上一則：你收藏的影城這一週新上哪些片", group: "all" },
  { id: "week", label: "每週新片", note: "每週四早上一則：這一週上映哪些片", group: "all" },
  { id: "flist", label: "影展片單公布時", note: "有影展公布了片單", group: "all" },
  { id: "reply", label: "有人回覆或提到我時", note: "回覆你的短評，或在短評裡 @你；推和噓不會跳通知，只列在「通知」頁籤裡", group: "social" },
  { id: "admin", label: "有新的檢舉或意見回饋時", note: "只有管理員會收到：短評被檢舉、帳號被檢舉、有人送出意見回饋", group: "admin" },
  { id: "follow", label: "有人追蹤我時", note: "包含對方回追你、有人送出追蹤要求、對方接受了你的追蹤要求", group: "social" },
];
/** 「上映前提醒」可以選幾天前 */
export const NOTIFY_PRE_STEPS = [1, 3, 7];
export const notifyPrefs = (s: Settings): NotifyPrefs => ({ open: true, rel: true, end: true, fest: true, favc: true, fmt: false, pre: true, rate: false, week: false, flist: false, cweek: false, reply: true, follow: true, admin: true, ...(s.notify || {}) });
/** 勿擾時段（幾點到幾點不發）。預設關閉；打開的話預設是晚上十點到早上九點 */
export const notifyQuiet = (p: NotifyPrefs): { on: boolean; from: number; to: number } => ({ on: p.quietOn === true, from: p.quietFrom ?? 22, to: p.quietTo ?? 9 });
/** 交給通知伺服器的收藏清單：只有片名鍵、片名、影展代碼（海報、收藏時間這些不傳） */
export const notifyFavs = (s: Settings): { key: string; title: string; fest?: { id: string; name: string } }[] =>
  (s.favMovies || []).map((f) => ({ key: f.key, title: f.title, ...(f.fest ? { fest: { id: f.fest.id, name: f.fest.name } } : {}) }));
/** 收藏的一部電影：key = 去掉裝飾字的片名（跟片刻評分同一把鍵，所以片名帶「重映」「特別場」也算同一部）。
 *  記下片名、英文片名、海報，下檔後清單上還是看得到；fest = 從哪個影展收藏的（影展結束後也連得回去） */
export interface FavMovie { key: string; title: string; en?: string; poster?: string; fest?: { id: string; film: string; name: string }; fid?: string /* 電影編號（收藏當下認得出來才有） */; at: number }

export type MapsApp = "apple" | "google";
export const MAPS_LABEL: Record<MapsApp, string> = { apple: "Apple 地圖", google: "Google 地圖" };
/** 導航連結：Apple 地圖或 Google 地圖（分享、行程備註、點地址都用這個）。
 *  short = 會被人看到的地方（行事曆備註、分享的文字）：只用影城名稱搜尋、網址用短的寫法，
 *  免得中文地址變成七八行的 %E5…（地址在備註裡另外有一行，點了一樣能導航） */
export function mapsUrl(name: string, address?: string, app: MapsApp = "apple", short = false): string {
  if (short) return `https://${app === "google" ? "maps.google.com" : "maps.apple.com"}/?q=${encodeURIComponent(name)}`;
  if (app === "google")
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, address].filter(Boolean).join(" "))}`;
  return `https://maps.apple.com/?q=${encodeURIComponent(name)}${address ? "&address=" + encodeURIComponent(address) : ""}`;
}

export const TW = "https://twshowtimes.com";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

export const EXTRA: Cinema[] = [
  {
    id: "eslite",
    name: "誠品電影院",
    city: "台北市",
    district: "信義區",
    source: "eslite",
    url: "https://meet.eslite.com/tw/tc/gallery/movieschedule/201803020001",
    address: "台北市信義區菸廠路80號B1",
    aliases: "誠品 松菸",
  },
  {
    id: "spot-hs",
    name: "光點華山電影館",
    city: "台北市",
    district: "中正區",
    source: "spot-hs",
    url: "https://www.spot-hs.org.tw/movie/schedule.html",
    address: "台北市中正區八德路一段1號",
    aliases: "光點 華山",
  },
  {
    id: "spot-taipei",
    name: "光點台北（台北之家）",
    city: "台北市",
    district: "中山區",
    source: "spot-taipei",
    url: "https://www.spot.org.tw/schedule/schedule_one.html",
    address: "台北市中山區中山北路二段18號",
    aliases: "光點 台北之家 spot",
  },
  {
    id: "lux",
    name: "樂聲影城",
    city: "台北市",
    district: "萬華區",
    source: "lux",
    url: "https://www.luxcinema.com.tw/web/2020.php?type=ShowTimes",
    address: "台北市萬華區武昌街二段",
    aliases: "樂聲 lux 西門 西門町 電影街",
  },
  {
    id: "nwac",
    name: "內惟戲院（內惟藝術中心）",
    city: "高雄市",
    district: "鼓山區",
    source: "nwac",
    url: "https://www.nwac.org.tw/tw/movie-showings",
    address: "高雄市鼓山區馬卡道路329號",
    aliases: "內惟 內惟藝術中心 藝術中心 高美館 美術館 nwac",
  },
];

/** 縣市分區（影城頁上面那一排跳轉用） */
export const REGIONS: [string, string[]][] = [
  ["北部", ["台北市", "新北市", "基隆市", "桃園市", "新竹市", "新竹縣", "宜蘭縣"]],
  ["中部", ["苗栗縣", "台中市", "彰化縣", "南投縣", "雲林縣"]],
  ["南部", ["嘉義市", "嘉義縣", "台南市", "高雄市", "屏東縣"]],
  ["東部", ["花蓮縣", "台東縣"]],
  ["離島", ["澎湖縣", "金門縣", "連江縣"]],
];
/** 搜尋影城用的別名：品牌的英文名、所在的商圈和百貨（人工維護；影城名稱對得上規則的就加上這些字） */
const CINEMA_ALIAS: [RegExp, string][] = [
  [/威秀|MUVIE/i, "vieshow 威秀"], [/MUVIE/i, "muvie"], [/秀泰/, "showtime 秀泰"], [/國賓/, "ambassador 國賓"], [/新光影城/, "sk skcinema 新光三越"], [/in89/i, "in89 豪華"],
  [/台北西門威秀|國賓大戲院|喜樂時代影城今日店|台北真善美|新光影城台北獅子林|樂聲/, "西門 西門町 電影街"],
  [/台北信義威秀|台北松仁|大巨蛋秀泰|誠品電影院/, "信義 信義商圈 101"], [/大巨蛋/, "巨蛋 松菸"], [/京站/, "台北車站 北車 轉運站 qsquare"],
  [/美麗華大直|美麗新大直/, "大直 摩天輪 內湖"], [/微風影城/, "微風廣場 breeze"], [/南港LaLaport/i, "lalaport 南港車站"], [/喜樂時代影城南港/, "citylink 南港車站"],
  [/百老匯影城公館/, "公館 台大"], [/欣欣秀泰/, "林森北路 欣欣百貨"], [/長春國賓/, "長春路"], [/大遠百/, "遠百 遠東百貨"], [/板橋大遠百/, "板橋車站 megacity 新板"],
  [/中和環球/, "global mall 環球購物中心"], [/林口MITSUI/i, "三井 outlet"], [/新店裕隆城/, "裕隆城 大坪林"], [/TIGER CITY/i, "老虎城 七期"], [/台中大遠百/, "top city 七期"],
  [/台中站前秀泰/, "台中車站 火車站"], [/麗寶/, "麗寶樂園 outlet"], [/新光影城台中中港/, "中港 台灣大道"], [/南紡/, "南紡購物中心"], [/台南大遠百/, "公園路"],
  [/夢時代/, "dream mall 統一夢時代"], [/草衙道/, "skm park 大魯閣"], [/義大/, "義大世界 義大遊樂世界"], [/駁二/, "pier2 駁二藝術特區"], [/大立/, "大立百貨"],
  [/新竹巨城/, "big city 遠東巨城"], [/統領/, "統領百貨"], [/桃知道/, "桃園車站"], [/青埔/, "華泰 高鐵桃園 outlet"], [/台茂/, "台茂購物中心 南崁"],
];
const searchNorm = (t: string) => String(t || "").normalize("NFKC").toLowerCase().replace(/臺/g, "台").replace(/[\s_\-・·]/g, "");
/** 用關鍵字找影城：影城名稱完全符合的排最前面，再來是名稱裡有、品牌或商圈別名、行政區和縣市 */
export function searchCinemas(list: Cinema[], q: string): Cinema[] {
  const k = searchNorm(q);
  if (!k) return [];
  const hits: { c: Cinema; rank: number; i: number }[] = [];
  list.forEach((c, i) => {
    const name = searchNorm(c.name);
    const alias = searchNorm(`${c.aliases || ""} ${CINEMA_ALIAS.filter((r) => r[0].test(c.name)).map((r) => r[1]).join(" ")} ${c.id}`);
    const rank = name === k ? 0 : name.indexOf(k) === 0 ? 1 : name.indexOf(k) > 0 ? 2 : alias.indexOf(k) >= 0 ? 3 : searchNorm(c.district).indexOf(k) >= 0 ? 4 : searchNorm(c.city).indexOf(k) >= 0 ? 5 : -1;
    if (rank >= 0) hits.push({ c, rank, i });
  });
  return hits.sort((a, b) => a.rank - b.rank || a.i - b.i).map((h) => h.c);
}
export const CITY_ORDER = [
  "基隆市", "台北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "台中市", "彰化縣", "南投縣", "雲林縣",
  "嘉義市", "嘉義縣", "台南市", "高雄市", "屏東縣", "宜蘭縣", "花蓮縣", "台東縣", "澎湖縣", "金門縣", "連江縣",
];
export const AD_STEPS = [0, 10, 15, 20];
/** 設定頁的說明：預留時間為什麼預設 10 分鐘 */
export const ADS_NOTE = "依《電影法施行細則》，戲院每場正片前的廣告與預告合計原則上是 9 分鐘（預告片可以再多放），所以預設預留 10 分鐘。各戲院實際長度不同，可以自己調整。";
export const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

// ───────────────────────── 小工具 ─────────────────────────

export const todayTPE = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
export const nowHM = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(11, 16);
export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const weekday = (d: string) => WEEK[new Date(d + "T00:00:00Z").getUTCDay()];
export const isLate = (t: string) => t < "05:00"; // 凌晨場（00:00–04:59）
/** 凌晨場放在哪一天的片單：場次通放在「實際日期」那天（跟開眼比對過：同一場開眼列在前一天片單的最後、場次通列在當天片單的最前面）；
 *  其他來源（開眼、各影城官網）放在前一個營業日，實際日期要加一天 */
export const lateOnOwnDate = (source: string) => source === "tw";
/** 這一場實際開演的日期（YYYY-MM-DD） */
export const showDay = (source: string, date: string, time: string) => (isLate(time) && !lateOnOwnDate(source) ? addDays(date, 1) : date);
/** 片單上的凌晨場算不算「這個營業日晚上的場次」（還沒演）：場次通當天片單上的凌晨場是今天清晨的，已經過了 */
export const lateIsTonight = (source: string, time: string) => isLate(time) && !lateOnOwnDate(source);

export function dateLabel(d: string): string {
  const [, m, dd] = d.split("-").map(Number);
  const t = todayTPE();
  const tag = d === t ? " 今天" : d === addDays(t, 1) ? " 明天" : d === addDays(t, 2) ? " 後天" : "";
  return `${m}/${dd}（${weekday(d)}）${tag}`;
}

export function tpeDate(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+08:00`);
}

export function fmt(dt: Date): string {
  const s = new Date(dt.getTime() + 8 * 3600e3).toISOString();
  const d = s.slice(0, 10);
  return `${d.replace(/-/g, "/")}（${weekday(d)}）${s.slice(11, 16)}`;
}

// ───────────────────────── 設定 ─────────────────────────

/** 這台裝置之前有沒有存過設定（沒有 = 第一次使用） */
export let settingsStored = false;
export async function loadSettings(): Promise<Settings> {
  const def: Settings = { favorites: ["vscinemas-xinyi", "eslite", "spot-hs", "spot-taipei"], ads: 10 };
  try {
    const json = await platform().loadSettingsJSON();
    settingsStored = !!json;
    const s: Settings = json ? { ...def, ...JSON.parse(json) } : def;
    // 收藏影城裡被併掉的重複戲院，換成留下來的那一筆
    let alias = cinemaAlias;
    if (!alias) { try { alias = JSON.parse(platform().cacheGet("cinema-alias.json") || "{}") || {}; } catch (_) { alias = {}; } }
    if (alias && s.favorites.some((id) => alias![id])) s.favorites = s.favorites.map((id) => alias![id] || id).filter((id, i, all) => all.indexOf(id) === i);
    return s;
  } catch (_) {
    return def;
  }
}

let settingsSavedHook: ((s: Settings) => void) | null = null;
/** 設定存檔之後要做的事（網頁版登入 Google 時：把設定同步到伺服器） */
export function setSettingsSavedHook(fn: ((s: Settings) => void) | null): void { settingsSavedHook = fn; }
export function saveSettings(s: Settings): void {
  platform().saveSettingsJSON(JSON.stringify(s, null, 1));
  if (settingsSavedHook) { try { settingsSavedHook(s); } catch (_) {} }
}
// ── 用 Google 登入同步設定（網頁版）──
const DEFAULT_FAVORITES = ["vscinemas-xinyi", "eslite", "spot-hs", "spot-taipei"];
/** 會同步的設定：三種收藏、廣告時間、地圖、通知的選項。行事曆名稱是每台裝置各自的，不同步 */
export interface SyncData { favorites: string[]; favMovies?: FavMovie[]; favIssuers?: string[]; ads: number; maps?: MapsApp; notify?: NotifyPrefs }
export function syncPick(s: Settings): SyncData {
  return { favorites: s.favorites, favMovies: s.favMovies || [], favIssuers: s.favIssuers || [], ads: s.ads, ...(s.maps ? { maps: s.maps } : {}), ...(s.notify ? { notify: s.notify } : {}) };
}
/** 把伺服器上的那一份整個套用到這台（另一台改過之後，這台開啟時用） */
export function syncApply(s: Settings, r: Partial<SyncData>): Settings {
  const out: Settings = { ...s };
  if (Array.isArray(r.favorites)) out.favorites = r.favorites.filter((x) => typeof x === "string");
  if (Array.isArray(r.favMovies)) out.favMovies = r.favMovies.filter((f) => f && typeof f.key === "string" && typeof f.title === "string");
  if (Array.isArray(r.favIssuers)) out.favIssuers = r.favIssuers.filter((x) => typeof x === "string");
  if (typeof r.ads === "number") out.ads = r.ads;
  if (r.maps === "apple" || r.maps === "google") out.maps = r.maps;
  if (r.notify && typeof r.notify === "object") out.notify = r.notify;
  return out;
}
/** 第一次在這台登入：兩邊的收藏合在一起（這台如果還是預設的那四間影城，就不帶過去）；其他設定以伺服器上的為準 */
export function syncMerge(local: Settings, r: Partial<SyncData>): Settings {
  const uniq = <T,>(list: T[], key: (x: T) => string) => list.filter((x, i) => list.findIndex((y) => key(y) === key(x)) === i);
  const untouched = local.favorites.length === DEFAULT_FAVORITES.length && local.favorites.every((x, i) => x === DEFAULT_FAVORITES[i]);
  const remote = syncApply(local, r);
  return {
    ...remote,
    favorites: Array.isArray(r.favorites) ? uniq([...remote.favorites, ...(untouched ? [] : local.favorites)], (x) => x) : local.favorites,
    favMovies: uniq([...(remote.favMovies || []), ...(local.favMovies || [])], (x) => x.key),
    favIssuers: uniq([...(remote.favIssuers || []), ...(local.favIssuers || [])], (x) => x),
  };
}

const cacheGet = (name: string) => platform().cacheGet(name);
const cacheSet = (name: string, v: string) => platform().cacheSet(name, v);

/** 換了新版：手機上存的伺服器資料快取丟掉、重新拿（新版常會多欄位、換格式，舊的留著會變成「新畫面配舊資料」）。
 *  使用者自己的東西（設定、評分用的裝置代號、投過的票）不動。網頁版另外有自己的一套（web/shim.ts，整批清）；這裡給 Scripting 版用 */
export function dropStaleCaches(version: string): void {
  try {
    if (!version || cacheGet("cache-version.txt") === version) return;
    const thisYear = Number(todayTPE().slice(0, 4));
    const names = ["meta2.json", "ratings-years3.json", "boxoffice-years3.json", "boxoffice5.json", "boxoffice-weeks.json", "upcoming.json", "festival.json", "official.json", "showtimes.json", "tw-near.json", "tw-far.json"];
    for (let y = 2016; y <= thisYear; y++) names.push(`intro-${y}.json`, `festival-${y}.json`);
    for (const n of names) if (cacheGet(n)) cacheSet(n, ""); // 空字串 = 沒有：讀的地方都會當成還沒抓過
    cacheSet("cache-version.txt", version);
  } catch (_) {}
}

// ───────────────────────── 網路與解析 ─────────────────────────

async function get(url: string): Promise<{ ok: boolean; body: string }> {
  const r = await platform().fetchText(url, { "User-Agent": UA, "Accept-Language": "zh-TW,zh;q=0.9" });
  return { ok: r.status >= 200 && r.status < 300, body: r.body };
}

async function getText(url: string): Promise<string> {
  const r = await get(url);
  if (!r.ok) throw new Error("網站暫時讀不到：" + url);
  return r.body;
}

// 解析器在隱藏的 WebView 裡用瀏覽器原生 DOMParser 跑，比正規表達式穩定。
// 解析器原始碼（parsers.ts）在建置時編成 JS 字串 PARSERS_JS，兩個 App 共用。
type ParserName = keyof typeof import("./parsers");
async function parseMany<T>(name: ParserName, htmls: string[]): Promise<T[]> {
  const body =
    `${PARSERS_JS}\nvar hs=${JSON.stringify(htmls)};` +
    `try{return JSON.stringify({ok:true,v:hs.map(function(x){return ${name}(new DOMParser().parseFromString(x,'text/html'));})});}` +
    `catch(e){return JSON.stringify({ok:false,e:String(e&&e.message||e)});}`;
  const r = JSON.parse(await platform().runInWebView(body));
  if (!r.ok) throw new Error(r.e);
  return r.v as T[];
}
const parse = async <T,>(name: ParserName, html: string) => (await parseMany<T>(name, [html]))[0];

// ───────────────────────── 資料來源 ─────────────────────────

export async function loadCinemas(): Promise<Cinema[]> {
  let list: TwCinema[] = [];
  try {
    list = await parse<TwCinema[]>("parseTwIndex", await getText(TW + "/cinemas/"));
    if (list.length) cacheSet("cinemas.json", JSON.stringify(list));
  } catch (e) {
    const c = cacheGet("cinemas.json");
    if (!c) throw e;
    list = JSON.parse(c);
  }
  const tw: Cinema[] = list.map((c) => ({ ...c, source: "tw" as Source, url: `${TW}/cinemas/${c.id}/` }));
  // 同一間戲院只留一筆：場次通後來才收的連鎖（百老匯）、有專屬解析的戲院，開眼那邊也有 → 拿掉開眼那一筆。
  // 以後場次通再收新的戲院，也會自動去重，不用等人發現
  const main = tw.concat(EXTRA);
  const alias: Record<string, string> = {};
  const others = (await loadAtTheaters()).filter((c) => {
    const twin = sameCinema(c, main);
    if (twin) alias[c.id] = twin.id;
    return !twin;
  });
  cinemaAlias = alias;
  cacheSet("cinema-alias.json", JSON.stringify(alias)); // 下次啟動時，收藏影城裡被併掉的那一筆會換成留下來的那一筆
  return main.concat(others);
}
/** 被併掉的戲院代碼 → 留下來的那一筆（收藏影城用） */
let cinemaAlias: Record<string, string> | null = null;
/** 戲院名稱比對用：去掉「影城、電影院、店」這些通稱和空白符號 */
const cinemaNameKey = (name: string) => String(name || "").replace(/臺/g, "台").replace(/影城|電影院|大戲院|戲院|影院|數位|[\s_（）()・·\-－—,，.]/g, "").replace(/[店館]$/, "").toLowerCase();
/** list 裡有沒有跟 c 同一間的戲院：名稱（去掉通稱後）完全一樣；或同一個縣市、名稱有七成五以上相同 */
function sameCinema(c: Cinema, list: Cinema[]): Cinema | null {
  const k = cinemaNameKey(c.name);
  if (!k) return null;
  const grams = (s: string) => { const g: Record<string, boolean> = {}; for (let i = 0; i < s.length - 1; i++) g[s.slice(i, i + 2)] = true; return g; };
  const a = grams(k), na = Object.keys(a).length;
  for (const x of list) {
    const xk = cinemaNameKey(x.name);
    if (xk === k) return x;
    if (x.city !== c.city || na < 3) continue;
    const b = grams(xk), nb = Object.keys(b).length;
    const both = Object.keys(a).filter((g) => b[g]).length;
    if (both / Math.max(1, na + nb - both) >= 0.75) return x;
  }
  return null;
}

// ───────── 開眼電影網：場次通沒收的戲院 ─────────
const AT = "https://www.atmovies.com.tw";

function splitAddress(addr: string, region: string): { city: string; district: string } {
  const a = addr.replace(/臺/g, "台");
  const m = a.match(/^(\S{2}[市縣])(\S{1,3}?[區鎮鄉市])/);
  return m ? { city: m[1], district: m[2] } : { city: AT_REGIONS[region] || "其他", district: "" };
}

function atCinema(id: string, region: string, name: string, address: string): Cinema {
  const { city, district } = splitAddress(address, region);
  return { id: "at-" + id, name, city, district, source: "at", url: `${AT}/showtime/${id}/${region}/`, address, aliases: "開眼" };
}

/** 內建清單＋每 7 天到開眼各地區頁掃一次，自動加入新出現的戲院 */
async function loadAtTheaters(): Promise<Cinema[]> {
  const builtin = AT_BUILTIN.map(([id, region, name, address]) => atCinema(id, region, name, address));
  const known = new Set<string>([...AT_COVERED, ...AT_SKIP, ...AT_BUILTIN.map((r) => r[0])]);
  let found: AtTheater[] = [];
  const cached = cacheGet("at-theaters.json");
  const parsed = cached ? (JSON.parse(cached) as { at: number; list: AtTheater[] }) : null;
  const served = (await loadAtData())?.theaters;
  if (served && served.length) {
    found = served; // 伺服器每小時掃一次，App 不用自己讀 18 個地區頁
  } else if (parsed && Date.now() - parsed.at < 7 * 864e5) {
    found = parsed.list;
  } else {
    try {
      const regions = Object.keys(AT_REGIONS);
      const pages = await Promise.all(regions.map((r) => getText(`${AT}/showtime/${r}/`).catch(() => "<html><body></body></html>")));
      const lists = await parseMany<AtTheater[]>("parseAtRegion", pages);
      found = ([] as AtTheater[]).concat(...lists.map((l, i) => l.filter((t) => t.region === regions[i])));
      if (found.length) cacheSet("at-theaters.json", JSON.stringify({ at: Date.now(), list: found }));
    } catch (_) {
      found = parsed ? parsed.list : [];
    }
  }
  const extra = found.filter((t) => !known.has(t.id)).map((t) => atCinema(t.id, t.region, t.name, ""));
  return builtin.concat(extra);
}

// ── 伺服器先抓好的開眼場次 ──
// 開眼每個網頁要 3 秒左右。GitHub Actions 每小時把「只有開眼有的戲院」和「要補頂級影廳的威秀」今明兩天的片單抓好，
// 存成一個檔（data 分支的 at.json）；App 先讀這個檔，沒有、超過 12 小時沒更新或讀不到，才自己去讀開眼。
export const AT_DATA_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/at.json";
export interface AtData {
  updated: number;
  theaters?: AtTheater[]; // 開眼各地區頁掃到的戲院（App 就不用自己掃 18 個地區頁）
  days: Record<string, Record<string, AtDay>>; // 開眼戲院代碼 → 日期 → 片單
}
let atDataMem: { at: number; job: Promise<AtData | null> } | null = null;
function loadAtData(): Promise<AtData | null> {
  if (!metaOn) return Promise.resolve(null);
  if (atDataMem && Date.now() - atDataMem.at < 20 * 60e3) return atDataMem.job;
  const fresh = (d: AtData | null) => (d && d.days && Date.now() - d.updated < 12 * 3600e3 ? d : null); // 排程常隔好幾小時才跑，抓寬一點
  const job = (async (): Promise<AtData | null> => {
    let disk: { at: number; data: AtData } | null = null;
    try {
      disk = JSON.parse(cacheGet("at-data.json") || "null");
    } catch (_) {}
    if (disk && Date.now() - disk.at < 30 * 60e3) return fresh(disk.data);
    const net = (async () => {
      const r = await platform().fetchText(AT_DATA_URL + "?t=" + Math.floor(Date.now() / (20 * 60e3)), { accept: "application/json" });
      if (r.status !== 200) return null;
      const data = JSON.parse(r.body) as AtData;
      if (!data || typeof data.days !== "object") return null;
      cacheSet("at-data.json", JSON.stringify({ at: Date.now(), data }));
      return data;
    })().catch(() => null);
    const got = await Promise.race([net, delay(4000).then(() => null)]);
    return fresh(got || (disk ? disk.data : null));
  })();
  atDataMem = { at: Date.now(), job };
  return job;
}

const atDayCache: Record<string, AtDay> = {};
/** 直接讀開眼的戲院頁（不經過伺服器資料；伺服器產生資料時也用這個） */
export async function atDayLive(url: string, date?: string): Promise<AtDay> {
  const full = date ? `${url}${date.replace(/-/g, "")}/` : url;
  if (!atDayCache[full]) atDayCache[full] = await parse<AtDay>("parseAtDay", await getText(full));
  return atDayCache[full];
}
async function atDay(c: Cinema, date?: string): Promise<AtDay> {
  // 先看伺服器抓好的：不帶日期 = 今天
  const data = await loadAtData();
  const hit = data?.days[c.id.replace(/^at-/, "")]?.[date || todayTPE()];
  if (hit && hit.date) return hit;
  return atDayLive(c.url, date);
}

// ── 伺服器先抓好的場次通場次 ──
// 「現在有什麼可以看」查一個縣市要讀幾十間影城、每間一兩頁，手機一頁一頁讀又要各自解析，是它慢的主因。
// GitHub Actions 每小時把場次通所有影城的片單抓好，分成兩個檔：近期（今天、明天）和遠期（後天起 5 天）。
// App 先讀這兩個檔（一兩個請求），沒有、太久沒更新或讀不到，才自己去讀場次通。
export const TW_NEAR_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/tw-near.json";
export const TW_FAR_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/tw-far.json";
interface TwServed { date: string; dates: string[]; address: string; booking: string; movies: Movie[] }
interface TwData { updated: number; days: Record<string, Record<string, TwServed>> } // 影城代碼 → 日期 → 片單
/** 官網來源的影城（誠品、光點、真善美）：伺服器抓好的整份時刻表。光點華山要一部片讀一頁，手機自己讀要幾十個請求 */
export const OFFICIAL_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/official.json";
export const SHOWTIMES_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/showtimes.json";
/** 伺服器認出官網來源的片是哪一部（tools/tw.mjs）：t = App 裡用的片名、rel = 上映日、id = IMDb 編號、n = 英文片名、y = 推出年份、p = TMDB 海報 */
interface OfficialIdent { t?: string; rel?: string; id?: string; n?: string; y?: number; p?: string; g?: number[]; o?: string; dr?: string; ca?: string; d?: string /* 片名後面的活動字樣：QA、大師講堂、搶先場… */ }
interface OfficialData { updated: number; cinemas: Record<string, MultiDay>; ident?: Record<string, OfficialIdent> }
// 官網來源的片、伺服器已經認出 IMDb 編號的：片名鍵 → 認定。這部片在上映中、歷年資料裡都查不到時（還沒上映、只有這間戲院在演），評分和海報照這個編號來，不用片名猜
const officialIdents: Record<string, OfficialIdent> = {};
// GitHub 的免費排程常常隔好幾個小時才跑一次（寫每小時也一樣），所以過期時間抓寬：
// 今明兩天與官網來源 12 小時、後天起 24 小時。場次公布後很少更動；超過這個時間就改由手機自己讀
const servedMem: Record<string, { at: number; job: Promise<any> }> = {};
function loadServed<T extends { updated: number }>(name: string, url: string, maxHours: number, ok: (d: T) => boolean): Promise<T | null> {
  if (!metaOn) return Promise.resolve(null);
  const hit = servedMem[name];
  if (hit && Date.now() - hit.at < 20 * 60e3) return hit.job;
  const fresh = (d: T | null) => (d && ok(d) && Date.now() - d.updated < maxHours * 3600e3 ? d : null);
  const job = (async (): Promise<T | null> => {
    let disk: { at: number; data: T } | null = null;
    try {
      disk = JSON.parse(cacheGet(name + ".json") || "null");
    } catch (_) {}
    if (disk && Date.now() - disk.at < 30 * 60e3) return fresh(disk.data);
    const net = (async () => {
      const r = await platform().fetchText(url + "?t=" + Math.floor(Date.now() / (20 * 60e3)), { accept: "application/json" });
      if (r.status !== 200) return null;
      const data = JSON.parse(r.body) as T;
      if (!data || !ok(data)) return null;
      cacheSet(name + ".json", JSON.stringify({ at: Date.now(), data }));
      return data;
    })().catch(() => null);
    const got = await Promise.race([net, delay(6000).then(() => null)]);
    return fresh(got || (disk ? disk.data : null));
  })();
  servedMem[name] = { at: Date.now(), job };
  return job;
}
/** 伺服器抓好的資料超過保鮮期時，手機上存的那一份還在。只拿來看「今天」的場次（當天的場次公布後很少更動）：
 *  清單上數今天幾間影城在演、電影頁補上只有開眼有的戲院。沒有這一步的話，資料一過期清單就少算、跟電影頁對不起來 */
function servedStale<T>(name: string): T | null {
  try { const d = JSON.parse(cacheGet(name + ".json") || "null"); return d && d.data ? (d.data as T) : null; } catch (_) { return null; }
}
/** 場次快照（伺服器每小時整點產生的那一份）是什麼時候更新的；這台還沒讀過就是 0 */
export function showtimesUpdated(): number {
  const d = servedStale<TwData>("tw-near");
  return d && typeof d.updated === "number" ? d.updated : 0;
}
/** 場次快照太久沒更新（超過 3 小時）時給清單上方的一行提醒；正常就是空字串 */
export function showtimesStaleNote(): string {
  const at = showtimesUpdated(), h = at ? Math.floor((Date.now() - at) / 3600e3) : 0;
  return h >= 3 ? `場次資料已經 ${h >= 48 ? Math.floor(h / 24) + " 天" : h + " 小時"}沒有更新，影城數和場次可能不是最新的。` : "";
}
const loadTwData = (far: boolean) =>
  loadServed<TwData>(far ? "tw-far" : "tw-near", far ? TW_FAR_URL : TW_NEAR_URL, far ? 24 : 12, (d) => typeof d.days === "object");

const twDayCache: Record<string, TwDay> = {};
/** 直接讀場次通的影城頁（不經過伺服器資料；伺服器產生資料時也用這個） */
export async function twDayLive(c: Cinema, date?: string): Promise<TwDay> {
  const key = c.id + "|" + (date || "");
  if (!twDayCache[key]) {
    const url = date ? `${TW}/cinemas/${c.id}/${date}/` : c.url;
    twDayCache[key] = await parse<TwDay>("parseTwDay", await getText(url));
  }
  return twDayCache[key];
}
async function twDay(c: Cinema, date?: string): Promise<TwDay> {
  const today = todayTPE();
  const day = date || today;
  const key = c.id + "|" + (date || "");
  if (twDayCache[key]) return twDayCache[key];
  // 先看伺服器抓好的：今天、明天在近期檔，後天起在遠期檔
  const off = Math.round((Date.parse(day + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400e3);
  if (off >= 0 && off <= 6) {
    const data = await loadTwData(off >= 2);
    const hit = data?.days[c.id]?.[day];
    if (hit && hit.date === day) return (twDayCache[key] = { cinema: c.name, ...hit });
  }
  return twDayLive(c, date);
}

/** 國賓影城也在同一個檔裡，但只有「場次通還沒列的預售日期」（6 小時整理一次）。
 *  秀泰影城：官網的完整場次（伺服器每小時整理一次）。場次通只列最近 6、7 天、有時漏掉特別場，
 *  官網那份有全部已經開賣的日期（含預售、特別場），拿來補場次通沒有的日期和場次。不是秀泰、或讀不到就是 null（照舊只用場次通） */
async function chainDays(c: Cinema): Promise<Record<string, Movie[]> | null> {
  if (!/^(showtimes|ambassador)-/.test(c.id)) return null;
  return (await chainAll())?.[c.id]?.schedules || null;
}
/** 只有秀泰官網有、場次通還沒有頁面的片（多半是預售中的大片、演唱會轉播）：片單裡給它一個自己的代號，場次全部來自官網 */
const CHAIN_SLUG = "st:";
export const isChainSlug = (slug: string): boolean => String(slug || "").indexOf(CHAIN_SLUG) === 0;
/** 官網那份裡，場次通電影清單沒有的片（known = 清單上每部片各種寫法的比對字） */
/** 片名只留文字和數字（全形半形統一、標點全部拿掉）：各來源的片名差在標點、破折號、亂碼問號時當成同一部 */
const plainTitle = (t: string) => baseTitle(String(t || "")).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** 不是電影的列（戲院在時刻表上寫的公告） */
const NOT_A_FILM = /^(休館|公休|暫停營業|停業|包場|場地租借|設備維修|維修中?)$/;
function chainOnlyMovies(chain: Record<string, MultiDay>, known: Record<string, boolean>, today: string): TwMovie[] {
  const found: Record<string, { m: Movie; first: string; cinemas: Record<string, boolean> }> = {};
  for (const id of Object.keys(chain)) {
    const sch = chain[id].schedules || {};
    for (const d of Object.keys(sch)) {
      if (d < today) continue;
      for (const m of sch[d]) {
        if (known[normTitle(m.title)] || known[looseTitle(m.title)] || known[plainTitle(m.title)] || NOT_A_FILM.test(m.title.trim())) continue;
        const k = plainTitle(m.title) || normTitle(m.title);
        const f = (found[k] ||= { m, first: d, cinemas: {} });
        if (d < f.first) f.first = d;
        f.cinemas[id] = true;
      }
    }
  }
  return Object.keys(found).map((k) => {
    const f = found[k];
    return { slug: CHAIN_SLUG + f.m.title, title: f.m.title, en: "", rating: f.m.rating || "", runtime: f.m.runtime || 0, cinemaCount: Object.keys(f.cinemas).length, comingSoon: f.first > today, onlyAt: Object.keys(f.cinemas), next: f.first, ...(f.m.release ? { release: f.m.release } : {}) };
  });
}
/** 全部秀泰影城的官網場次：影城代碼 → 日期 → 片單（電影頁要看「哪些影城有演」時用） */
async function chainAll(): Promise<Record<string, MultiDay> | null> {
  const [data, extra] = await Promise.all([
    loadServed<OfficialData>("showtimes", SHOWTIMES_URL, 12, (d) => typeof d.cinemas === "object").catch(() => null),
    extraSchedules().catch(() => ({} as Record<string, MultiDay>)),
  ]);
  if (!data?.cinemas) return Object.keys(extra).length ? extra : null;
  return { ...data.cinemas, ...extra };
}
/** 場次通沒有的戲院（官網來源的誠品、光點、樂聲、內惟，和只有開眼有的三十幾間）排了哪些片，整理成跟秀泰官網那份一樣的形狀，
 *  一起併進去：這樣只在這些戲院演的片也會出現在片單上（可以搜尋、有自己的電影頁），其他片的電影頁也列得到這幾間。
 *  全部用伺服器抓好的資料；片名用伺服器認定後的（誠品把英文片名、節目名稱接在中文後面）。不能呼叫 loadMovies（它會回頭叫這裡） */
let extraSchedMem: { at: number; job: Promise<Record<string, MultiDay>> } | null = null;
function extraSchedules(): Promise<Record<string, MultiDay>> {
  if (extraSchedMem && Date.now() - extraSchedMem.at < 20 * 60e3) return extraSchedMem.job;
  const job = (async () => {
    const out: Record<string, MultiDay> = {};
    const [off, at, cinemas] = await Promise.all([
      loadServed<OfficialData>("official", OFFICIAL_URL, 12, (d) => typeof d.cinemas === "object").catch(() => null),
      loadAtData().catch(() => null),
      loadCinemas().catch(() => [] as Cinema[]),
    ]);
    if (off) {
      for (const rec of Object.values(off.ident || {})) if (rec && rec.t && (rec.id || rec.p || rec.g || rec.o)) officialIdents[communityKey(rec.t)] = rec;
      for (const id of Object.keys(off.cinemas)) {
        const schedules: Record<string, Movie[]> = {};
        for (const d of Object.keys(off.cinemas[id].schedules || {})) {
          const list: Movie[] = [];
          for (const m of off.cinemas[id].schedules[d]) {
            const rec = off.ident && off.ident[`${m.title}|${m.runtime || 0}`];
            const title = rec && rec.t ? rec.t : m.title;
            const versions = m.versions.map((v) => ({ ...v, label: rec && rec.d ? `${rec.d}・${v.label}` : v.label, times: v.times.slice() }));
            const same = list.find((x) => normTitle(x.title) === normTitle(title));
            if (same) for (const v of versions) addVersion(same.versions, v);
            else list.push({ ...m, title, ...(rec && rec.rel ? { release: rec.rel } : {}), versions });
          }
          schedules[d] = list;
        }
        out[id] = { schedules, notice: off.cinemas[id].notice || "" };
      }
    }
    if (at && at.days) {
      const atOnly: Record<string, 1> = {};
      for (const c of cinemas) if (c.source === "at") atOnly[c.id] = 1;
      for (const id of Object.keys(at.days)) {
        if (!atOnly["at-" + id]) continue; // 開眼那一份裡幫威秀補頂級影廳、給樂聲備用的不算
        const schedules: Record<string, Movie[]> = {};
        // 開眼有些片名裡的全形破折號變成問號（Last Man ?全盲搜查官? 劇場版）：前後接著空白的問號還原成破折號
        const fix = (t: string) => t.replace(/(^|\s)\?(?=[\u3400-\u9fff])/g, "$1－").replace(/(?<=[\u3400-\u9fff])\?(?=\s\S)/g, "－");
        for (const d of Object.keys(at.days[id])) if (at.days[id][d] && at.days[id][d].movies) schedules[d] = at.days[id][d].movies.map((m) => (m.title.indexOf("?") >= 0 ? { ...m, title: fix(m.title) } : m));
        if (Object.keys(schedules).length) out["at-" + id] = { schedules, notice: "" };
      }
    }
    return out;
  })();
  extraSchedMem = { at: Date.now(), job };
  return job;
}
/** 把官網有、場次通沒有的場次補進片單（同一部片、同一種版本的時間合在一起；不改到快取裡的片單） */
/** 兩個來源的版本是不是同一種：場次通寫「6廳 數位·西班牙語版」、國賓／秀泰官網寫「數位‧西班牙語版」，
 *  只差前面的影廳和中間那個點的寫法。比的時候拿掉影廳、各種間隔點和空白；不拿掉的話同一場會被列成兩個版本 */
const HALL_RE = /^(第 ?\d+ ?廳|[A-Za-z0-9]+ ?(?:巨幕廳|大廳|廳)|[^\s‧·・•｜|]{1,6}廳(?=[\s｜|]))/; // 最後一種是有名字的廳（「鉅院廳 數位‧中文版」）；用點接著版本的（「金鑽貴賓廳‧數位」）是另一種票，不算
export function versionKey(label: string): string {
  return String(label || "").normalize("NFKC").replace(HALL_RE, "").replace(/^[｜|\s]+/, "").replace(/[·‧・•．.\s｜|]/g, "").toLowerCase();
}
/** 把另一個來源的版本併進來：同一種版本的場次合在一起（標籤留有寫影廳的那個），不同的才加一種 */
function addVersion(list: Version[], v: Version): void {
  const exact = list.find((x) => x.label === v.label);
  if (exact) { exact.times = Array.from(new Set([...exact.times, ...v.times])).sort(); return; }
  // 同一種版本、而且至少一邊沒寫影廳（兩邊都寫了、影廳不同的是兩個廳，不能併）
  const k = versionKey(v.label), hv = hallOf(v.label);
  const cands = list.filter((x) => versionKey(x.label) === k && (!hv || !hallOf(x.label)));
  if (!cands.length) { list.push({ ...v, times: v.times.slice() }); return; }
  // 已經在某個廳出現過的時間不重複加；沒出現過的加到有共同時間的那一個（沒有就第一個）
  const known = new Set(cands.flatMap((x) => x.times));
  const fresh = v.times.filter((t) => !known.has(t));
  const into = cands.find((x) => x.times.some((t) => v.times.indexOf(t) >= 0)) || cands[0];
  if (!hallOf(into.label) && hv) into.label = v.label;
  if (fresh.length) into.times = Array.from(new Set([...into.times, ...fresh])).sort();
}
/** 影城官網自己把同一場列兩次：特別場（「湯婆婆契約場 數位 日語」）同時也列在一般的「數位 日語」裡。留特別場那一筆 */
export function dropEventDup(versions: Version[]): Version[] {
  const out = versions.map((v) => ({ ...v, times: v.times.slice() }));
  for (const b of out) for (const a of out) {
    if (a === b || a.label === b.label || b.label.length <= a.label.length || !b.label.endsWith(a.label)) continue;
    a.times = a.times.filter((t) => b.times.indexOf(t) < 0);
  }
  return out.filter((v) => v.times.length);
}
/** 場次通和影城官網併在一起，以官網為準。
 *  場次通常把一部片整天的場次塞在同一個版本、同一個廳底下（中文版、英文版混在一起；貴賓廳的場也算進「5廳」），
 *  官網分得比較細。所以官網已經有的時間不管場次通把它歸在哪個版本都不再列一次，場次通只補官網沒有的時間 */
export function mergeOfficial(tw: Version[], off: Version[]): Version[] {
  const out = dropEventDup(off);
  if (!out.length) return tw.map((v) => ({ ...v, times: v.times.slice() }));
  const known = new Set(out.flatMap((x) => x.times));
  for (const v of tw) {
    const k = versionKey(v.label);
    const same = out.filter((x) => versionKey(x.label) === k);
    const fresh = v.times.filter((t) => !known.has(t));
    const into = same.find((x) => x.times.some((t) => v.times.indexOf(t) >= 0)) || same[0];
    if (into) {
      // 影廳只有場次通有寫：這個版本的時間全部對得上（沒有混到別的版本）才把影廳標上去
      if (hallOf(v.label) && !hallOf(into.label) && same.length === 1 && v.times.every((t) => into.times.indexOf(t) >= 0 || !known.has(t))) into.label = v.label;
      if (fresh.length) into.times = Array.from(new Set([...into.times, ...fresh])).sort();
    } else if (fresh.length) out.push({ ...v, times: fresh });
    for (const t of fresh) known.add(t);
  }
  return out;
}
function mergeChain(movies: Movie[], extra: Movie[]): Movie[] {
  const out = movies.map((m) => ({ ...m, versions: m.versions.map((v) => ({ ...v, times: v.times.slice() })) }));
  for (const em of extra) {
    let m = out.find((x) => normTitle(x.title) === normTitle(em.title));
    if (!m) { out.push({ ...em, versions: dropEventDup(em.versions) }); continue; }
    if (!m.runtime && em.runtime) m.runtime = em.runtime;
    if (!m.rating && em.rating) m.rating = em.rating;
    m.versions = mergeOfficial(m.versions, em.versions);
  }
  return out;
}

const multiCache: Record<string, MultiDay> = {};
/** 直接讀影城官網（不經過伺服器資料；伺服器產生資料時也用這個） */
export async function multiDayLive(c: Cinema): Promise<MultiDay> {
  if (c.source === "eslite") return parse<MultiDay>("parseEslite", await getText(c.url));
  if (c.source === "spot-hs") return parse<MultiDay>("parseSpotHs", await getText(c.url));
  if (c.source === "lux") return luxCinema().catch(() => luxFromAt()); // 官網只接受台灣的連線（伺服器在國外、讀不到）：改用開眼電影網上樂聲的場次
  if (c.source === "nwac") return nwacCinema();
  return spotTaipei();
}
async function multiDay(c: Cinema): Promise<MultiDay> {
  if (multiCache[c.id]) return multiCache[c.id];
  // 先看伺服器抓好的：裡面要還有今天以後的場次才算數
  const data = await loadServed<OfficialData>("official", OFFICIAL_URL, 12, (d) => typeof d.cinemas === "object");
  const hit = data?.cinemas[c.id];
  const today = todayTPE();
  const has = (h?: MultiDay | null) => !!(h && h.schedules && Object.keys(h.schedules).some((d) => d >= today));
  // 伺服器那一份過了保鮮期：手機自己讀官網；讀不到或太慢（3.5 秒）就用手機上存的那一份（裡面還有今天以後的場次才用），
  // 不然電影頁會少掉這幾間、跟清單上數的間數對不起來
  const old = has(hit) ? null : servedStale<OfficialData>("official");
  const oldHit = old && has(old.cinemas[c.id]) ? old.cinemas[c.id] : null;
  const live = has(hit) ? null : oldHit ? await Promise.race([multiDayLive(c).catch(() => null), delay(2500).then(() => null)]) : await multiDayLive(c);
  const raw = has(hit) ? hit! : oldHit && !has(live) ? oldHit : live!; // 官網讀不到、太慢、或讀到的沒有今天以後的場次：用存的那一份
  const r = await officialTitles(raw, data?.ident || (old ? old.ident : undefined)).catch(() => raw); // 片名換成電影清單上那一部的（誠品把英文片名接在中文後面）
  multiCache[c.id] = r;
  return r;
}

// 內惟藝術中心的內惟戲院（高雄）：官網「場次」頁一次列出前後幾個月的場次；片長、分級在每部片的介紹頁（只讀還沒演完的片）
async function nwacCinema(): Promise<MultiDay> {
  const base = "https://www.nwac.org.tw/tw/";
  const today = todayTPE();
  const events = (await parse<NwacEvent[]>("parseNwac", await getText(base + "movie-showings"))).filter((e) => e.date >= today);
  const ids = Array.from(new Set(events.map((e) => e.id).filter(Boolean))).slice(0, 60);
  const details = await parseMany<{ runtime: number; rating: string }>("parseNwacFilm",
    await Promise.all(ids.map((id) => getText(`${base}movies-content/${id}`).catch(() => "<html><body></body></html>")))
  );
  const schedules: Record<string, Movie[]> = {};
  for (const e of events) {
    const d = details[ids.indexOf(e.id)] || { runtime: 0, rating: "" };
    const list = schedules[e.date] || (schedules[e.date] = []);
    let m = list.find((x) => x.title === e.title);
    if (!m) list.push((m = { title: e.title, runtime: d.runtime, rating: d.rating, versions: [] }));
    const label = e.hall || "一般場";
    let v = m.versions.find((x) => x.label === label);
    if (!v) m.versions.push((v = { label, times: [] }));
    if (v.times.indexOf(e.time) < 0) v.times.push(e.time);
  }
  for (const list of Object.values(schedules)) for (const m of list) for (const v of m.versions) v.times.sort();
  return { schedules, notice: "週一休館。影展、特別放映的售票方式請看官網。" };
}

// 光點台北：首頁時刻表是圖片，改讀最近幾個月每部片的介紹頁（網址有規則，不用手動更新）
// 樂聲影城：場次頁列出多天場次（只有月/日），片長與分級要另外讀每部片的介紹頁
// 官網限台灣 IP 連線，海外或開 VPN 會讀不到。
const LUX_HALL: Record<string, string> = { XL: "XL 巨幕廳（800 席）", L: "L 大廳（218 席）" };
/** 樂聲影城在開眼電影網的代號（官網擋海外連線時的備用來源；伺服器也用它） */
export const LUX_AT: [string, string] = ["t02b03", "a02"];
/** 樂聲的場次改從開眼讀：今天起三天（開眼每天一頁）。廳別沒有官網細，但片名、時間是一樣的 */
async function luxFromAt(): Promise<MultiDay> {
  const c = atCinema(LUX_AT[0], LUX_AT[1], "樂聲影城", "");
  const today = todayTPE();
  const schedules: Record<string, Movie[]> = {};
  const days = await Promise.all([undefined, addDays(today, 1), addDays(today, 2)].map((d) => atDay(c, d).catch(() => null)));
  for (const d of days) if (d && d.date && d.date >= today && d.movies.length) schedules[d.date] = d.movies;
  if (!Object.keys(schedules).length) throw new Error("樂聲的場次暫時讀不到（官網只接受台灣的連線，開眼也沒有資料）");
  return { schedules, notice: "場次來自開眼電影網（樂聲官網只接受台灣的連線）" };
}
async function luxCinema(): Promise<MultiDay> {
  const base = "https://www.luxcinema.com.tw/web/";
  const page = await getText(base + "2020.php?type=ShowTimes");
  if (/僅限台灣地區/.test(page)) throw new Error("樂聲官網只接受台灣的連線，請關閉 VPN 後再試");
  const films = await parse<LuxFilm[]>("parseLux", page);
  const details = await parseMany<{ runtime: number; rating: string }>("parseLuxFilm",
    await Promise.all(films.map((f) => getText(`${base}2020-movie_item.php?film_id=${f.id}`).catch(() => "<html><body></body></html>")))
  );
  const today = todayTPE();
  const y0 = Number(today.slice(0, 4));
  const schedules: Record<string, Movie[]> = {};
  films.forEach((f, idx) => {
    for (const e of f.entries) {
      const mmdd = `${String(e.month).padStart(2, "0")}-${String(e.day).padStart(2, "0")}`;
      const day = [y0 - 1, y0, y0 + 1]
        .map((y) => `${y}-${mmdd}`)
        .sort((a, b) => Math.abs(Date.parse(a) - Date.parse(today)) - Math.abs(Date.parse(b) - Date.parse(today)))[0];
      const list = schedules[day] || (schedules[day] = []);
      let m = list.find((x) => x.title === f.title);
      if (!m) list.push((m = { title: f.title, runtime: details[idx]?.runtime || 0, rating: details[idx]?.rating || "", versions: [] }));
      for (const t of e.times) {
        const label = LUX_HALL[t.hall] || (t.hall ? `${t.hall} 廳` : "其他影廳");
        let v = m.versions.find((x) => x.label === label);
        if (!v) m.versions.push((v = { label, times: [] }));
        if (v.times.indexOf(t.t) < 0) v.times.push(t.t);
      }
    }
  });
  for (const list of Object.values(schedules))
    for (const m of list) {
      for (const v of m.versions) v.times.sort(byShowtime);
      const rank = (l: string) => (Object.values(LUX_HALL).indexOf(l) + 1 || 99); // 巨幕廳、大廳在前，其他影廳最後
      m.versions.sort((a, b) => rank(a.label) - rank(b.label));
    }
  return { schedules, notice: "樂聲官網沒有標影廳的場次會列在「其他影廳」。" };
}

/** 從版本名稱取出影廳（光點華山「第 2 廳｜字幕…」、樂聲「XL 巨幕廳（800 席）」），沒有就回傳空字串 */
export function hallOf(label: string): string {
  const m = String(label || "").match(HALL_RE);
  return m ? m[1] : "";
}

/** 場次排序：凌晨場（00:00–04:59）排在當天最後 */
export const byShowtime = (a: string, b: string) => ((isLate(a) ? "2" : "1") + a).localeCompare((isLate(b) ? "2" : "1") + b);

async function spotTaipei(): Promise<MultiDay> {
  const today = todayTPE();
  const urls: string[] = [];
  for (let k = -3; k <= 1; k++) {
    const d = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + k, 1));
    const ym = d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, "0");
    for (let m = 1; m <= 15; m++) urls.push(`https://www.spot.org.tw/movies/${ym}/m${m}/movies${ym}_m${m}.html`);
  }
  const pages = await Promise.all(urls.map((u) => get(u).catch(() => ({ ok: false, body: "" }))));
  const htmls = pages.filter((p) => p.ok && /movie_title/.test(p.body)).map((p) => p.body);
  const films = (await parseMany<SpotMovie | null>("parseSpotMovie", htmls)).filter(Boolean) as SpotMovie[];
  const schedules: Record<string, Movie[]> = {};
  const y0 = Number(today.slice(0, 4));
  for (const f of films) {
    for (const e of f.entries) {
      const mmdd = `${String(e.month).padStart(2, "0")}-${String(e.day).padStart(2, "0")}`;
      // 官網沒寫年份：取最接近今天的年份
      const day = [y0 - 1, y0, y0 + 1]
        .map((y) => `${y}-${mmdd}`)
        .sort((a, b) => Math.abs(Date.parse(a) - Date.parse(today)) - Math.abs(Date.parse(b) - Date.parse(today)))[0];
      const list = schedules[day] || (schedules[day] = []);
      let m = list.find((x) => x.title === f.title);
      if (!m) list.push((m = { title: f.title, runtime: f.runtime, versions: [{ label: "官方場次", times: [] }] }));
      for (const t of e.times) if (m.versions[0].times.indexOf(t) < 0) m.versions[0].times.push(t);
      m.versions[0].times.sort();
    }
  }
  return { schedules, notice: "" };
}

export async function datesOf(c: Cinema): Promise<{ dates: string[]; address: string; notice: string; site?: string }> {
  const today = todayTPE();
  if (c.source === "at") {
    // 開眼通常只有今天的場次，晚一點才會有明天；兩天都試
    const days = await Promise.all([atDay(c), atDay(c, addDays(today, 1)).catch(() => null)]);
    const dates = days.filter((d): d is AtDay => !!d && !!d.date && d.movies.length > 0 && d.date >= today).map((d) => d.date);
    const addr = days[0]?.address || c.address || "";
    return {
      dates: Array.from(new Set(dates)).sort(),
      address: addr,
      site: days[0]?.site || "",
      notice: "這間的場次來自開眼電影網，通常只公布今天（晚上才會有明天）。其他日期請點下方「影城官網」查詢。",
    };
  }
  if (c.source === "tw") {
    const sup = AT_SUPPLEMENT.find((x) => x[0].test(c.name));
    if (sup) atDay(atCinema(sup[1], sup[2], c.name, "")).catch(() => null); // 先在背景讀開眼（補頂級影廳用）
    const [d, chain] = await Promise.all([twDay(c), chainDays(c)]);
    const future = d.dates.filter((x) => x >= today);
    // 秀泰：官網已經開賣、場次通還沒列出的日期（預售、特別場）也放進來
    const more = Object.keys(chain || {}).filter((x) => x >= today && future.indexOf(x) < 0);
    return { dates: future.length || more.length ? future.concat(more).sort() : d.dates, address: d.address, notice: "", site: d.booking || "" };
  }
  const m = await multiDay(c);
  const dates = Object.keys(m.schedules).filter((x) => x >= today).sort();
  return { dates, address: c.address || "", notice: m.notice, site: c.url };
}

// 場次通沒有收錄部分威秀的頂級影廳（Gold Class、MUCROWN、TITAN），開眼有：這幾間額外讀開眼，把缺的廳別補進來。
// 2026-11 比對全台 66 間場次通影城與開眼後整理；[影城名稱, 開眼戲院代碼, 開眼地區代碼]
export const AT_SUPPLEMENT: [RegExp, string, string][] = [
  [/MUVIE CINEMAS\s*台北松仁/, "t02a11", "a02"],
  [/新竹大遠百威秀/, "t03505", "a35"],
  [/MUVIE CINEMAS\s*台中TIGER CITY/i, "t04402", "a04"],
  [/台南南紡威秀/, "t06610", "a06"],
  [/高雄大遠百威秀/, "t07703", "a07"],
];
const SPECIAL_HALL = /gold\s*class|mucrown|titan/i;
const hallKey = (label: string) => ((label.match(SPECIAL_HALL) || [""])[0] || "").toLowerCase().replace(/\s/g, "");
/** 把開眼有、場次通沒有的頂級影廳場次補進片單（最多等 3 秒；只補白天到午夜的場次，凌晨場兩個來源放的日期不同） */
async function supplementHalls(c: Cinema, date: string, movies: Movie[]): Promise<Movie[]> {
  const s = AT_SUPPLEMENT.find((x) => x[0].test(c.name));
  if (!s) return movies;
  let d: AtDay | null = null;
  try {
    // 開眼回應約要 3 秒，最多等 8 秒（讀過會記住，同一次使用不用再等）。
    // 跟讀開眼戲院一樣：先讀不帶日期的頁（今天），日期不對再讀帶日期的頁。今天的場次只有不帶日期的頁才完整
    const at = atCinema(s[1], s[2], c.name, "");
    d = await Promise.race([
      (async () => {
        let x = await atDay(at);
        if (x.date !== date) x = await atDay(at, date);
        return x;
      })(),
      delay(8000).then(() => null),
    ]);
  } catch (_) {
    return movies;
  }
  if (!d || d.date !== date) return movies;
  const tkey = (t: string) => normTitle(baseTitle(t));
  const out = movies.map((m) => ({ ...m, versions: m.versions.slice() })); // 不改到快取裡的片單
  for (const am of d.movies)
    for (const v of am.versions) {
      const hall = hallKey(v.label);
      const times = v.times.filter((t) => !isLate(t));
      if (!hall || !times.length) continue;
      const target = out.find((m) => tkey(m.title) === tkey(am.title));
      if (target && target.versions.some((x) => hallKey(x.label) === hall)) continue; // 場次通已經有這個廳
      const ver: Version = { label: `${v.label}（取自開眼）`, times };
      if (target) target.versions.push(ver);
      else out.push({ title: am.title, runtime: am.runtime, rating: am.rating, versions: [ver] });
    }
  return out;
}

export async function moviesOf(c: Cinema, date: string): Promise<{ movies: Movie[]; booking: string; sourceUrl: string; address: string }> {
  if (c.source === "at") {
    let d = await atDay(c);
    if (d.date !== date) d = await atDay(c, date);
    return { movies: await fillRuntimes(d.movies), booking: d.site, sourceUrl: `${c.url}${date.replace(/-/g, "")}/`, address: d.address || c.address || "" };
  }
  if (c.source === "tw") {
    let d = await twDay(c);
    const extra = ((await chainDays(c)) || {})[date];
    // 秀泰官網有、場次通還沒列出的日期：整天用官網的
    if (extra && d.date !== date && d.dates.indexOf(date) < 0) return { movies: await fillRuntimes(extra.map((m) => ({ ...m, versions: dropEventDup(m.versions) }))), booking: d.booking, sourceUrl: d.booking || c.url, address: d.address };
    if (d.date !== date) d = await twDay(c, date);
    if (d.date && d.date !== date) throw new Error("網站回傳的日期和選擇的不同，請稍後再試");
    const movies = extra ? mergeChain(d.movies, extra) : d.movies;
    return { movies: await fillRuntimes(await supplementHalls(c, date, movies)), booking: d.booking, sourceUrl: `${TW}/cinemas/${c.id}/${date}/`, address: d.address };
  }
  const m = await multiDay(c);
  return { movies: await fillRuntimes(m.schedules[date] || []), booking: c.url, sourceUrl: c.url, address: c.address || "" };
}

// ───────────────────────── 補片長（TMDB） ─────────────────────────
// 場次通的重映、修復版、演唱會等有時沒有片長：用 TMDB（themoviedb.org）查片名補上。
// 需要使用者自己的 API Read Access Token（設定裡填），沒填就不補。

// 異體字：兩個來源同一部片用字不同（神祕／神秘、臺／台）
const VARIANTS: Record<string, string> = { 祕: "秘", 臺: "台", 裏: "裡", 艶: "艷", 羣: "群", 峯: "峰", 砲: "炮" };
export const normTitle = (t: string) =>
  String(t || "")
    .toLowerCase()
    .replace(/[\s:：·・\-–—_＿!！?？,，.。'"’‘“”「」『』《》〈〉＜＞<>()（）\[\]【】／/]/g, "")
    .replace(/[祕臺裏艶羣峯砲]/g, (c) => VARIANTS[c] || c);
/** 更寬鬆的比對用：再去掉開頭的「劇場版」「電影版」（場次通寫「劇場版《XXX》」、開眼只寫「XXX」） */
export const looseTitle = (t: string) => normTitle(baseTitle(t)).replace(/^(?:劇場版|電影版|動畫電影)/, "") || normTitle(t);
/** 拿片名去別的網站搜尋時要試的幾種寫法（最像原樣的排前面）。票房排行和戲院常把片名寫得很長：
 *  「劇場版『鏈鋸人 蕾潔篇』」帶引號、「A＋B」是兩部連映、「XX劇場版 [新篇] YY＋五分鐘開頭影像」加了附帶內容——照原樣搜尋會什麼都找不到。
 *  做法：連映、附帶內容只留「＋」前面那一部；引號括號換成空白（裡面的字留著）；再試一次拿掉「劇場版」的 */
export function searchTitles(title: string): string[] {
  const out: string[] = [];
  const add = (x: string) => { const t = x.replace(/\s+/g, " ").trim(); if (t && out.indexOf(t) < 0) out.push(t); };
  const plain = (x: string) => x.replace(/[『』「」〈〉《》【】\[\]（）()＜＞<>]/g, " ");
  add(baseTitle(title));
  const first = baseTitle(String(title || "").split(/\s*[+＋]\s*/)[0]);
  add(plain(first));
  add(plain(first).replace(/劇場版/g, " "));
  return out;
}
/** 兩個片名是不是「幾乎確定是同一部片」（寬鬆比對，給伺服器找 TMDB 用；呼叫的地方還要另外確認上映年差一年以內）。
 *  官方票房的片名和 TMDB 的片名常常只差一點：全形／半形（犯罪都市4／犯罪都市４）、破折號和標點（角頭-大橋頭／角頭－大橋頭）、
 *  TMDB 多加了集數（雷神索爾：愛與雷霆／雷神索爾4：愛與雷霆）、字序不同（馗降：粽邪2／粽邪2：馗降）、前面多了英文原名（TENET天能／天能）。
 *  回傳 0～1 的把握程度；0 = 不算同一部。規則：
 *  1) 統一全形半形、拿掉所有標點空白後一樣 → 1
 *  2) 兩邊的數字、「第 N 章／話／集／部」不能互相矛盾（續集不能配到前一集）
 *  3) 拿掉英文字母後一樣（至少 2 個字）→ 0.95
 *  4) 用的字幾乎一樣（字序可以不同）：兩邊都有 85% 以上的字對得到，而且至少 4 個字 → 那個比例。
 *     多出一段新的副標（蜘蛛人：新宇宙／蜘蛛人：穿越新宇宙）不算 */
export function looseSameFilm(a: string, b: string): number {
  const norm = (t: string) => baseTitle(String(t || "")).normalize("NFKC").toLowerCase().replace(/臺/g, "台").replace(/[祕]/g, "秘").replace(/(?<![a-z])(iii|ii|iv)(?![a-z])/g, (m) => String({ ii: 2, iii: 3, iv: 4 }[m as "ii"])).replace(/[^\p{L}\p{N}]/gu, "");
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const digits = (t: string) => (t.match(/\d+/g) || []).join(",");
  const dx = digits(x), dy = digits(y);
  if (dx && dy && dx !== dy) return 0; // 兩邊都有數字但不一樣：不同集
  if (!dx !== !dy) {
    // 只有一邊有數字：只接受「TMDB 在中間多標了集數」（雷神索爾：愛與雷霆／雷神索爾4：愛與雷霆），拿掉數字要完全一樣，而且片名夠長；
    // 「冰雪奇緣／冰雪奇緣2」這種短片名加數字是續集，不算
    const nd = (t: string) => t.replace(/\d+/g, "");
    return nd(x) === nd(y) && Array.from(nd(x)).length >= 6 ? 0.9 : 0;
  }
  const part = (t: string) => (t.match(/第[一二三四五六七八九十\d]+[章話集部季篇]/g) || []).join(",");
  if (part(x) !== part(y) && part(x) && part(y)) return 0;
  const half = (t: string) => (t.match(/[前後上下]篇|[前後上下]集|完結篇|最終章/g) || []).join(",");
  if (half(x) !== half(y)) return 0; // 前篇／後篇、上集／下集要一樣
  // 兩邊都只有英數字（演唱會電影常見）：字母打散來比太鬆，改比「單字」——拿掉 in cinemas、the movie 這類字之後，單字要完全一樣（順序可以不同）
  if (/^[a-z0-9]+$/.test(x) && /^[a-z0-9]+$/.test(y)) {
    const skip = /^(in|at|the|a|of|cinemas?|movie|film|live|viewing|\d{4})$/;
    const words = (t: string) => baseTitle(String(t || "")).normalize("NFKC").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !skip.test(w)).sort().join(" ");
    const wx = words(a), wy = words(b);
    return wx && wx === wy ? 0.9 : 0;
  }
  const noLatin = (t: string) => t.replace(/[a-z]/g, "");
  const cx = noLatin(x), cy = noLatin(y);
  // 多出來的英文如果是 FINAL、PART、EPISODE 這類字，多半是續集或另一個版本（輝夜姬想讓人告白／…FINAL），不算
  const extra = [...(x.match(/[a-z]+/g) || []), ...(y.match(/[a-z]+/g) || [])].join(" ");
  const sequelWord = /final|part|chapter|episode|season|vol|next|return|side|after|another/.test(extra) && x.replace(/[^a-z]/g, "") !== y.replace(/[^a-z]/g, "");
  if (cx.length >= 2 && cx === cy) return sequelWord ? 0 : 0.95;
  const bag: Record<string, number> = {};
  for (const ch of Array.from(x)) bag[ch] = (bag[ch] || 0) + 1;
  let hit = 0;
  for (const ch of Array.from(y)) if (bag[ch] > 0) { bag[ch]--; hit++; }
  const lx = Array.from(x).length, ly = Array.from(y).length;
  const short = hit / Math.min(lx, ly), long = hit / Math.max(lx, ly);
  return Math.min(lx, ly) >= 5 && short >= 0.85 && long >= 0.85 ? Math.min(0.9, long) : 0; // 太短的片名字序一換很容易撞到別部片（我是黑人／黑人是我）
}
/** 去掉「4K重映」「全新4K修復版」「(4K修復)」「加碼重映」等字，查原片 */
const REISSUE_WORDS = "全新|加碼|數位|[248]K|修復|重映|重製|再映|經典|紀念|[\\d一二三四五六七八九十百]*週年";
/** 片名是重映、修復版（查原片時用；比對年份時不能拿重映日來比） */
export const isReissue = (t: string) => new RegExp(REISSUE_WORDS, "i").test(String(t || ""));
// 片名前後的裝飾字：(全台聯合首映)哥吉拉-0.0、驀然回首 (真人版)、高年級實習生(2026)、A-Stray Kids…、法文版-XXX、XXX-海報特別場
const DECOR_LEAD = /^\s*(?:[（(\[【][^）)\]】]{1,12}[）)\]】]|[A-Z]\d?-|(?:法文|中文|英文|日文|韓文|台語|國語|粵語)版[-－:：]?)\s*/;
const DECOR_TAIL = /\s*(?:[（(\[【]\s*(?:真人版|\d{4}|[^）)\]】]{0,8}版)\s*[）)\]】]|[-－:：]?\s*(?:海報)?特別場|[-－:：]?\s*(?:粉絲)?特典場|[-－:：]?\s*LIVE VIEWING|應援場|現場直播|安可重播|黑白版|特別版|口白場|中文配音版?|(?:日|英|韓|法|國|台)語版)\s*$/;
export function baseTitle(t: string): string {
  let s = String(t || "").replace(/[《》]/g, "").trim();
  for (let i = 0; i < 4; i++) {
    const before = s;
    s = s.replace(DECOR_LEAD, "").replace(DECOR_TAIL, "");
    // 結尾括號裡是重映字樣：讓子彈飛(4K修復)、XXX【數位修復版】
    s = s.replace(new RegExp(`\\s*[（(\\[【][^）)\\]】]*(?:${REISSUE_WORDS})[^）)\\]】]*[）)\\]】]\\s*$`, "i"), "");
    // 結尾直接接重映字樣：讓子彈飛 全新4K修復版、進擊的鼓手 4K重映
    s = s.replace(new RegExp(`[\\s:：\\-–—_＿]*(?:${REISSUE_WORDS})+(?:版本?)?\\s*$`, "i"), "");
    if (s === before) break;
  }
  return s.trim() || String(t || "").trim();
}

const TMDB = "https://api.themoviedb.org/3";
// TMDB 有兩種金鑰都可以用：API Key（32 碼英數）或 API Read Access Token（很長、eyJ 開頭）
const isV3Key = (t: string) => /^[0-9a-f]{32}$/i.test(t);
export const TMDB_LINKS = {
  signup: "https://www.themoviedb.org/signup",
  login: "https://www.themoviedb.org/login",
  api: "https://www.themoviedb.org/settings/api",
  request: "https://www.themoviedb.org/settings/api/request",
};
/** 從剪貼簿或輸入的文字裡找出 TMDB 金鑰（貼上整段也沒關係） */
export function extractTmdbKey(text: string): string {
  const s = String(text || "");
  return (s.match(/eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+/) || s.match(/\b[0-9a-f]{32}\b/i) || [""])[0] || s.trim();
}

async function tmdb(path: string, token: string): Promise<any> {
  const url = TMDB + path + (isV3Key(token) ? (path.includes("?") ? "&" : "?") + "api_key=" + token : "");
  const headers: Record<string, string> = { accept: "application/json" };
  if (!isV3Key(token)) headers.Authorization = "Bearer " + token;
  const r = await platform().fetchText(url, headers);
  if (r.status === 401) throw new Error("TMDB 金鑰無效，請到設定重新貼上");
  if (r.status < 200 || r.status >= 300) throw new Error("TMDB 暫時讀不到");
  return JSON.parse(r.body);
}

interface TmdbHit { id: number; r: number; p: string; at: number }
/** 用 TMDB 依片名找電影（id、片長、海報）。結果記在快取：找到的 30 天、找不到的 1 天 */
async function tmdbFind(title: string, token: string): Promise<TmdbHit | null> {
  const q = baseTitle(title);
  const key = normTitle(q);
  if (!key || !token) return null;
  const read = (): Record<string, TmdbHit> => {
    try {
      return JSON.parse(cacheGet("runtimes.json") || "{}") || {};
    } catch (_) {
      return {};
    }
  };
  const hit = read()[key];
  if (hit && "id" in hit && Date.now() - hit.at < (hit.id ? 30 : 1) * 86400e3) return hit.id ? hit : null;
  const found = await tmdb(`/search/movie?language=zh-TW&query=${encodeURIComponent(q)}`, token);
  const results: any[] = found?.results || [];
  const pick = results.find((x) => normTitle(x.title) === key || normTitle(x.original_title) === key) || results[0];
  const v: TmdbHit = { id: 0, r: 0, p: "", at: Date.now() };
  if (pick?.id) {
    const d = await tmdb(`/movie/${pick.id}?language=zh-TW`, token);
    v.id = pick.id;
    v.r = Number(d?.runtime) || 0;
    v.p = d?.poster_path || pick.poster_path || "";
  }
  const cache = read();
  cache[key] = v;
  cacheSet("runtimes.json", JSON.stringify(cache));
  return v.id ? v : null;
}

/** 用 TMDB 查片長（0 = 查不到） */
export async function tmdbRuntime(title: string, token: string): Promise<number> {
  return (await tmdbFind(title, token))?.r || 0;
}

// ───────────────────────── 海報、預告片 ─────────────────────────

export interface MovieExtras {
  poster: string; // 海報網址（可能是空字串）
  posterKind?: "poster" | "thumb"; // thumb = 找不到海報，用 YouTube 預告的縮圖代替
  trailer: string; // YouTube 預告網址；找不到時是 YouTube 搜尋頁
  trailerName: string; // 找到的影片標題；空字串 = 只是搜尋
  err?: string; // 有金鑰卻查不到預告時的原因
}
const extrasCache: Record<string, Promise<MovieExtras>> = {};

// ── 前景優先：使用者正在等的查詢進行中時，背景預抓先暫停，不搶頻寬
const delay = (ms: number) =>
  new Promise<void>((r) => {
    const g = globalThis as any;
    if (typeof g.setTimeout === "function") g.setTimeout(r, ms);
    else g.Timer.schedule(ms, false, r); // Scriptable 沒有 setTimeout
  });
let foreground = 0;
/** 把「使用者正在等」的查詢包起來：進行中時背景預抓會暫停 */
export function foregroundTask<T>(p: Promise<T>): Promise<T> {
  foreground++;
  const done = () => {
    foreground--;
  };
  p.then(done, done);
  return p;
}
async function waitIdle(): Promise<void> {
  while (foreground > 0) await delay(150);
}
/** 手機上記的海報／預告（extras.json） */
const readExtras = (): Record<string, MovieExtras & { at: number }> => {
  try {
    return JSON.parse(cacheGet("extras.json") || "{}") || {};
  } catch (_) {
    return {};
  }
};

/** 海報：場次通電影頁（不需 Token）→ TMDB；預告：TMDB 的 YouTube 影片 → YouTube 搜尋 */
// ───────────────────────── 伺服器整理好的電影資料 ─────────────────────────
// GitHub Actions 每小時把上映中與票房榜電影的海報、預告、三大評分、片長查好，存成一個靜態檔（data 分支的 meta.json）。
// App 先讀這個檔：有的話一個請求就拿到全部，不用每部片各打十幾個請求；沒有、太舊或讀不到，就照原本的方式自己查。
export const META_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/meta.json";
export interface MetaEntry {
  p?: string; // 海報網址
  t?: string; // 預告網址
  tn?: string; // 預告標題（有才算找到預告）
  xa?: number; // 海報／預告查詢時間
  r?: Ratings; // 三大評分（查過但沒有評分是空物件）
  ra?: number;
  rt?: number; // 片長（分鐘）
  rf?: string; // 片長來源
  g?: number[]; // TMDB 類別代號
  imo?: number; // 1 = 這部片是管理員認定的
  ab?: { t?: string; d?: string; c?: string }; // 管理員認定的片：TMDB 的簡介、導演、演員
  rta?: number;
  rd?: string; // 上映日期 YYYY-MM-DD（場次通電影頁）
  rda?: number;
  seen?: number; // 最後一次出現在片單上的時間
}
export interface MetaFile { updated: number; movies: Record<string, MetaEntry> }
let metaOn = true;
/** 伺服器端產生資料時要關掉，不然會讀到自己上一次的結果 */
export function setMetaEnabled(on: boolean): void {
  metaOn = on;
}
let metaMem: { at: number; job: Promise<MetaFile | null> } | null = null;
/** 讀伺服器資料（記憶體 30 分鐘、手機 1 小時；超過 3 天沒更新就不用）。最多等 4 秒，讀不到回傳 null */
function loadMeta(): Promise<MetaFile | null> {
  if (!metaOn) return Promise.resolve(null);
  if (metaMem && Date.now() - metaMem.at < 1800e3) return metaMem.job;
  const fresh = (m: MetaFile | null) => (m && m.movies && Date.now() - m.updated < 3 * 86400e3 ? m : null);
  const job = (async (): Promise<MetaFile | null> => {
    let disk: { at: number; data: MetaFile } | null = null;
    try {
      disk = JSON.parse(cacheGet("meta2.json") || "null");
    } catch (_) {}
    if (disk && Date.now() - disk.at < 3600e3) return fresh(disk.data);
    const net = (async () => {
      const r = await platform().fetchText(META_URL + "?t=" + Math.floor(Date.now() / 1800e3), { accept: "application/json" });
      if (r.status !== 200) return null;
      const data = JSON.parse(r.body) as MetaFile;
      if (!data || typeof data.movies !== "object") return null;
      cacheSet("meta2.json", JSON.stringify({ at: Date.now(), data }));
      return data;
    })().catch(() => null);
    const got = await Promise.race([net, delay(4000).then(() => null)]);
    return fresh(got || (disk ? disk.data : null));
  })();
  metaMem = { at: Date.now(), job };
  return job;
}
/** 這部片在伺服器資料裡的紀錄（沒有回傳 null） */
async function metaOf(title: string, release?: string): Promise<MetaEntry | null> {
  const m = await loadMeta();
  const e = (m && (m.movies[normTitle(title)] || m.movies[normTitle(baseTitle(title))])) || null;
  // meta 只用片名、沒有年份：同名的別部片會共用這一筆（例如 2024 動畫《驀然回首》和 2026 真人版）。
  // 帶了上映年、而且年度評分總表那一年的 IMDb 編號跟 meta 這筆不一樣，代表 meta 是另一部，不要用，改走年份對應的資料
  if (e && release && /\d{4}/.test(release) && yearRatingsLatest) {
    const rec = yearRatingsLatest.ratings[yearRatingKey(title, release)];
    const metaId = (String((e.r && e.r.imdb && e.r.imdb.url) || "").match(/tt\d+/) || [])[0] || "";
    if (rec && rec.id && metaId && rec.id !== metaId) return null;
  }
  return e;
}

export async function movieExtras(title: string, slug?: string, release?: string): Promise<MovieExtras> {
  // 找過的海報／預告網址記在手機上（找到的 7 天、沒找到的 1 天），之後不用再查；填了金鑰要重新查
  const hasToken = !!((await loadSettings()).tmdbToken || "").trim();
  const k = (hasToken ? "t|" : "n|") + (slug || "") + "|" + title;
  return (extrasCache[k] ||= (async () => {
    const ck = (hasToken ? "t|" : "n|") + normTitle(title);
    const read = readExtras;
    const hit0 = read()[ck] as (MovieExtras & { at: number; v?: number; pv?: number }) | undefined;
    // 海報的找法改過（POSTER_V）之前記下的那張不算數（可能是猜錯的），預告照用
    const hit = hit0 && hit0.pv !== POSTER_V ? { ...hit0, poster: "" } : hit0;
    // 有找到預告：記 7 天（沒海報 1 天）。沒找到預告：只記 1 小時就重查（可能只是當時連線失敗）；
    // 舊版（v 不是 2）記下的「沒預告」一律重查，因為舊版還不會取 YouTube 搜尋的第一支影片
    // 舊版記下的「沒海報」也重查（海報比對規則改了）
    // 預告挑選規則也改過（要對得上片名、台灣版優先）：舊版從 YouTube 搜尋挑的也重查
    const stale = hit && hit.v !== EXTRAS_V && true; // 預告的挑選與檢查規則改過：舊版記下的一律重查一次
    // 沒找到預告的也記一天（原本只記 1 小時，等於每次打開都重新搜尋一輪：開眼＋YouTube 五六個請求，下檔的片尤其慢）
    const ttl = stale ? 0 : hit?.poster && hit?.trailerName ? 7 * 86400e3 : 86400e3;
    // 伺服器查好的預告優先，手機自己以前搜到的排後面：這樣每個版本、每支手機看到的都是同一支，
    // 不會因為各自搜尋的結果不同而不一樣
    const me = await metaOf(title, release);
    // 海報也一樣：伺服器有就用伺服器的；伺服器查得比手機新、卻沒有海報，手機記的那張就不用（可能是已經被修正掉的錯圖）
    if (me && me.tn && me.t) return { poster: normImageUrl(me.p || (hit && !(me.xa && me.xa > hit.at) ? hit.poster : "") || ""), trailer: me.t, trailerName: me.tn };
    // 伺服器沒有的：手機自己搜，用同一套嚴格規則（標題要有台灣片名、看得出是預告）。
    // 伺服器在國外，只在台灣看得到的影片（片商鎖地區的官方預告）它搜不到，手機才搜得到；找不到就開搜尋頁
    if (hit && Date.now() - hit.at < ttl) return { poster: hit.poster, trailer: hit.trailer, trailerName: hit.trailerName };
    const out = await findExtras(title, slug, release);
    // 查不到預告也保留這次執行的結果（不寫進手機快取的 err 會讓下次啟動重查）；
    // 不能刪掉 memo，否則 Scriptable 讀好後重畫會再查一次，畫面上的海報會先消失
    const all = read();
    for (const [key, v] of Object.entries(all)) if (Date.now() - v.at > 7 * 86400e3) delete all[key]; // 清掉過期的
    const { err: _e, ...keep } = out;
    // 沒找到預告、而且看起來是連線出錯（不是真的沒有）：只記一小時就再試；其餘照上面的期限
    const flaky = !out.trailerName && /讀不到|連線|回應 \d|逾時|失敗/.test(out.err || "");
    all[ck] = { ...keep, at: Date.now() - (flaky ? 23 * 3600e3 : 0), v: EXTRAS_V, pv: POSTER_V } as MovieExtras & { at: number };
    cacheSet("extras.json", JSON.stringify(all));
    return out;
  })()).then(async (r) => {
    // 年度排行那邊伺服器確認過這部片的海報：電影頁也用同一張（清單和點進去看到的才會一樣）。
    // 帶了上映年就用「片名|年」精準對，避免同名的別部片把海報蓋掉
    const nk = normTitle(title);
    const yy = release && /\d{4}/.test(release) ? release.slice(0, 4) : "";
    const serverSure = yy ? (await yearPosters())[nk + "|" + yy] : "";
    const sure = serverSure && /^\/[\w.-]+$/.test(serverSure) ? "https://image.tmdb.org/t/p/w342" + serverSure : (yy ? "" : yearPosterSeen[nk]);
    const fin = posterFinalGet(title, release); // 清單或電影頁已經決定用哪一張：預告這一路查到的海報也換成同一張
    return fin ? { ...r, poster: fin } : sure ? { ...r, poster: sure, posterKind: "poster" as const } : r;
  });
}
/** extras.json 紀錄的版本：預告查法改了就加 1，讓舊的「沒預告」紀錄重查 */
const EXTRAS_V = 9;

/** 圖片網址正規化：解掉 HTML 跳脫、\\/、//host 與 http:// 都改成 https://（iOS 的 WebView／Image 不載入 http 圖片） */
export function normImageUrl(u: string): string {
  let s = String(u || "").trim().replace(/&amp;/g, "&").replace(/\\\//g, "/");
  if (s.startsWith("//")) s = "https:" + s;
  s = s.replace(/^http:\/\//i, "https://");
  // 開眼的 photowant.com 圖床已經把所有圖轉到首頁（不是圖片，手機上會一直轉圈），改用 atmovies 主機上同一張海報
  const pw = s.match(/^https?:\/\/(?:www\.)?photowant\.com\/photo\d*\/(f\w+)\//);
  if (pw) s = `${AT}/photo101/${pw[1]}/pl_${pw[1]}.jpg`;
  return s;
}

/** 場次通電影頁的海報網址：有快取就直接用，沒有就只抓 og:image（不經過 WebView 解析，比較快） */
const posterMem: Record<string, Promise<string>> = {};
function twPoster(slug: string): Promise<string> {
  return (posterMem[slug] ||= (async () => {
    if (isChainSlug(slug)) throw new Error("no page"); // 只有秀泰官網有的片：場次通沒有這部片的頁
    const path = encodeURIComponent(slug).replace(/%3A/gi, ":");
    const url = `${TW}/movies/${path}/`;
    if (movieDayCache[url]?.image) return movieDayCache[url].image!;
    const r = await get(url);
    if (!r.ok) throw new Error("no page");
    const img = normImageUrl((r.body.match(/property="og:image"\s+content="([^"]+)"/) || r.body.match(/"image":"([^"]+)"/) || [])[1] || "");
    return /og-default/.test(img) ? "" : img; // 場次通沒有海報時會放預設圖，不算
  })());
}

/** 開眼電影網的電影清單（本期首輪、近期上映、二輪）：片名 → 開眼電影編號。記在手機 1 天 */
let atIndexMem: Promise<Record<string, string>> | null = null;
function atMovieIndex(): Promise<Record<string, string>> {
  return (atIndexMem ||= (async () => {
    try {
      const c = JSON.parse(cacheGet("at-movies.json") || "null");
      if (c && Date.now() - c.at < 86400e3 && c.idx) return c.idx as Record<string, string>;
    } catch (_) {}
    const idx: Record<string, string> = {};
    await Promise.all(
      ["now", "new", "next", "next2", "now2"].map(async (p) => {
        const url = `${AT}/movie/${p}/`;
        const html = await getText(url).catch(() => getText(url).catch(() => "")); // 開眼偶爾逾時：再試一次，不然這一頁的片整輪都對不到
        for (const [, id, t] of html.matchAll(/<a[^>]*href="\/movie\/(f[a-z0-9]+)\/"[^>]*>\s*([^<]{1,60}?)\s*<\/a>/g)) {
          const n = normTitle(t), b = normTitle(baseTitle(t)), l = looseTitle(t);
          if (n) idx[n] ||= id;
          if (b) idx[b] ||= id;
          if (l) idx[l] ||= id;
        }
      })
    );
    if (Object.keys(idx).length) cacheSet("at-movies.json", JSON.stringify({ at: Date.now(), idx }));
    return idx;
  })());
}
/** 開眼電影頁（預告、片長、海報都從這頁拿，同一次執行只抓一次） */
const atPageMem: Record<string, Promise<string>> = {};
const atPage = (id: string) => (atPageMem[id] ||= getText(`${AT}/movie/${id}/`));
/** 開眼電影編號：先從場次通海報網址取（網址裡就有），沒有再從開眼清單對片名 */
async function atMovieId(title: string, posterUrl: string): Promise<string> {
  const fromPoster = (posterUrl.match(/\/photo\d*\/(f\w+)\//) || [])[1];
  if (fromPoster) return fromPoster;
  const idx = await atMovieIndex();
  return matchIndex(idx, title);
}
/** 用片名查索引：完全相同 → 去掉重映／裝飾字 → 去掉「劇場版」→ 片名被截斷時用開頭比對（至少 8 個字） */
function matchIndex(idx: Record<string, string>, title: string): string {
  const n = normTitle(title), b = normTitle(baseTitle(title)), l = looseTitle(title);
  if (idx[n] || idx[b] || idx[l]) return idx[n] || idx[b] || idx[l];
  for (const k of [b, l]) {
    if (k.length < 8) continue;
    const hit = Object.keys(idx).find((x) => x.length >= 8 && (x.startsWith(k) || k.startsWith(x)));
    if (hit) return idx[hit];
  }
  return "";
}
/** 開眼電影頁的海報（場次通沒有海報時的第二來源；重映、修復版常只有開眼有） */
async function atPoster(title: string): Promise<string> {
  const id = await atMovieId(title, "");
  if (!id) return "";
  const html = await atPage(id);
  const og = (html.match(/property="og:image"\s+content="([^"]+)"/) || [])[1] || "";
  return og ? normImageUrl(og) : "";
}

/** 開眼電影頁上的上映年份（用來確認 IMDb／TMDB 對到的是同一部片；重映、修復版不適用，回傳 0）。最多等 3.5 秒 */
async function atYearHint(title: string, slug?: string, en?: string): Promise<number> {
  if (isReissue(title)) return 0; // 重映片：開眼頁的日期是重映日，不能拿來比
  // 開眼查不到年份就不比年份（回傳 0）。不能拿票房排行的上映日期來比：舊片重映的上映日期是今年，會把原片擋掉。
  // 同名不同片的問題（《冠軍之路》2026 台灣紀錄片曾被配到 2023 的美國片 Champions）由伺服器用 TMDB 的中文片名確認，見 tools/meta.mjs
  const known = () => 0;
  try {
    const poster = await Promise.race([moviePoster(title, slug, en), delay(1500).then(() => "")]);
    const id = await atMovieId(title, poster || "");
    if (!id) return known();
    const html = await Promise.race([atPage(id), delay(3500).then(() => "")]);
    const m = html.match(/上映日期[:：]?(?:\s|<[^>]*>|&nbsp;)*(\d{4})/); // 開眼頁是「上映日期：<a …>2026/11/06</a>」
    return m ? Number(m[1]) : known();
  } catch (_) {
    return known();
  }
}

/** 片長（分鐘）照電影編號查：先認定是哪一部（IMDb 編號），再問伺服器（它向 TMDB 查、查過會記著）。認不出編號就沒有，不用片名猜。
 *  已下檔的舊片、即將上映的片靠這個；上映中的片先用場次來源和資料流程給的 */
const runtimeIdMem: Record<string, Promise<number>> = {};
export function filmRuntime(title: string, release?: string): Promise<number> {
  const key = communityKey(title) + "|" + String(release || "").slice(0, 4);
  return (runtimeIdMem[key] ||= (async () => {
    const cf = catalogHit(title, release);
    if (cf && cf.rt) return cf.rt;
    const id = await filmIdOf(title, release).catch(() => null);
    const tt = id && /^tt\d+$/.test(id.fid) && !(id.multi && !/\d{4}/.test(String(release || ""))) ? id.fid : "";
    if (!tt) return 0;
    let disk: Record<string, { r: number; at: number }> = {};
    try { disk = JSON.parse(cacheGet("runtimes-id.json") || "{}") || {}; } catch (_) {}
    const hit = disk[tt];
    if (hit && Date.now() - hit.at < (hit.r ? 30 : 1) * 86400e3) return hit.r;
    const r = await socialCall("film-rt", { imdb: tt });
    if (r.status !== 200 || !r.data) throw new Error("rt " + r.status);
    const rt = Number(r.data.rt) || 0;
    disk[tt] = { r: rt, at: Date.now() };
    const keys = Object.keys(disk);
    if (keys.length > 800) for (const k of keys.sort((a, b) => disk[a].at - disk[b].at).slice(0, keys.length - 800)) delete disk[k];
    try { cacheSet("runtimes-id.json", JSON.stringify(disk)); } catch (_) {}
    return rt;
  })().catch(() => { delete runtimeIdMem[key]; return 0; }));
}
/** 片長（分鐘）：來源沒給時，有金鑰先查 TMDB（中文、英文片名），再讀開眼電影頁的「片長：92分」。記在手機（找到 30 天、沒找到 1 天） */
const runtimeMem: Record<string, Promise<{ runtime: number; from: string } | null>> = {};
export function movieRuntime(title: string, slug?: string, en?: string): Promise<{ runtime: number; from: string } | null> {
  const k = normTitle(title);
  return (runtimeMem[k] ||= (async () => {
    const read = (): Record<string, any> => {
      try {
        return JSON.parse(cacheGet("runtimes.json") || "{}") || {};
      } catch (_) {
        return {};
      }
    };
    const hit = read()["at|" + k];
    if (hit && Date.now() - hit.at < (hit.r ? 30 : 1) * 86400e3) return hit.r ? { runtime: hit.r, from: hit.from } : null;
    const me = await metaOf(title);
    if (me && me.rt) return { runtime: me.rt, from: me.rf || "開眼電影網" };
    let out: { runtime: number; from: string } | null = null;
    const byId = await Promise.race([filmRuntime(title, releaseOf(title) || undefined), delay(4000).then(() => 0)]).catch(() => 0); // 照編號查（跟評分、海報同一個認定）
    if (byId) out = { runtime: byId, from: "TMDB" };
    const token = out ? "" : ((await loadSettings()).tmdbToken || "").trim();
    if (token) {
      for (const q of [title, en].filter(Boolean) as string[]) {
        const r = await tmdbRuntime(q, token).catch(() => 0);
        if (r) {
          out = { runtime: r, from: "TMDB" };
          break;
        }
      }
    }
    if (!out) {
      try {
        const id = await atMovieId(title, await moviePoster(title, slug, en).catch(() => ""));
        const m = id ? (await atPage(id)).match(/片長[:：]\s*(\d{2,3})\s*分/) : null;
        if (m) out = { runtime: Number(m[1]), from: "開眼電影網" };
      } catch (_) {}
    }
    const all = read();
    all["at|" + k] = { r: out?.runtime || 0, from: out?.from || "", at: Date.now() };
    cacheSet("runtimes.json", JSON.stringify(all));
    return out;
  })());
}

/** 海報網址：場次通電影頁 → 同片名的其他場次通頁（重映、修復版）→ 開眼電影網 →（有填金鑰才）TMDB */
async function findPoster(title: string, slug?: string, en?: string, release?: string): Promise<string> {
  let p = await twPoster(slug || title).catch(() => ""); // 場次通的網址就是片名：先直接試，不用先下載整份電影清單
  if (p) return p;
  const list = await loadMovies();
  const key = normTitle(title), bkey = normTitle(baseTitle(title));
  const lkey = looseTitle(title);
  const cands = list.filter((m) => m.slug !== (slug || title) && (normTitle(m.title) === key || normTitle(baseTitle(m.title)) === bkey || looseTitle(m.title) === lkey || (bkey.length >= 8 && normTitle(baseTitle(m.title)).startsWith(bkey))));
  for (const c of cands) {
    p = await twPoster(c.slug).catch(() => "");
    if (p) return p;
  }
  p = await atPoster(title).catch(() => "");
  if (p) return p;
  p = await imdbPoster(title, slug, en, release).catch(() => "");
  if (p) return p;
  const token = ((await loadSettings()).tmdbToken || "").trim();
  if (!token) return "";
  const hit = (await tmdbFind(title, token).catch(() => null)) || (en ? await tmdbFind(en, token).catch(() => null) : null);
  return hit?.p ? "https://image.tmdb.org/t/p/w500" + hit.p : "";
}

/** IMDb 的海報（不需要金鑰）：評分查詢已經對到 IMDb 編號，用編號再問一次搜尋建議就有海報圖。
 *  場次通、開眼都沒建檔的片（動畫特別場、演唱會電影）常常只有這裡有 */
async function imdbPoster(title: string, slug?: string, en?: string, release?: string): Promise<string> {
  const r = await movieRatings(title, en, slug, release);
  const id = (r.imdb?.url.match(/tt\d+/) || [])[0];
  if (!id) return "";
  const res = await platform().fetchText(`https://v3.sg.media-imdb.com/suggestion/x/${id}.json`, { "User-Agent": UA });
  const hit = ((JSON.parse(res.body).d || []) as any[]).find((x) => x.id === id);
  const u = String(hit?.i?.imageUrl || "");
  // 原圖動輒幾 MB：亞馬遜圖床可以在網址指定寬度
  return /^https:\/\/m\.media-amazon\.com\//.test(u) ? u.replace(/\._V1_.*?(\.\w+)$/, "._V1_UX500_$1") : "";
}

let posterBusy = 0;
const posterQueue: (() => void)[] = [];
async function posterLane<T>(job: () => Promise<T>): Promise<T> {
  if (posterBusy >= 4) await new Promise<void>((go) => posterQueue.push(go));
  else posterBusy++;
  try {
    return await job();
  } finally {
    const next = posterQueue.shift();
    if (next) next(); // 位置直接交給下一個
    else posterBusy--;
  }
}

/** 只查海報網址（約 0.3 秒），不等預告：電影頁先把海報畫出來。手機上記過的直接用（找到的 7 天、沒找到的 1 天） */
const posterOnly: Record<string, Promise<string>> = {};
// 手機上記著的海報（extras.json）：電影頁完整查到的記在 p|、清單快查到的記在 l|，鍵是「片名|上映年」（同名不同年的片分開記）。
// POSTER_V：找法或比對規則改了就加一，舊版記下的一律不算數、重新找一次（以前猜錯的圖才不會一直留在手機上，最長本來會留 30 天）
const POSTER_V = 2;
type PosterRec = MovieExtras & { at: number; v?: number; pv?: number };
/** 手機上記過的海報，清單和電影頁用同一個順序看：電影頁查到的（p|）→ 清單查到的（l|）。
 *  url = 可以用的海報；thumb = 只有預告縮圖；fresh = 這一路（p 或 l）最近才查過、確定沒有（先不用再上網找） */
function posterCached(nk: string, yy: string, newerThan: number): { url: string; thumb: string; freshP: boolean; freshL: boolean } {
  const all = readExtras() as Record<string, PosterRec | undefined>;
  const key = nk + (yy ? "|" + yy : "");
  const ok = (r: PosterRec | undefined) => !!r && r.pv === POSTER_V && !(newerThan && newerThan > r.at); // 伺服器查得比手機新：手機記的不算數
  const isThumb = (u: string) => /ytimg\.com/.test(u);
  const p = all["p|" + key], l = all["l|" + key];
  const age = (r: PosterRec) => Date.now() - r.at;
  const good = [ok(p) && p!.poster && !isThumb(p!.poster) && age(p!) < 7 * 86400e3 ? p!.poster : "", ok(l) && l!.poster && !isThumb(l!.poster) && age(l!) < 30 * 86400e3 ? l!.poster : ""].find(Boolean) || "";
  const thumb = [p, l].map((r) => (ok(r) && r!.poster && isThumb(r!.poster) ? r!.poster : "")).find(Boolean) || "";
  return { url: good ? normImageUrl(good) : "", thumb: thumb ? normImageUrl(thumb) : "", freshP: ok(p) && age(p!) < 86400e3, freshL: ok(l) && age(l!) < 3 * 86400e3 };
}
function posterRemember(kind: "p" | "l", nk: string, yy: string, poster: string): void {
  const latest = readExtras() as Record<string, unknown>;
  latest[kind + "|" + nk + (yy ? "|" + yy : "")] = { poster, trailer: "", trailerName: "", at: Date.now(), v: EXTRAS_V, pv: POSTER_V };
  cacheSet("extras.json", JSON.stringify(latest));
}
// 「這部片用哪一張海報」一旦決定（不管是清單的小海報還是電影頁的大海報先查到），這次執行裡各處都用同一張：
// 片名 → 上映年 → 網址。清單和電影頁各有各的查法（清單要快、電影頁查得完整），不記下來的話兩邊可能各找到不同的圖
const posterFinal: Record<string, Record<string, string>> = {};
const posterYear = (release?: string) => (release && /\d{4}/.test(release) ? release.slice(0, 4) : "");
function posterFinalGet(title: string, release?: string): string {
  const m = posterFinal[normTitle(title)];
  if (!m) return "";
  const ks = Object.keys(m);
  return m[posterYear(release)] || (ks.length === 1 ? m[ks[0]] : ""); // 只知道一個年份的那一張：沒帶年份（或年份寫法不同）來問的也用它
}
function posterFinalSet(title: string, release: string | undefined, u: string): string {
  if (u) (posterFinal[normTitle(title)] ||= {})[posterYear(release)] = u;
  return u;
}
const posterDone: Record<string, string> = {};
/** 這次執行已經查好的海報網址（同步拿，沒查過回傳 undefined）：切換頁面回來時直接畫，不用先閃空白 */
export function posterReady(title: string, slug?: string): string | undefined {
  return posterDone[(slug || "") + "|" + title];
}
/** 這一筆資料自己帶著伺服器給的海報（即將上映、影展片、收藏時記下的）：清單和電影頁都用它，
 *  先記成「這部片用這一張」，之後 moviePoster／posterLight 來問也會拿到同一張。管理員核可的海報還是最優先 */
export async function posterGiven(title: string, url: string, release?: string): Promise<string> {
  const ov = await posterOver(title, release);
  if (ov) return ov === "-" ? "" : ov;
  const u = normImageUrl(url || "");
  return u ? posterFinalSet(title, release || releaseOf(title) || undefined, u) : "";
}
/** 只看已經有的海報（手機記過的、伺服器查好的），沒有就回傳空字串，不上網找。
 *  年度排行有好幾千部已下檔的舊片，一部一部上網找會打出上千個請求，所以那裡只用這個 */
export async function posterKnown(title: string, slug?: string): Promise<string> {
  const k = (slug || "") + "|" + title;
  if (posterDone[k] !== undefined) return posterDone[k];
  const nk = normTitle(title);
  const all = readExtras();
  const hit = all["t|" + nk] || all["n|" + nk] || all["p|" + nk];
  if (hit?.poster) return (posterDone[k] = normImageUrl(hit.poster));
  const me = await metaOf(title);
  const u = me && me.p ? normImageUrl(me.p) : "";
  if (posterDone[k] === undefined) posterDone[k] = u; // 讓 posterReady 知道「查過了」（之後真的上網找到，會再蓋掉）
  return u;
}
const posterLightMem: Record<string, Promise<string>> = {};
/** 已下檔舊片用的輕量查法：先看已經有的；沒有就只問 IMDb 的搜尋建議一次（一個很小的請求，回應裡就有海報圖），
 *  年份要跟上映年相差 1 年內才採用。不走完整查詢（那要連場次通、開眼、YouTube 好幾個網站，舊片幾乎都查不到）。
 *  結果記在手機上：找到的 30 天、沒找到的 3 天 */
export const POSTERS_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/posters.json";
/** 年度票房排行的海報對照表（伺服器用 TMDB 的中文片名確認過的，見 tools/posters.mjs）：片名鍵|上映年 → TMDB 海報路徑。
 *  手機上記 24 小時；讀不到就是空的（清單改用自己查的） */
let yearPostersMem: Promise<Record<string, string>> | null = null;
function yearPosters(): Promise<Record<string, string>> {
  return (yearPostersMem ||= (async () => {
    let disk: { at: number; posters: Record<string, string> } | null = null;
    try {
      disk = JSON.parse(cacheGet("posters.json") || "null");
    } catch (_) {}
    if (disk && disk.posters && Date.now() - disk.at < 24 * 3600e3) return disk.posters;
    try {
      const r = await platform().fetchText(POSTERS_URL + "?t=" + Math.floor(Date.now() / 3600e3), { accept: "application/json" });
      const d = r.status === 200 ? JSON.parse(r.body) : null;
      if (d && d.posters && typeof d.posters === "object") {
        cacheSet("posters.json", JSON.stringify({ at: Date.now(), posters: d.posters }));
        return d.posters as Record<string, string>;
      }
    } catch (_) {}
    return disk && disk.posters ? disk.posters : {};
  })());
}
/** 這次執行裡，年度排行從對照表拿到海報的片（片名鍵 → 網址）：電影頁要用同一張 */
const yearPosterSeen: Record<string, string> = {};
export function posterLight(title: string, release?: string): Promise<string> {
  if (!release) release = releaseOf(title) || undefined; // 沒帶上映日期來問的（片單、收藏…）：跟電影頁用同一個年份找
  const k = "|" + title;
  const fin = posterFinalGet(title, release); // 電影頁（或別的清單）已經決定用哪一張：用同一張
  if (fin) return Promise.resolve(fin);
  return (posterLightMem[k] ||= (async () => {
    const ov = await posterOver(title, release); // 管理員確認過的海報最優先（"-" = 確認過沒有對的海報）
    if (ov) return ov === "-" ? "" : ov;
    const nk = normTitle(title);
    // 伺服器確認過的最優先：比手機自己上網猜的準，也不用再發請求
    const sure = (await yearPosters())[nk + "|" + (release || "").slice(0, 4)];
    if (sure && /^\/[\w.-]+$/.test(sure)) return (yearPosterSeen[nk] = "https://image.tmdb.org/t/p/w342" + sure);
    // 順序跟電影頁（moviePoster）一樣：伺服器的片單資料 → 手機上記過的（電影頁查到的、清單查到的）→ 才上網找
    const yyL = (release || "").slice(0, 4);
    const me = await metaOf(title, release);
    if (me && me.p && !/ytimg\.com/.test(me.p)) return normImageUrl(me.p);
    const oiP = officialIdents[communityKey(title)]; // 官網來源的片、伺服器認出是哪一部：用那一部的 TMDB 海報（跟電影頁同一張）
    if (oiP && oiP.p && TMDB_PATH.test(oiP.p)) return "https://image.tmdb.org/t/p/w342" + oiP.p;
    const cached = posterCached(nk, /^\d{4}$/.test(yyL) ? yyL : "", (me && me.xa) || 0);
    if (cached.url) return cached.url;
    const thumb = (me && me.p ? normImageUrl(me.p) : "") || cached.thumb; // 只有預告縮圖：清單自己也找不到時就用它（跟電影頁顯示同一張）
    if (cached.freshL || cached.freshP) return thumb; // 最近才查過、確定沒有：先不用再上網找
    // 年份用來擋同名的別部片；重映、修復版的上映日期是重映日，跟原片年份對不上，所以不比
    //（《夏日大作戰 全新4K修復版》2026 上映，原片是 2009）
    // 只認明確是舊片再上映的字樣；「數位2D版」這種只是放映規格，那一年的新片照樣要比年份
    const rerun = /修復|重映|重製|再映|經典|紀念|週年|[48]K/i.test(title);
    const year = rerun ? 0 : Number((release || "").slice(0, 4)) || 0;
    const quick = await posterLane(async () => {
      // 片名的幾種寫法依序試（帶引號、連映、附帶內容的長片名，原樣搜尋找不到），找到就停
      for (const t of searchTitles(title)) {
        try {
          const q = t.toLowerCase().replace(/[\\/?#%]/g, " ").trim();
          const r = await platform().fetchText(`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(q)}.json`, { "User-Agent": UA });
          const d = (JSON.parse(r.body).d || []) as any[];
          const x = d.find((v) => /^tt/.test(v.id) && (v.qid === "movie" || v.qid === "tvMovie" || v.qid === "video") && v.i?.imageUrl && (!year || !v.y || Math.abs(Number(v.y) - year) <= 1));
          const u = String(x?.i?.imageUrl || "");
          if (/^https:\/\/m\.media-amazon\.com\//.test(u)) return u.replace(/\._V1_.*?(\.\w+)$/, "._V1_UX300_$1");
        } catch (_) {
          return "";
        }
      }
      return "";
    });
    // 快查找不到（大約四分之一的舊片）：改用跟電影頁一樣的完整查法，清單不用點進去也會有海報。
    // 比較慢、請求也多，所以只在快查失敗時才做，而且同時最多 4 部（moviePoster 自己會排隊）；查過的記在手機上
    const poster = quick || (await moviePoster(title, undefined, undefined, release).catch(() => ""));
    posterRemember("l", nk, /^\d{4}$/.test(yyL) ? yyL : "", poster);
    return poster || thumb;
  })().then((u) => {
    // 沒找到的不記在這次執行裡：之後進電影頁找到了海報，回到清單再問一次就拿得到（查過的結果記在手機上，不會重複上網）
    if (!u) delete posterLightMem[k];
    posterFinalSet(title, release, u);
    return (posterDone[k] = u);
  }));
}
export function moviePoster(title: string, slug?: string, en?: string, release?: string): Promise<string> {
  // 沒帶上映日期來問的（首頁、搜尋、收藏…）：用票房資料裡這部片的上映日，跟電影頁用同一個年份找，才會是同一張
  if (!release) release = releaseOf(title) || undefined;
  const fin = posterFinalGet(title, release); // 清單（或電影頁）已經決定用哪一張：用同一張
  if (fin) return Promise.resolve(fin);
  const sure = yearPosterSeen[normTitle(title)]; // 年度排行那邊伺服器確認過的海報
  if (sure && !slug && !release && !posterOverNow[communityKey(title)]) return Promise.resolve(sure);
  // 帶了上映年：同名片用「片名|年」區分，快取也分開（不然兩部同名片會共用一張）
  const yy = release && /\d{4}/.test(release) ? release.slice(0, 4) : "";
  const k = (slug || "") + "|" + title + (yy ? "|" + yy : "");
  return (posterOnly[k] ||= (async () => {
    const ov = await posterOver(title, release); // 管理員確認過的海報最優先（"-" = 確認過沒有對的海報）
    if (ov) return ov === "-" ? "" : ov;
    const nk = normTitle(title);
    // 伺服器海報對照表有這部片（片名|年）確認過的海報：最準，不用再上網猜，也不會對到同名的別部片
    if (yy) { const sv = (await yearPosters())[nk + "|" + yy]; if (sv && /^\/[\w.-]+$/.test(sv)) return "https://image.tmdb.org/t/p/w342" + sv; }
    const isThumb = (u: string) => /ytimg\.com/.test(u); // 預告縮圖只是暫代：一天後再找一次真的海報
    // 伺服器有海報就用伺服器的；伺服器查的時間比手機記的新，手機記的就不算數
    //（伺服器修正過配錯的海報時，各版本下次讀資料就會換掉，不會一直顯示手機上記著的那張舊的）
    const me = await metaOf(title, release);
    if (me && me.p && !isThumb(me.p)) return normImageUrl(me.p);
    const oiP = officialIdents[communityKey(title)]; // 官網來源的片、伺服器認出是哪一部：用那一部的 TMDB 海報
    if (oiP && oiP.p && TMDB_PATH.test(oiP.p)) return "https://image.tmdb.org/t/p/w342" + oiP.p;
    // 手機上記過的：跟清單（posterLight）同一個順序看，兩邊才會是同一張
    const cached = posterCached(nk, yy, (me && me.xa) || 0);
    if (cached.url) return cached.url;
    if (me && me.p) return normImageUrl(me.p); // 伺服器只有預告縮圖：先用著
    if (cached.freshP) return cached.thumb; // 最近才完整查過、確定沒有海報：先不用再找
    // 要上網找的同時最多 4 部：整份清單一起要海報時不會一次打出上百個請求
    const poster = await posterLane(async () => {
      const found = normImageUrl(await findPoster(title, slug, en, release).catch(() => ""));
      if (found) return found;
      // 哪個來源都沒有海報（演唱會轉播、特別場、還沒建檔的新片）：走完整查詢，會用 YouTube 預告的縮圖代替，預告網址也一併記下
      return normImageUrl((await movieExtras(title, slug, release).catch(() => null))?.poster || "");
    });
    posterRemember("p", nk, yy, poster);
    return poster;
  })().then((u) => (posterDone[k] = posterFinalSet(title, release, u))));
}

/** 沒有任何圖可用時畫的預設海報：依片名固定挑一種底色（0–5），同一部片每次、每個版本都一樣 */
export function posterTint(title: string): number {
  let h = 0;
  for (const ch of normTitle(title)) h = (h * 31 + (ch.codePointAt(0) || 0)) % 9973;
  return h % 6;
}
/** 預設海報的六種底色（漸層的上、下兩色） */
export const POSTER_TINTS: [string, string][] = [
  ["#3b4a6b", "#1f2a44"],
  ["#6b3b4a", "#3d1f2a"],
  ["#2f5d50", "#16352d"],
  ["#5a4a2f", "#33290f"],
  ["#4a3b6b", "#281f44"],
  ["#3a3d42", "#1f2125"],
];

/** 顯示用的海報來源：手機上有圖片快取就用本機（Scriptable 是 data: 網址、Scripting 是檔案路徑），否則用網址 */
export function posterSrc(url: string): string {
  url = normImageUrl(url); // 手機上記的舊網址也要修正（photowant → atmovies）
  if (!url) return "";
  try {
    return platform().cachedImage(url) || url;
  } catch (_) {
    return url;
  }
}
/** posterSrc 回傳的是本機來源（不是 http 網址） */
export const isLocalSrc = (src: string) => /^(data:|file:|\/)/.test(src);
/** 背景把海報圖抓到手機快取（不等結果） */
export function cachePoster(url: string): void {
  url = normImageUrl(url);
  if (!url) return;
  try {
    platform().cacheImage(url).catch(() => null);
  } catch (_) {}
}
const prefetched = new Set<string>();
/** 列表出現時在背景預抓（一次 2 個，使用者正在等的查詢進行中時暫停）：
 *  整份清單（最多 max 部）的海報網址與海報圖；前 ratings 部連三大評分、前 trailers 部連預告也先查，之後進電影頁就不用等 */
export function prefetchPosters(items: { title: string; slug?: string; en?: string }[], max = 200, trailers = 10, ratings = 12): void {
  const queue: { title: string; slug?: string; en?: string; trailer: boolean; ratings: boolean }[] = [];
  items.slice(0, max).forEach((m, i) => {
    const k = (m.slug || "") + "|" + m.title;
    if (prefetched.has(k)) return;
    prefetched.add(k);
    queue.push({ title: m.title, slug: m.slug, en: m.en, trailer: i < trailers, ratings: i < ratings });
  });
  const run = async () => {
    for (let m = queue.shift(); m; m = queue.shift()) {
      try {
        await waitIdle();
        const u = await moviePoster(m.title, m.slug, m.en);
        if (u) await platform().cacheImage(u);
        if (m.trailer) {
          await waitIdle();
          await movieExtras(m.title, m.slug); // 會抓開眼電影頁，評分比對年份也用同一頁
        }
        if (m.ratings) {
          await waitIdle();
          await movieRatings(m.title, m.en, m.slug);
        }
      } catch (_) {}
    }
  };
  for (let i = 0; i < 2; i++) run();
}

async function findExtras(title: string, slug?: string, release?: string): Promise<MovieExtras> {
  const base = baseTitle(title);
  const out: MovieExtras = {
    poster: "",
    trailer: `https://www.youtube.com/results?search_query=${encodeURIComponent(base + " 預告")}`,
    trailerName: "",
  };
  // 海報（場次通）與預告（TMDB）同時查
  const posterJob = findPoster(title, slug, undefined, release).catch(() => "");
  const token = ((await loadSettings()).tmdbToken || "").trim();
  const tmdbJob = (async () => {
    if (!token) return null;
    const hit = await tmdbFind(title, token);
    if (!hit) return { err: "TMDB 找不到這部片" };
    const pickVideo = (list: any[]) => list.filter((v) => v.site === "YouTube" && v.key).sort((a, b) => rankVideo(a) - rankVideo(b))[0];
    const rankVideo = (v: any) => (v.type === "Trailer" ? 0 : v.type === "Teaser" ? 1 : 2) + (v.official ? 0 : 0.5);
    const [zh, all] = await Promise.all([
      tmdb(`/movie/${hit.id}/videos?language=zh-TW`, token).catch(() => null),
      tmdb(`/movie/${hit.id}/videos`, token).catch(() => null),
    ]);
    const vz = pickVideo(zh?.results || []);
    const v = vz ? { ...vz, zh: true } : pickVideo(all?.results || []);
    return { poster: hit.p ? "https://image.tmdb.org/t/p/w500" + hit.p : "", v, err: v ? "" : "TMDB 沒有這部片的預告" };
  })().catch((e) => ({ err: "TMDB " + errText(e) }));
  // 開眼電影網的電影頁有 YouTube 預告（不需要金鑰）：海報網址裡就有開眼的電影編號
  const atErr: string[] = [];
  const atJob = posterJob
    .then(async (poster) => {
      const id = (poster.match(/\/photo\d*\/(f\w+)\//) || [])[1];
      if (!id) {
        atErr.push("開眼電影網沒有這部片的預告");
        return null;
      }
      const html = await atPage(id);
      const key = (html.match(/youtube\.com\/embed\/([A-Za-z0-9_-]{11})/) || [])[1];
      if (!key) {
        atErr.push("開眼電影網沒有這部片的預告");
        return null;
      }
      // 開眼頁上放的不一定是預告（有時是幕後花絮、訪談）：問一下影片標題（很小的請求），不是預告就不用，改去搜尋
      const name = await ytTitle(key);
      if (name && YT_NOT_TRAILER.test(name) && !YT_TRAILER.test(name)) {
        atErr.push("開眼電影網放的是花絮不是預告");
        return null;
      }
      return { key, name: "開眼電影網預告" };
    })
    .catch((e) => {
      atErr.push("開眼 " + errText(e));
      return null;
    });
  const [poster, t, at] = await Promise.all([posterJob, tmdbJob, atJob]);
  out.poster = normImageUrl(poster || (t && "poster" in t ? t.poster : "") || "");
  // 預告來源順序：TMDB 中文預告 → 開眼 → TMDB 其他語言 → YouTube 搜尋的第一個結果 → YouTube 搜尋頁
  const tv = t && "v" in t ? t.v : null;
  let pick = tv && tv.zh ? tv : at || tv;
  if (!pick) {
    const k = normTitle(title), bk = normTitle(base);
    const en = (moviesCache || []).find((m) => normTitle(m.title) === k || normTitle(baseTitle(m.title)) === bk)?.en; // 英文片名（片單讀過才有）
    const yt = await ytTrailer(title, en);
    if ("key" in yt) pick = yt;
    else atErr.push("YouTube " + yt.err);
  }
  if (pick) {
    out.trailer = `https://www.youtube.com/watch?v=${pick.key}`;
    out.trailerName = String(pick.name || "預告片");
    // 演唱會轉播、特別場等哪裡都沒有海報：用預告影片的縮圖代替，總比灰色預設圖好
    if (!out.poster) {
      out.poster = `https://i.ytimg.com/vi/${pick.key}/hqdefault.jpg`;
      out.posterKind = "thumb";
    }
  }
  if (!pick) out.err = [t?.err, ...atErr].filter(Boolean).join("；") || "找不到預告";
  return out;
}

/** 讀一次 YouTube 搜尋頁，回傳前 20 支影片（影片編號與標題）。
 *  用桌面版 UA，手機版 UA 會被轉到 m.youtube.com；結果頁約 1MB，所以只在開眼／TMDB 都沒有預告時才查 */
async function ytSearch(query: string): Promise<{ list: { key: string; name: string }[]; err?: string }> {
  let r: { status: number; body: string };
  try {
    r = await platform().fetchText(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=zh-TW&gl=TW`, {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
      "Accept-Language": "zh-TW,zh;q=0.9",
    });
  } catch (e) {
    return { list: [], err: "搜尋頁讀不到（" + errText(e) + "）" };
  }
  if (r.status < 200 || r.status >= 300) return { list: [], err: "搜尋頁回應 " + r.status };
  const list: { key: string; name: string }[] = [];
  for (const m of r.body.matchAll(/"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"([\s\S]{0,4000}?)"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/g)) {
    let name = m[3];
    try {
      name = JSON.parse('"' + name + '"');
    } catch (_) {}
    list.push({ key: m[1], name });
    if (list.length >= 20) break;
  }
  if (!list.length) return { list, err: /consent\.youtube|consent\.google/.test(r.body) ? "搜尋頁要求同意 Cookie" : "搜尋沒有結果" };
  return { list };
}

const YT_TRAILER = /預告|trailer|teaser|予告|\bPV\b/i;
const YT_RELEASE = /上映|大銀幕|戲院|獻映|登場/;
const YT_NOT_TRAILER = /影評|解析|解說|劇透|不知道的事|冷知識|認識|盤點|看點|必看|reaction|反應|新聞|心得|懶人包|彩蛋|訪談|專訪|幕後|花絮|主題曲|片尾曲|\bOST\b|\bMV\b|\bAMV\b|直播|重溫|回顧|非官方|貓咪版|惡搞|同人|二創|自製|翻拍|parody|fan.?made|unofficial/i;
const YT_NOT_TW = /香港|澳門|港版|粵語|廣東話|\bHK\b|马来西亚|馬來西亞|新加坡/i;
/** 影片標題對不對得上這部片、像不像預告：分數越高越好，0 = 不是這部片（或不是預告），不採用。
 *  台灣片名整個出現在標題裡的排最前面——香港、中國的版本片名通常不同（哥斯拉／哥吉拉），自然排到後面 */
export function ytScore(name: string, title: string, en?: string): number {
  const base = baseTitle(title);
  const n = normTitle(name);
  // 片名拆成幾段（「加速世界 劇場版 INFINITE BURST」），「劇場版」這類通用字不算，其餘每一段都要出現
  const parts = base.split(/[\s:：·・\-–—_＿／/]+/).map(normTitle).filter((x) => x && !/^(?:劇場版|電影版|動畫電影|themovie|movie)$/.test(x));
  const zh = parts.length > 0 && parts.every((x) => n.includes(x));
  const e = en ? normEn(en) : "";
  const enHit = e.length >= 4 && normEn(name).includes(e);
  if (!zh && !enHit) return 0;
  // 標題寫了年份、卻不是今年前後：是同名的舊片（真人版對到多年前的動畫版）。重映片本來就是舊片，不檢查
  const years = (name.match(/(?:19|20)\d{2}(?!\d)/g) || []).map(Number);
  const thisYear = Number(todayTPE().slice(0, 4));
  if (!isReissue(title) && years.length && !years.some((y) => Math.abs(y - thisYear) <= 1)) return 0;
  const trailer = YT_TRAILER.test(name);
  if (YT_NOT_TRAILER.test(name)) return 0; // 影評、冷知識、惡搞版……就算標題有「預告」兩個字也不是
  if (!trailer && !(zh && YT_RELEASE.test(name))) return zh ? 1 : 0; // 對得上片名但看不出是預告：最後才用
  let sc = zh ? (trailer ? 100 : 70) : 50; // 台灣片名＋寫明預告 > 台灣片名＋上映宣傳 > 只有英文片名對上
  if (YT_NOT_TW.test(name)) sc -= 30;
  if (/台灣|臺灣|全台|在台|台版/.test(name)) sc += 20;
  if (!zh && /[一-鿿]/.test(name)) sc += 5; // 沒有台灣版時，中文字幕的版本（多半是香港）比純外語好懂
  if (/正式|官方|official/i.test(name)) sc += 3;
  return sc;
}
/** YouTube 影片的標題（讀不到回傳空字串） */
async function ytTitle(key: string): Promise<string> {
  try {
    const r = await platform().fetchText(`https://www.youtube.com/oembed?url=${encodeURIComponent("https://www.youtube.com/watch?v=" + key)}&format=json`, { accept: "application/json" });
    return r.status === 200 ? String(JSON.parse(r.body).title || "") : "";
  } catch (_) {
    return "";
  }
}
/** 從 YouTube 找這部片的預告：只採用標題有台灣片名、而且看得出是預告或上映宣傳的影片。
 *  寧可找不到（畫面上改開搜尋頁），也不放可能是錯的：搜尋的第一筆常是影評、花絮、別的地區的版本 */
async function ytTrailer(title: string, en?: string): Promise<{ key: string; name: string } | { err: string }> {
  const base = baseTitle(title);
  const plain = base.replace(/[:：·・\-–—_＿／/!！?？「」『』《》〈〉()（）\[\]【】]+/g, " ").replace(/\s+/g, " ").trim(); // 冒號等符號會被當成搜尋語法
  let best: { key: string; name: string; sc: number } | null = null;
  let err = "";
  for (const q of [`${plain} 預告`, `${plain} 電影 中文預告`]) {
    let r = await ytSearch(q);
    if (!r.list.length && r.err === "搜尋沒有結果") r = await ytSearch(q); // 偶爾會回空白頁，再試一次
    if (r.err) err = r.err;
    r.list.forEach((v, i) => {
      const sc = ytScore(v.name, title, en) * 100 - i; // 同分的照搜尋結果的順序
      if (sc >= 70 * 100 - 50 && (!best || sc > best.sc)) best = { ...v, sc }; // 70 分以上 = 標題有台灣片名
    });
    if (best) break;
  }
  const b = best as { key: string; name: string; sc: number } | null;
  return b ? { key: b.key, name: b.name } : { err: err || "搜尋結果裡沒有確定是這部片預告的影片" };
}

/** 沒有片長的電影，從 TMDB 補上（會標記 runtimeFrom）；沒設定 Token 或查詢失敗就原樣回傳 */
export async function fillRuntimes<T extends { title: string; runtime: number; runtimeFrom?: string }>(movies: T[]): Promise<T[]> {
  if (!movies.some((m) => !m.runtime)) return movies;
  // 先用伺服器查好的片長（伺服器每小時統一用 TMDB、開眼查，大家共用，不用各自設定金鑰）
  const meta = await loadMeta().catch(() => null);
  if (meta) for (const m of movies) {
    if (m.runtime) continue;
    const e = meta.movies[normTitle(m.title)] || meta.movies[normTitle(baseTitle(m.title))];
    if (e && e.rt) { m.runtime = e.rt; m.runtimeFrom = e.rf || "開眼電影網"; }
  }
  const todo = movies.filter((m) => !m.runtime);
  if (!todo.length) return movies;
  // 以前可以在設定填自己的 TMDB 金鑰；設定已經拿掉，還留著金鑰的舊使用者照樣會用到
  const token = ((await loadSettings()).tmdbToken || "").trim();
  if (!token) return movies;
  const queue = todo.slice();
  await Promise.all(
    Array.from({ length: Math.min(4, queue.length) }, async () => {
      for (let m = queue.shift(); m; m = queue.shift()) {
        try {
          const r = (await tmdbRuntime(m.title, token)) || ((m as any).en ? await tmdbRuntime(String((m as any).en), token) : 0);
          if (r) {
            m.runtime = r;
            m.runtimeFrom = "TMDB";
          }
        } catch (_) {}
      }
    })
  );
  return movies;
}

/** 設定頁「測試」用：回傳查到的片名與片長，Token 錯誤會丟出錯誤 */
export async function tmdbTest(token: string): Promise<string> {
  const d = await tmdb(`/movie/244786?language=zh-TW`, token.trim());
  return `${d.title}：${d.runtime} 分鐘`;
}

// ───────────────────────── 互動元件 ─────────────────────────

// ───────────────────────── 依電影找影城（場次通） ─────────────────────────

let moviesCache: TwMovie[] | null = null;
/** 場次通的電影清單（上映中＋即將上映） */
/** 同一部片的其他頁（主要那一頁的代稱 → 其他幾頁的代稱）：讀電影頁時要把這幾頁的場次合在一起 */
const altSlugs: Record<string, string[]> = {};
/** 比對「是不是同一部片」用的鍵：去掉重映、修復、特別場之類的裝飾字，異體字當成同一個字 */
const sameMovieKey = (title: string) => normTitle(baseTitle(title)).replace(/祕/g, "秘").replace(/臺/g, "台");
/** 場次通把各家戲院取的不同片名當成不同的片（沙丘／沙丘(重映版)／沙丘_經典重映、來自深淵的「神祕／神秘」）：
 *  去掉裝飾字後片名相同、片長也差不多（差 5 分鐘以內，或有一邊不知道）的併成一筆。
 *  留下片名最單純的那一筆當代表，其他的記在 alts；影城數相加，只要有一筆在上映就算上映中 */
function mergeSameMovies(list: TwMovie[]): TwMovie[] {
  const groups: TwMovie[][] = [];
  const byKey: Record<string, TwMovie[][]> = {};
  for (const m of list) {
    const k = sameMovieKey(m.title);
    const g = (byKey[k] ||= []).find((x) => x.every((o) => !o.runtime || !m.runtime || Math.abs(o.runtime - m.runtime) <= 5));
    if (g) g.push(m);
    else {
      const fresh = [m];
      byKey[k].push(fresh);
      groups.push(fresh);
    }
  }
  return groups.map((g) => {
    if (g.length === 1) return g[0];
    // 代表：片名最單純的（跟去掉裝飾字後一樣的優先），再來是影城最多的
    const plain = (m: TwMovie) => (normTitle(m.title) === normTitle(baseTitle(m.title)) ? 0 : 1);
    const main = g.slice().sort((a, b) => plain(a) - plain(b) || b.cinemaCount - a.cinemaCount)[0];
    const others = g.filter((m) => m !== main);
    const pick = <K extends keyof TwMovie>(key: K): TwMovie[K] => (main[key] || (others.find((o) => o[key]) || main)[key]) as TwMovie[K];
    const now = g.filter((m) => !m.comingSoon);
    altSlugs[main.slug] = others.map((m) => m.slug);
    return {
      ...main, en: pick("en"), rating: pick("rating"), runtime: pick("runtime"), release: g.map((m) => m.release || "").filter(Boolean).sort()[0] || undefined, score: pick("score"), tomato: main.tomato ?? others.find((o) => o.tomato !== undefined)?.tomato, popcorn: main.popcorn ?? others.find((o) => o.popcorn !== undefined)?.popcorn,
      cinemaCount: g.reduce((n, m) => n + (m.cinemaCount || 0), 0), comingSoon: !now.length, noShowToday: now.length ? now.every((m) => !!m.noShowToday) : false,
      alts: others.map((m) => m.slug),
    };
  });
}
/** 每部片「今天有幾間影城在演」：跟電影頁用同一批來源算（場次通各影城今天的片單、秀泰／國賓官網、誠品等官網來源、只有開眼有的戲院），
 *  清單上寫的間數才會跟點進電影頁看到的一樣。原本清單用的是場次通片單上的數字：只算場次通自己的影城，
 *  而且半夜場次通還停在前一天時，數的是前一天剩下的場次（黑球：清單 11 間、電影頁 27 間）。
 *  全部用伺服器抓好的資料（手機上通常已經有了），最多等 2.5 秒；讀不到就回傳 null、清單照舊用場次通的數字 */
async function todayCinemaCounts(list: TwMovie[], chain: Record<string, MultiDay> | null): Promise<Record<string, { all: number; extra: number; off: number }> | null> {
  const today = todayTPE();
  const [near, off, at] = await Promise.race([
    Promise.all([
      loadTwData(false).catch(() => null),
      loadServed<OfficialData>("official", OFFICIAL_URL, 12, (d) => typeof d.cinemas === "object").catch(() => null),
      loadAtData().catch(() => null),
    ]),
    delay(2500).then(() => [null, null, null] as [null, null, null]),
  ]);
  // 過了保鮮期（伺服器好幾個小時沒更新）：手機上存的那一份只要還有今天的場次就照樣拿來數
  const nearD = near || servedStale<TwData>("tw-near"), offD = off || servedStale<OfficialData>("official"), atD = at || servedStale<AtData>("at-data");
  if (!nearD && !offD && !atD) return null;
  const bySlug: Record<string, string> = {};
  for (const m of list) for (const t of [m.title, m.slug.replace(CHAIN_SLUG, ""), ...(m.alts || [])]) { bySlug[normTitle(t)] = m.slug; bySlug[communityKey(t)] = m.slug; bySlug[plainTitle(t)] = m.slug; }
  const sets: Record<string, Record<string, 1>> = {};
  const extras: Record<string, Record<string, 1>> = {}; // 其中不是場次通的影城（官網來源、只有開眼有的戲院）：場次通片單上的間數不含這些
  const offs: Record<string, Record<string, 1>> = {}; // 其中官網來源、只有開眼有的（不含秀泰、國賓：那些電影頁的場次資料裡已經補進去了）
  const add = (title: string, cinema: string, extra = false, off = false) => { const slug = bySlug[normTitle(title)] || bySlug[communityKey(title)] || bySlug[plainTitle(title)]; if (slug) { (sets[slug] ||= {})[cinema] = 1; if (extra) (extras[slug] ||= {})[cinema] = 1; if (off) (offs[slug] ||= {})[cinema] = 1; } };
  if (nearD) for (const id of Object.keys(nearD.days)) for (const m of (nearD.days[id][today] || { movies: [] }).movies || []) if (m.versions && m.versions.length) add(m.title, id);
  // 秀泰、國賓官網：場次通那一頁沒列到這間（伺服器資料裡有這間影城、但它今天的片單沒有這部片）才算「場次通以外」的
  if (chain) for (const id of Object.keys(chain)) for (const m of ((chain[id].schedules || {})[today] || [])) {
    const slug = bySlug[normTitle(m.title)] || bySlug[communityKey(m.title)] || bySlug[plainTitle(m.title)];
    add(m.title, id, !!slug && !!nearD && !!nearD.days[id] && !(sets[slug] && sets[slug][id]));
  }
  if (offD) for (const id of Object.keys(offD.cinemas)) for (const m of ((offD.cinemas[id].schedules || {})[today] || [])) {
    const rec = offD.ident && offD.ident[`${m.title}|${m.runtime || 0}`]; // 官網的片名換成 App 裡用的那一個（誠品把英文接在中文後面）
    const tw = rec && rec.t ? undefined : findListedMovie(list, m.title, m.runtime || 0);
    add(rec && rec.t ? rec.t : tw ? tw.title : m.title, id, true, true);
  }
  // 開眼那一份裡也有幫威秀補頂級影廳、給樂聲備用的資料（這幾間已經在別的來源算過了）：只算「只有開眼有」的那些戲院
  if (atD && atD.days) {
    const atOnly: Record<string, 1> = {};
    for (const c of await loadCinemas().catch(() => [] as Cinema[])) if (c.source === "at") atOnly[c.id] = 1;
    for (const id of Object.keys(atD.days)) if (atOnly["at-" + id]) for (const m of ((atD.days[id][today] || { movies: [] }).movies || [])) add(m.title, "at-" + id, true, true);
  }
  const out: Record<string, { all: number; extra: number; off: number }> = {};
  for (const slug of Object.keys(sets)) out[slug] = { all: Object.keys(sets[slug]).length, extra: Object.keys(extras[slug] || {}).length, off: Object.keys(offs[slug] || {}).length };
  return out;
}
// 場次資料（上映中片單、各影城與各部片的場次）只記在這次使用的記憶體裡。網頁 App 放在背景好幾個小時、隔天再切回來時還是同一次使用，
// 不清掉的話清單會停在當時的樣子（收藏清單寫 12 間影城、點進電影頁重讀卻是 14 間）。超過 20 分鐘或換日就整批丟掉重讀
let showtimesAt = Date.now(), showtimesDay = "";
/** 場次資料太舊（超過 maxAge 或已經換日）就丟掉，下次用到會重讀。回傳 true = 剛丟掉了 */
export function expireShowtimes(maxAge = 20 * 60e3): boolean {
  const day = todayTPE();
  if (!showtimesDay) showtimesDay = day;
  if (Date.now() - showtimesAt < maxAge && day === showtimesDay) return false;
  showtimesAt = Date.now(); showtimesDay = day;
  moviesCache = null;
  for (const c of [twDayCache, atDayCache, multiCache, movieDayCache, mergedDayCache, chainDayCache, servedMem, offForMem] as Record<string, unknown>[]) for (const k of Object.keys(c)) delete c[k];
  atDataMem = null; extraSchedMem = null; filmIxMem = null;
  return true;
}
/** 電影頁算出「今天全台幾間影城在演」（沒有篩選、資料都讀齊了）：記回片單，清單、收藏上的間數就跟電影頁一樣 */
export function noteCinemaCount(slug: string, n: number): void {
  const m = (moviesCache || []).find((x) => x.slug === slug);
  if (m && n > 0 && !m.comingSoon) m.cinemaCount = n;
}
export async function loadMovies(): Promise<TwMovie[]> {
  expireShowtimes();
  if (!moviesCache) {
    const list = await fillRuntimes(await parse<TwMovie[]>("parseTwMovies", await getText(TW + "/movies/")));
    // 場次通的「即將上映」其實是「今天沒有場次、之後幾天才有」：已經上映過的片（只是今天剛好沒排）也在裡面。
    // 用伺服器查好的上映日期分開：上映日已過的歸回上映中（標「今天沒有場次」），其餘才是真的即將上映
    const meta = await loadMeta().catch(() => null);
    const today = todayTPE();
    for (const m of list) {
      const e = meta && (meta.movies[normTitle(m.title)] || meta.movies[normTitle(baseTitle(m.title))]);
      if (e?.rd) m.release = e.rd;
      if (e?.r?.imdb?.score) {
        m.score = e.r.imdb.score;
        m.scoreFew = (e.r.imdb.votes || 0) < 500;
      }
      if (e?.r?.tomato && typeof e.r.tomato.score === "number") { m.tomato = e.r.tomato.score; m.tomatoCert = !!e.r.tomato.certified; }
      if (e?.r?.popcorn && typeof e.r.popcorn.score === "number") { m.popcorn = e.r.popcorn.score; m.popcornCert = !!e.r.popcorn.certified; }
      if (m.comingSoon && m.release && m.release <= today) {
        m.comingSoon = false;
        m.noShowToday = true;
      }
    }
    const merged = mergeSameMovies(list);
    // 秀泰官網已經開賣、場次通還沒有頁面的片也放進來（最多等 1.5 秒，等不到這次就先不放）
    const chain = await Promise.race([chainAll(), delay(1500).then(() => null)]).catch(() => null);
    if (chain) {
      const known: Record<string, boolean> = {};
      for (const m of merged) for (const t of [m.title, m.slug, ...(m.alts || [])]) { known[normTitle(t)] = true; known[looseTitle(t)] = true; known[plainTitle(t)] = true; }
      // 這些片場次通的片單上沒有，只在少數戲院演：標出是哪裡（一間就寫戲院名稱，幾間就寫間數），清單上才看得出來
      const names: Record<string, string> = {};
      for (const c of await loadCinemas().catch(() => [] as Cinema[])) names[c.id] = c.name;
      const extraIds: Record<string, boolean> = {};
      for (const id of Object.keys(await extraSchedules().catch(() => ({} as Record<string, MultiDay>)))) extraIds[id] = true;
      for (const m of chainOnlyMovies(chain, known, today)) {
        const e = meta && (meta.movies[normTitle(m.title)] || meta.movies[normTitle(baseTitle(m.title))]);
        if (e?.rd && !m.release) m.release = e.rd;
        const at = m.onlyAt || [];
        // 只標「全部都在官網來源／開眼戲院」的片。秀泰、國賓官網先開賣的（預售的大片、演唱會）照原本的方式當即將上映，不標
        if (at.length && at.every((id) => extraIds[id])) {
          m.only = at.length === 1 && names[at[0]] ? `僅${names[at[0]].replace(/（.*）$/, "")}` : `僅 ${at.length} 間戲院`;
          // 這種片不是「還沒上映」，是排在特定幾天放映：歸在上映中，今天沒排就標下一場的日期
          m.noShowToday = !!m.comingSoon;
          m.comingSoon = false;
        }
        merged.push(m);
      }
    }
    // 「幾間影城」要跟電影頁一樣：電影頁 = 場次通那一頁列的全部影城＋官網來源的戲院＋只有開眼有的戲院。
    // 伺服器抓好的場次通資料只有一部分影城（五十幾間），單用它會少算（黑球：清單 12 間、電影頁 14 間）。
    // 所以取大的：伺服器資料算出來的，或「場次通片單上的間數（它自己全部的影城）＋不在場次通的那幾間」
    const counts = await todayCinemaCounts(merged, chain).catch(() => null);
    // 同一部片在場次通分成好幾頁的：各頁的間數會重複算到同一間影城，用最多的那一頁當底
    const twCount = (m: TwMovie): number => { const alts = altSlugs[m.slug] || []; return alts.length ? Math.max(0, ...[m.slug, ...alts].map((sl) => (list.find((x) => x.slug === sl) || { cinemaCount: 0 }).cinemaCount || 0)) : m.cinemaCount || 0; };
    if (counts) for (const m of merged) if (!m.comingSoon && counts[m.slug]) m.cinemaCount = Math.max(counts[m.slug].all, twCount(m) + counts[m.slug].extra);
    // 分成好幾頁的片（神隱少女：一般版、紀念版…）：各頁的影城有的重複、有的不重複，片單上的數字算不準（清單 72 間、電影頁 77 間）。
    // 這種片不多：在背景把電影頁今天那一份讀來數（跟電影頁同一份資料），數好就更新，不讓清單等
    const later: (() => Promise<unknown>)[] = []; // 等片單記好再開始（電影頁那一份會回頭查片單）
    if (counts) for (const m of merged) if (!m.comingSoon && (altSlugs[m.slug] || []).length) {
      const c = counts[m.slug] || { all: 0, extra: 0, off: 0 };
      later.push(() => movieDay(m.slug, undefined).then((d) => { if (d.date === today && moviesCache && moviesCache.indexOf(m) >= 0) m.cinemaCount = Math.max(m.cinemaCount || 0, new Set(d.cinemas.map((x) => x.id)).size + c.off); }).catch(() => undefined));
    }
    const soon = merged.filter((m) => m.comingSoon).sort((a, b) => (a.release || "9999").localeCompare(b.release || "9999")); // 快上映的排前面
    moviesCache = [...merged.filter((m) => !m.comingSoon && !m.noShowToday), ...merged.filter((m) => m.noShowToday), ...soon];
    if (later.length) await Promise.race([Promise.all(later.map((f) => f())), delay(1200)]); // 通常幾百毫秒就好；慢的話不等，數好自己會更新
  }
  return moviesCache;
}
/** 場次通電影頁上的上映日期（YYYY-MM-DD，沒有回傳空字串）。一部片一個請求，只給伺服器排程用 */
export async function twReleaseDate(slug: string): Promise<string> {
  const r = await get(`${TW}/movies/${encodeURIComponent(slug).replace(/%3A/gi, ":")}/`);
  if (!r.ok) throw new Error("no page");
  return (r.body.match(/"datePublished":"(\d{4}-\d{2}-\d{2})/) || [])[1] || "";
}
/** 上映日期的顯示文字：「2026/08/07 上映」（沒有日期回傳空字串） */
export function releaseLabel(d?: string | null): string {
  return d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(0, 10).replace(/-/g, "/")} 上映` : "";
}
/** 已經讀過的資料裡這部片的上映日期（電影清單、票房排行；都沒有回傳空字串）。不另外上網查 */
export function releaseOf(title: string): string {
  const k = normTitle(title), b = normTitle(baseTitle(title));
  const m = (moviesCache || []).find((x) => normTitle(x.title) === k) || (moviesCache || []).find((x) => normTitle(baseTitle(x.title)) === b);
  if (m?.release) return m.release;
  const ck = communityKey(title);
  return (boxData?.list.find((x) => communityKey(x.name) === ck)?.release || "").slice(0, 10);
}
/** 票房排行每一列的兩行說明：第一行金額，第二行上映日期與戲院數 */
/** past = 看的是過去某一週的排行：金額是「當週」，累計是到那一週為止 */
export function boxOfficeLines(x: BoxOfficeItem, by: BoxSort = "week", past = false): [string, string] {
  const week = x.week !== null && !x.since ? `${past ? "當週" : "本週"} ${money(x.week)}` : "";
  const total = `累計 ${money(x.total)}`;
  return [
    // 排的是哪一種，就把那個數字放前面
    by === "year" ? total : by === "total" ? [total, week].filter(Boolean).join("｜") : x.since ? `上映至${past ? "當時" : "今"} ${money(x.total)}` : [week, total].filter(Boolean).join("｜"),
    // 年度排行混著已經下檔的片：還在上映的標出來
    [by === "year" && x.showing ? "上映中" : "", boxMainCountry(x.country), releaseLabel(x.release), x.theaters ? `${x.theaters} 間戲院` : ""].filter(Boolean).join("｜"),
  ];
}
/** 票房排行的三種排法。week、total 排的都是「上映中」的片（這一週還有賣出票的）：week 依這一週的票房、total 依上映以來的累計；
 *  year = 年度總排行，今年上映的片依累計排，已經下檔的也算 */
export type BoxSort = "week" | "total" | "year";
/** 這份資料可以用的排法與按鈕上的字（還沒有週票房、或舊資料沒有年度排行時，選項會少） */
export function boxSorts(b: BoxOffice): { id: BoxSort; label: string }[] {
  const out: { id: BoxSort; label: string }[] = [{ id: "week", label: b.mode === "week" ? "本週" : "近期" }];
  if (b.mode === "week") out.push({ id: "total", label: "累計" });
  if (boxYears(b).length) out.push({ id: "year", label: "年度" });
  return out;
}
/** 年度排行有哪幾年可以選（新的在前） */
export function boxYears(b: BoxOffice): string[] {
  const ys = Object.keys(b.years || {}).filter((y) => (b.years![y] || []).length);
  if (!ys.length && b.year && b.year.length) ys.push(b.end.slice(0, 4)); // 舊資料只有今年
  return ys.sort().reverse();
}
/** 實際採用的年份：選的裡面有效的；都沒有就用最新的一年 */
export function boxYearsPicked(b: BoxOffice, years?: string[]): string[] {
  const all = boxYears(b);
  const picked = (years || []).filter((y) => all.indexOf(y) >= 0).sort();
  return picked.length ? picked : all.slice(0, 1);
}
const yearText = (ys: string[]) => (ys.length === 1 ? ys[0] : ys.every((y, i) => !i || Number(y) === Number(ys[i - 1]) + 1) ? `${ys[0]}–${ys[ys.length - 1]}` : ys.join("、"));
/** 依排法排好、重新編名次的清單。年度可以複選好幾年：合在一起依累計票房重排 */
export function boxOfficeBy(b: BoxOffice, by: BoxSort, years?: string[], week?: string): BoxOfficeItem[] {
  if (by === "week") {
    const w = boxWeekPicked(b, week);
    return w.past ? (b.weekLists && b.weekLists[w.id]) || [] : b.list; // 過去的週次（要先用 loadBoxOfficeWeeks 讀進來）
  }
  if (by === "year") {
    const ys = boxYearsPicked(b, years);
    const of = (y: string) => (b.years && b.years[y]) || (y === b.end.slice(0, 4) ? b.year || [] : []);
    if (ys.length === 1) return of(ys[0]);
    return ys.flatMap(of).sort((x, y) => y.total - x.total).map((x, i) => ({ ...x, rank: i + 1 }));
  }
  if (by !== "total") return b.list;
  return b.list.slice().sort((x, y) => y.total - x.total).map((x, i) => ({ ...x, rank: i + 1 }));
}
// 官方的國別欄位是各片商自己填的，寫法很亂：合拍片寫成「中國大陸/香港」「中華民國##中華民國」，同一國有「中國大陸／大陸／中國」「澳洲／澳大利亞／Australia」幾種寫法。
// 篩選用的是「主要出品國」：取第一個，再把同一國的不同寫法併在一起（個別資訊那一頁仍然照官方原文顯示）
const COUNTRY_ALIAS: Record<string, string> = { 中國大陸: "中國", 大陸: "中國", 中華民國: "台灣", 臺灣: "台灣", 南韓: "韓國", 澳大利亞: "澳洲", Australia: "澳洲", France: "法國", 美: "美國", 法: "法國", 日: "日本", 德: "德國", 北馬其頓: "馬其頓" };
export function boxMainCountry(country: string): string {
  const first = String(country || "").split(/##|[\/、,，;；]/)[0].trim();
  return COUNTRY_ALIAS[first] || first;
}
/** 國別的完整寫法（合拍片每一國都列）：同樣把寫法統一（官方的「中華民國」顯示成「台灣」），重複的只留一個 */
export function boxCountryText(country: string): string {
  const parts = String(country || "").split(/##|[\/、,，;；]/).map((c) => c.trim()).filter(Boolean).map((c) => COUNTRY_ALIAS[c] || c);
  return parts.filter((c, i) => parts.indexOf(c) === i).join("、");
}
/** 「出品國別」篩選底下的說明：排行是台灣的票房，國別只是把某國出品的片篩出來 */
export const BOX_COUNTRY_NOTE = "全台灣票房，只篩選出品國，可複選。";
/** 排行標題後面接的發行商篩選說明：「｜華納兄弟發行」（沒篩選是空字串；超過兩家就寫「等 N 家」） */
export const issuerTag = (picked: string[]): string => (!picked.length ? "" : `｜${picked.length > 2 ? `${picked[0]} 等 ${picked.length} 家` : picked.join("、")}發行`);
/** 排行標題後面接的篩選說明：「｜日本出品」「｜日本、美國出品」（沒篩選是空字串；超過三個就寫「等 N 國」） */
export const boxCountryTag = (picked: string[]): string =>
  !picked.length ? "" : `｜${picked.length > 3 ? `${picked.slice(0, 2).join("、")} 等 ${picked.length} 國` : picked.join("、")}出品`;
/** 使用者選的國別裡，這份排行實際有的那些（換了排法、年份後，原本選的可能不在裡面） */
export const boxCountriesPicked = (options: { id: string }[], picked: string[]): string[] => options.map((c) => c.id).filter((id) => picked.indexOf(id) >= 0);
/** 這份排行裡有哪些國別（主要出品國）、各幾部（多的在前），給「國別」篩選用 */
export function boxCountries(list: BoxOfficeItem[]): { id: string; count: number }[] {
  const n: Record<string, number> = {};
  for (const x of list) { const c = boxMainCountry(x.country); if (c) n[c] = (n[c] || 0) + 1; }
  return Object.keys(n).map((id) => ({ id, count: n[id] })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}
/** 只留選中的那幾個國別的片（可以複選），名次在篩出來的片裡重排；沒選 = 全部 */
export function boxByCountry(list: BoxOfficeItem[], picked: string[]): BoxOfficeItem[] {
  if (!picked.length) return list;
  return list.filter((x) => picked.indexOf(boxMainCountry(x.country)) >= 0).map((x, i) => ({ ...x, rank: i + 1 }));
}
/** 發行商篩選用的名字：多家聯合發行取第一家；「股份有限公司」「台灣分公司」這些字尾拿掉，按鈕上才放得下 */
export function boxMainIssuer(issue?: string): string {
  const first = String(issue || "").split(/[、,，\/]/)[0].trim();
  return first.replace(/(?:美商|香港商|英屬[^商]*商|新加坡商|日商)/g, "").replace(/(?:股份)?有限公司.*$/, "").replace(/台灣分公司$/, "").trim() || first;
}
/** 這份清單裡有哪些發行商、各幾部（多的在前） */
export function boxIssuers(list: BoxOfficeItem[]): { id: string; count: number }[] {
  const n: Record<string, number> = {};
  for (const x of list) { const c = boxMainIssuer(x.issue); if (c) n[c] = (n[c] || 0) + 1; }
  return Object.keys(n).map((id) => ({ id, count: n[id] })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}
/** 收藏的發行商最近幾天（預設 30 天）上映的片：發行商 → 那幾部（新的在前）。
 *  發行商的資料只有官方票房統計有，官方又慢一到兩週，所以這個不拿來發通知，只在畫面上標「近期新片」 */
export function issuerRecent(b: BoxOffice | null, ids: string[], days = 30): Record<string, BoxOfficeItem[]> {
  const out: Record<string, BoxOfficeItem[]> = {};
  for (const id of ids) out[id] = [];
  if (!b || !b.years || !ids.length) return out;
  const since = addDays(todayTPE(), -days);
  for (const y of Object.keys(b.years).sort().reverse().slice(0, 2)) {
    for (const x of b.years[y]) {
      if (!x.release || x.release < since) continue;
      const id = boxMainIssuer(x.issue);
      if (out[id]) out[id].push(x);
    }
  }
  for (const id of ids) out[id].sort((a, c) => c.release.localeCompare(a.release));
  return out;
}
/** 只留選中的那幾家發行商的片（可以複選），名次在篩出來的片裡重排；沒選 = 全部 */
export function boxByIssuer(list: BoxOfficeItem[], picked: string[]): BoxOfficeItem[] {
  if (!picked.length) return list;
  return list.filter((x) => picked.indexOf(boxMainIssuer(x.issue)) >= 0).map((x, i) => ({ ...x, rank: i + 1 }));
}
/** 票數的寫法：12,345 張 → 1.2 萬張 */
export function ticketsText(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(2).replace(/\.?0+$/, "")} 億`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(n >= 1e6 ? 0 : 1).replace(/\.0$/, "")} 萬`;
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
/** 這部片在票房資料裡的狀態：now = 上映中（這一週還有賣出票），off = 已下檔 */
/** 一部片現在的狀態，以「查不查得到場次」為主：
 *  now 上映中 = 場次通查得到場次（m 是它在場次通的那一筆）；
 *  few 少數戲院 = 查不到場次，但官方票房顯示上一個統計週還有賣出票（剛下檔，或只剩我們沒有收錄的二輪、獨立戲院在放）；
 *  off 已下檔 = 兩邊都沒有。沒有傳 m 就是「查不到場次」的情況 */
export const boxStatus = (x: BoxOfficeItem, m?: TwMovie | null): "now" | "few" | "off" => (m && !m.comingSoon ? "now" : x.showing || x.week !== null ? "few" : "off");
export const STATUS_LABEL: Record<string, string> = { now: "上映中", few: "少數戲院", off: "已下檔", soon: "即將上映" };
export const BOXOFFICE_INFO_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/main/dist/boxoffice-info-";
export interface BoxInfo { issue: string; produce: string; tickets: number }
const boxInfoMem: Record<string, Promise<Record<string, [string, string, number]>>> = {};
/** 一部片的個別資訊（發行、出品、累計票數）：依上映年份分檔，點進去才下載（這次執行內每個年份只讀一次）。讀不到回傳 null */
export async function boxInfo(x: { name: string; release: string }): Promise<BoxInfo | null> {
  const y = (x.release || "").slice(0, 4);
  if (!/^20\d\d$/.test(y)) return null;
  const all = await (boxInfoMem[y] ||= (async () => {
    const r = await platform().fetchText(`${BOXOFFICE_INFO_URL}${y}.json?t=${Math.floor(Date.now() / 3600e3)}`, { accept: "application/json" });
    const d = r.status === 200 ? JSON.parse(r.body) : null;
    return (d && d.info) || {};
  })().catch(() => { delete boxInfoMem[y]; return {}; }));
  const v = all[x.name + "|" + x.release];
  return v ? { issue: v[0] || "", produce: v[1] || "", tickets: Number(v[2]) || 0 } : null;
}
/** 上映中的片在票房資料裡的那一筆，連同發行、出品、票數（電影頁的「票房資訊」用）；票房資料還沒列入回傳 null */
export async function boxInfoBy(title: string): Promise<{ x: BoxOfficeItem; info: BoxInfo | null } | null> {
  const b = await loadBoxOffice().catch(() => null);
  const k = communityKey(title);
  const x = b ? b.list.find((i) => communityKey(i.name) === k) : null;
  if (!x) return null;
  // 判斷重映要用的兩份大檔（各年票房、首映年）不在這裡等：會讓每次進電影頁都卡一下。要用的時候由畫面另外讀（rerunDataReady），讀好再補上
  return { x, info: await boxInfo(x).catch(() => null) };
}
// ── 重映 ──
// 官方票房資料把每一次重映都算成新的一筆：有自己的上映日期，累計票房也只算那一次重映，不含首輪。
// 所以同一部片會有好幾筆，重映那一筆的「累計票房」看起來會少得不合理。這裡找出它更早的那一筆（首輪），畫面上標「重映」並把首輪的數字一起列出來。
let boxFullLatest: BoxOffice | null = null; // 最近一次讀到的完整票房資料（2016 年至今各年）
let yearRatingsLatest: YearRatings | null = null; // 最近一次讀到的年度評分總表（裡面有每部片的首映年）
const rerunIndex = new WeakMap<object, Record<string, BoxOfficeItem[]>>();
/** 片名本身就寫明是重映的（首輪在 2016 年以前、資料裡找不到首輪時靠這個）。「莎翁經典劇集」這種是另一部作品，不算 */
export const rerunByName = (name: string): boolean => /重映|修復|週年|周年|[紀記]念版|數位經典|經典劇場|特別版/.test(name || "");
const plainName = (s: string) => String(s || "").toLowerCase().replace(/[\s:：．.。・·,，、!！?？'"「」《》\-—_]/g, "");
/** 兩筆是不是同一部片的不同次上映。要嚴一點，免得把同名的不同作品湊在一起：
 *  出品國別要一樣、上映日差三百天以上，而且片名（不看標點）完全相同，
 *  或其中一筆的片名寫了重映字樣、去掉之後跟另一筆（片名沒有括號註記的）相同 */
function sameFilmRuns(a: BoxOfficeItem, c: BoxOfficeItem): boolean {
  if (!a.release || !c.release || Math.abs(Date.parse(a.release) - Date.parse(c.release)) <= 300 * 86400e3) return false;
  if (a.country && c.country && boxMainCountry(a.country) !== boxMainCountry(c.country)) return false;
  if (plainName(a.name) === plainName(c.name)) return true;
  const plainOf = (x: BoxOfficeItem) => !/[（(［\[]/.test(x.name) && !rerunByName(x.name);
  return (rerunByName(a.name) && plainOf(c)) || (rerunByName(c.name) && plainOf(a));
}
/** 這部片在資料裡的每一次上映（含這一筆），依上映日排；只有一次就回傳只有自己的陣列。不管從首映還是重映那一筆找，結果都一樣 */
export function boxRuns(x: BoxOfficeItem, b: BoxOffice | null = boxFullLatest): BoxOfficeItem[] {
  if (!b || !b.years || !x || !x.release) return [x];
  let idx = rerunIndex.get(b);
  if (!idx) {
    idx = {};
    for (const y of Object.keys(b.years)) for (const i of b.years[y]) { const k = communityKey(i.name); if (k && i.release) (idx[k] ||= []).push(i); }
    for (const k of Object.keys(idx)) idx[k].sort((p, q) => p.release.localeCompare(q.release));
    rerunIndex.set(b, idx);
  }
  const same = (p: BoxOfficeItem, q: BoxOfficeItem) => p.name === q.name && p.release === q.release;
  const group = idx[communityKey(x.name)] || [];
  // 從這一筆出發，把「同一部片」的一筆一筆接進來（首映 ↔ 特別版 ↔ 重映 不一定兩兩都對得上，所以用接龍的）
  const runs: BoxOfficeItem[] = [group.find((i) => same(i, x)) || x];
  for (let grew = true; grew; ) {
    grew = false;
    for (const i of group) if (!runs.some((r) => same(r, i)) && runs.some((r) => sameFilmRuns(r, i))) { runs.push(i); grew = true; }
  }
  return runs.sort((p, q) => p.release.localeCompare(q.release));
}
/** 這一筆的首輪：同一部片更早的那一次上映裡最早的一筆；沒有就是 null */
export function boxFirstRun(x: BoxOfficeItem, b: BoxOffice | null = boxFullLatest): BoxOfficeItem | null {
  const first = boxRuns(x, b)[0];
  return first && first.release < x.release && !(first.name === x.name && first.release === x.release) ? first : null;
}
/** 這一筆之後有沒有再上映（首映那一筆在清單上標「首映」用，跟重映那一筆分得開） */
export const boxHasLaterRun = (x: BoxOfficeItem, b: BoxOffice | null = boxFullLatest): boolean => boxRuns(x, b).some((r) => r.release > x.release);
/** 這部片本來的名字：歷次上映裡最短的那個片名（「屍速列車 特別版」「沙丘_經典重映」這些加了字的不算） */
export function boxRunsName(x: BoxOfficeItem): string {
  return boxRuns(x).map((r) => r.name).sort((a, c) => plainName(a).length - plainName(c).length)[0] || x.name;
}
/** 「歷次上映」的各列：每次上映的日期、是首映還是重映、戲院數、票房；最後一列是合計。只有一次上映就回傳空陣列 */
export function boxRunRows(x: BoxOfficeItem): { run: BoxOfficeItem | null; title: string; note: string; value: string; current: boolean }[] {
  const runs = boxRuns(x);
  if (runs.length < 2) return [];
  const base = plainName(boxRunsName(x));
  const rows: { run: BoxOfficeItem | null; title: string; note: string; value: string; current: boolean }[] = runs.map((r, i) => ({
    run: r,
    title: `${r.release.replace(/-/g, "/")}　${i > 0 || boxIsRerun(r) ? "重映" : "首映"}`,
    // 別次上映的片名跟這部片本來的名字不一樣（特別版、數位修復版…）才另外寫出來；其餘只寫戲院數
    note: [plainName(r.name) !== base && !(r.name === x.name && r.release === x.release) ? r.name : "", r.theaters ? `${r.theaters} 間戲院` : ""].filter(Boolean).join("｜"),
    value: money(r.total),
    current: r.name === x.name && r.release === x.release,
  }));
  rows.push({ run: null, title: "合計", note: `${runs.length} 次上映`, value: money(runs.reduce((n, r) => n + (r.total || 0), 0)), current: false });
  return rows;
}
/** 這部片原本是哪一年的（伺服器用 TMDB 查的首映年）。比這次上映早五年以上才回傳：
 *  首輪在 2016 年以前、片名又沒寫「重映」的老片（《魔戒三部曲：王者再臨》2003 年的片、2021 年重映）靠這個認出來。
 *  差不到五年的不算，因為外國片晚一兩年才在台灣上映很常見 */
export function boxOrigYear(x: BoxOfficeItem): number {
  const r = yearRatingsLatest && x && x.release ? yearRatingsLatest.ratings[yearRatingKey(x.name, x.release)] : null;
  const y = r && r.y ? r.y : 0, shown = Number(String(x.release || "").slice(0, 4)) || 0;
  return y && shown && shown - y >= 5 ? y : 0;
}
/** 這一筆是不是重映（資料裡找得到先前上映的那一筆、片名自己寫了重映，或這部片比這次上映早了五年以上） */
export const boxIsRerun = (x: BoxOfficeItem, b: BoxOffice | null = boxFullLatest): boolean => !!boxFirstRun(x, b) || rerunByName(x.name) || !!boxOrigYear(x);
/** 判斷重映要用的兩份資料（各年的票房、每部片的首映年）有沒有讀好；還沒有就去讀。回傳讀好的時候 */
export function rerunDataReady(): Promise<unknown> | null {
  if (boxFullLatest && yearRatingsLatest) return null;
  return Promise.all([loadBoxOfficeFull().catch(() => null), loadYearRatings().catch(() => null)]);
}
/** 票房頁「個別資訊」的各列：[標題, 內容]。跟官方網站列的欄位一樣（國別、發行、出品、上映日期、上映院數、累計票數、累計金額），沒有的不列 */
export function boxInfoRows(x: BoxOfficeItem, info: BoxInfo | null): [string, string][] {
  const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const rows: [string, string][] = [];
  if (x.country) rows.push(["出品國別", boxCountryText(x.country)]);
  if ((info && info.issue) || x.issue) rows.push(["發行", (info && info.issue) || x.issue || ""]);
  if (info && info.produce) rows.push(["出品", info.produce]);
  rows.push(["上映日期", x.release.replace(/-/g, "/")]);
  // 上映類型：重映（認得出來的都標）；首映只有在伺服器查到這部片的年份、確定不是老片時才寫，查不到的不亂標
  {
    const first0 = boxFirstRun(x), orig0 = boxOrigYear(x), rec = yearRatingsLatest ? yearRatingsLatest.ratings[yearRatingKey(x.name, x.release)] : null;
    if (first0) rows.push(["上映類型", `重映（${first0.release.slice(0, 4)} 年上映過）`]);
    else if (orig0) rows.push(["上映類型", `重映（${orig0} 年的片）`]);
    else if (rerunByName(x.name)) rows.push(["上映類型", "重映"]);
    else if (rec && rec.y) rows.push(["上映類型", "首映"]);
  }
  if (x.theaters) rows.push(["上映戲院", `${x.theaters} 間`]);
  if (x.week !== null && !x.since) rows.push(["本週票房", money(x.week)]);
  // 重映的片：官方的累計只算這一次重映，寫清楚，並把首輪的票房列在下面（資料從 2016 年開始，更早的首輪沒有數字）
  const first = boxFirstRun(x), orig = boxOrigYear(x), rerun = !!first || rerunByName(x.name) || !!orig;
  rows.push([rerun ? "這次重映累計" : "累計票房", `${money(x.total)}（${num(x.total)} 元）`]);
  if (first) { /* 先前每一次上映的票房列在下面的「歷次上映」 */ }
  else if (rerun) rows.push(["先前上映票房", `${orig ? `${orig} 年的片；` : ""}官方資料從 2016 年開始，沒有更早的紀錄`]);
  const tickets = (info && info.tickets) || x.tickets || 0;
  if (tickets) {
    rows.push(["累計票數", `${num(tickets)} 張`]);
    rows.push(["平均票價", `${num(x.total / tickets)} 元`]);
  }
  return rows;
}
/** 排行的標題：「上映中｜11/9–11/15 週票房」「上映中｜累計票房（截至 11/15）」「2025–2026 年度總排行（截至 11/15）」 */
export function boxOfficeTitle(b: BoxOffice, by: BoxSort, years?: string[], week?: string): string {
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  if (by === "week" && boxWeekPicked(b, week).past) {
    const o = boxWeekOptions(b).find((x) => x.id === week);
    return `${o ? o.label : ""} 週票房（${o ? o.note : "過去"}）`; // 過去的週次不標「上映中」：那時候的片現在可能已經下檔
  }
  if (by === "year") return `${yearText(boxYearsPicked(b, years))} 年度總排行（截至 ${md(b.end)}）`;
  if (by === "total") return `上映中｜累計票房（截至 ${md(b.end)}）`;
  return b.mode === "week" ? `上映中｜${md(b.start)}–${md(b.end)} 週票房` : boxOfficeLabel(b);
}
/** 年度排行一次顯示幾列（一年有六百部左右，全選是好幾千部：分批顯示，底下放「顯示更多」） */
export const BOX_PAGE = 100;
/** 排行下方的說明 */
export function boxOfficeFooter(b: BoxOffice, by: BoxSort, years?: string[], week?: string): string {
  const src = `這是全台灣戲院的票房。資料來源：${b.source}。官方每週更新一次。`;
  if (by === "week" && boxWeekPicked(b, week).past)
    return `這是那一週的排行：「當週」是那七天的票房，「累計」算到那一週為止。那時候上映的片，現在可能已經下檔。標「上映至當時」的是官方那一週才第一次列入的新片，數字是上映以來的累計。${src}`;
  if (by === "year") {
    const ys = boxYearsPicked(b, years);
    return `${yearText(ys)} 年上映、有票房紀錄的電影依累計票房排序；已經下檔的也在裡面，標「上映中」的是這一週還有賣出票的。年度依上映日期歸屬，票房是上映以來的累計。一次顯示 100 部，舊片的海報會慢慢補上，找不到的用預設海報。${src}`;
  }
  const scope = `只排上映中的電影：這一週有賣出票的共 ${b.list.length} 部，已經下檔的不在裡面（看「年度」）。`;
  return by === "total" ? `${scope}${src}` : `${scope}${boxOfficeNote(b)}${src}`;
}
// ───────────────────────── 「電影」清單：上映中與票房排行合成一份 ─────────────────────────
// 以前「上映中」和「票房排行」是兩個分頁，其實是同一批片、只是排法不同。現在合成一份：
// 範圍選「上映中」（預設）或「年度」（含已下檔）；上映中可以依本週票房、累計票房、上映日期、評分、影城數排。
// 依票房排的時候，還在上映但沒進榜的片接在榜單後面（rest），所以上映中的片不會漏。
/** 依評分排時可以選的評分來源 */
export const RATE_SOURCES = [{ id: "imdb", label: "IMDb" }, { id: "tomato", label: "番茄指數（影評）" }, { id: "popcorn", label: "爆米花指數（觀眾）" }, { id: "community", label: "片刻評分（本 App）" }];
/** 片刻評分至少要幾個人評過才列入排序（還擋得住「一個人打 10 分就衝第一」；人變多後可以再往上調） */
export const COMMUNITY_MIN = 3;
export type MovieScope = "now" | "year";
export type MovieSort = "week" | "total" | "date" | "rating" | "cinemas" | "tickets" | "price";
/** 清單的一列：x = 票房資料（沒進榜是 null），m = 場次通的電影（已下檔是 null） */
export interface MovieEntry { key: string; rank: number | null; name: string; x: BoxOfficeItem | null; m: TwMovie | null; lines: [string, string]; light: boolean; hi?: EntryHi; status?: "now" | "few" | "off" /* 上映中（綠）／已下檔（紅）的標籤；不用標的沒有 */ }
/** 每一列右邊的重點欄：目前排序依據的那個數字（評分、日期、影城數、票房），大字顯示；說明行就不再重複寫它。
 *  tier 是評分的顏色等級（good 綠／mid 黃／bad 紅），沒有這項資料是 none（灰色的「–」）；note 是底下的小字 */
export interface EntryHi { kind: "imdb" | "tomato" | "popcorn" | "community" | "date" | "cinemas" | "money" | "tickets" | "price"; text: string; tier: "good" | "mid" | "bad" | "none"; note?: string }
export interface MovieBoard {
  scope: MovieScope; scopes: { id: MovieScope; label: string; sub: string }[];
  sort: MovieSort; sorts: { id: MovieSort; label: string }[]; // 範圍是年度時 sorts 是空的（年度只依累計票房排）
  // 畫面上範圍和排序併成一排：上映中的幾種排法，最後一項是「年度排行」（含已下檔）
  order: string; orders: { id: string; label: string }[];
  weekSummary: string; countrySummary: string; yearSummary: string; // 收合起來時那一行顯示的字
  statusSel?: string; statusPicks?: { id: string; label: string; count: number }[]; // 歷年電影：只看上映中／已下檔
  issuers: { id: string; count: number }[]; selIssuers: string[]; issuerSummary: string; // 發行商篩選（可以複選）
  asc: boolean; dirs: { id: string; label: string }[]; // 方向：desc（預設：高到低、新到舊、多到少）／asc；字跟著排法換
  rate: string; rates: { id: string; label: string }[]; rateSummary: string; // 依評分排時用哪一種評分（不是依評分排時 rates 是空的）
  rangeSummary: string; // 「範圍」那一列顯示的字：「上映中」或「2026 年上映」
  fewLast: boolean; fewOption: boolean; // IMDb 評分人數少的片要不要排在後面（預設要）；fewOption = 畫面上要不要出現這個選項（只有依 IMDb 排時）
  years: string[]; selYears: string[];
  boxEnd: string; boxRange: string; // 最新一週票房的結束日與日期區間（沒有週票房時是空的）：用來提醒「新的一週出爐了」
  weeks: { id: string; label: string; note: string }[]; selWeek: string; // 只有依本週票房排時才有週次可選
  countries: { id: string; count: number }[]; selCountries: string[]; everyone: number;
  genres: { id: string; count: number }[]; selGenres: string[]; genreSummary: string; // 類別篩選（可以複選；資料來自 TMDB，還在慢慢補）
  entries: MovieEntry[]; rest: MovieEntry[]; // rest = 上映中但沒進榜的（只有依票房排、沒篩國別、看最新一週時才有）
  title: string; footer: string; restTitle: string; restFooter: string;
  paged: boolean; // 年度：列數很多，畫面要分批顯示
}
/** 這個範圍、排法要讀哪一份票房資料（年度的其他年份、過去的週次各是另一個檔，用到才下載） */
export function loadBoxFor(scope: string, sort: string, week: string): Promise<BoxOffice> {
  return scope === "year" ? loadBoxOfficeFull() : sort === "week" && week ? loadBoxOfficeWeeks() : loadBoxOffice();
}
const mdOf = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
/** 把票房和場次通的清單合成畫面要的樣子。b 是 null（票房讀不到）時只剩不靠票房的排法 */
export function movieBoard(b: BoxOffice | null, movies: TwMovie[], opt: { scope?: string; sort?: string; years?: string[]; week?: string; countries?: string[]; genres?: string[]; query?: string; asc?: boolean; rate?: string; fewLast?: boolean; issuers?: string[]; status?: string; community?: Record<string, number[]> | null; yearRatings?: YearRatings | null; meta?: MetaFile | null; genreOver?: Record<string, number[]> | null } = {}): MovieBoard {
  const yearOptions = b ? boxYears(b) : [];
  const scopes: MovieBoard["scopes"] = [{ id: "now", label: "上映中", sub: "有場次的" }];
  if (yearOptions.length) scopes.push({ id: "year", label: "年度", sub: "含已下檔" });
  const scope: MovieScope = (opt.scope === "year" || opt.sort === "year") && yearOptions.length ? "year" : "now"; // 舊版畫面把「年度排行」放在排序裡：sort 是 year 也算範圍是年度
  // 範圍是年度（那幾年上映的片，含已下檔）時的排法：票房只有累計；影城數是官方資料的「上映院數」
  const yearSorts: MovieBoard["sorts"] = [{ id: "total", label: "票房" }, { id: "date", label: "上映日期" }, { id: "rating", label: "評分" }, { id: "cinemas", label: "累計院數" }, { id: "tickets", label: "累計票數" }, { id: "price", label: "平均票價" }];
  const sortsAll: MovieBoard["sorts"] = [];
  if (b) sortsAll.push({ id: "week", label: b.mode === "week" ? "本週票房" : "近期票房" });
  if (b && b.mode === "week") sortsAll.push({ id: "total", label: "累計票房" });
  sortsAll.push({ id: "date", label: "上映日期" }, { id: "rating", label: "評分" }, { id: "cinemas", label: "影城數" });
  if (b) sortsAll.push({ id: "tickets", label: "累計票數" }, { id: "price", label: "平均票價" });
  const sort: MovieSort = scope === "year" ? (yearSorts.some((x) => x.id === opt.sort) ? (opt.sort as MovieSort) : "total") : sortsAll.some((x) => x.id === opt.sort) ? (opt.sort as MovieSort) : sortsAll[0].id;
  const k = (opt.query || "").trim().toLowerCase();
  const hit = (name: string, en?: string) => !k || `${name} ${en || ""}`.toLowerCase().includes(k);
  const match = boxMatcher(movies);
  const selYears = b ? boxYearsPicked(b, opt.years) : [];
  const wk = b ? boxWeekPicked(b, opt.week) : { id: "", past: false };
  const orders = (scope === "year" ? yearSorts : sortsAll).map((x) => ({ id: x.id as string, label: x.label })); // 排序那一排：兩種範圍各自的排法
  const yearSummary = selYears.length > 1 && selYears.length === yearOptions.length ? `全部（${yearOptions[yearOptions.length - 1]}–${yearOptions[0]}）` : selYears.join("、");
  const asc = !!opt.asc;
  const order: string = sort;
  const dirs = order === "date" ? [{ id: "desc", label: "新到舊" }, { id: "asc", label: "舊到新" }] : order === "cinemas" || order === "tickets" ? [{ id: "desc", label: "多到少" }, { id: "asc", label: "少到多" }] : [{ id: "desc", label: "高到低" }, { id: "asc", label: "低到高" }];
  const dirTag = asc ? `｜${dirs[1].label}` : ""; // 標題後面：反過來排時才標
  const rates = RATE_SOURCES;
  const rate = rates.some((r) => r.id === opt.rate) ? (opt.rate as string) : "imdb";
  const fewLast = opt.fewLast !== false;
  const rangeSummary = scope === "year" ? `${yearSummary} 年上映` : "上映中";
  const mdW = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const base = { boxEnd: scope !== "year" && b && b.mode === "week" ? b.end : "", boxRange: scope !== "year" && b && b.mode === "week" ? `${mdW(b.start)}–${mdW(b.end)}` : "", rangeSummary, fewLast, fewOption: order === "rating" && (rate === "imdb" || rate === "community"), asc, dirs, rate, rates: order === "rating" ? rates : [], rateSummary: rates.find((r) => r.id === rate)!.label, scope, scopes, sort, order, orders, years: yearOptions, selYears, weeks: [] as MovieBoard["weeks"], selWeek: wk.id, restTitle: "", restFooter: "", weekSummary: "", yearSummary };
  // 類別（TMDB）：從年度評分總表用「片名＋上映年」查。資料還在慢慢補，查不到的片就沒有類別
  const yrG = opt.yearRatings ? opt.yearRatings.ratings : null;
  const mtG = opt.meta ? opt.meta.movies : null; // 上映中那份資料（只用片名對）：現正上映／票房沒讀年度總表時靠它
  const gOf = (name: string, release?: string): string[] => {
    const ov = opt.genreOver ? opt.genreOver[communityKey(name)] : null; // 管理員核可的優先
    if (ov && ov.length && overApplies(name, release)) return genreNames(ov);
    const r = yrG ? yrG[yearRatingKey(name, release || "")] : null;
    if (r && r.g) return genreNames(r.g);
    const e = mtG ? mtG[normTitle(name)] || mtG[normTitle(baseTitle(name))] : null;
    return e && e.g ? genreNames(e.g) : [];
  };
  const gCounts = (each: string[][]): { id: string; count: number }[] => {
    const n: Record<string, number> = {}; let miss = 0;
    for (const gs of each) { if (!gs.length) miss++; for (const g of gs) n[g] = (n[g] || 0) + 1; }
    const out = Object.keys(n).sort((a, c) => n[c] - n[a]).map((id) => ({ id, count: n[id] }));
    if (miss && out.length) out.push({ id: GENRE_NONE, count: miss }); // 還查不到類別的片：排最後，方便挑出來補
    return out;
  };
  // 票房清單的一筆：官方票房的片名查不到類別時，改用對到的場次通片名再查一次。
  // 兩邊片名寫法可能不同，而電影頁（回報、管理員套用）用的是場次通的片名，只查官方片名會漏掉剛套用的類別
  const gOfBox = (x: { name: string; release?: string }): string[] => { const a = gOf(x.name, x.release); if (a.length) return a; const m = match(x.name); return m && m.title !== x.name ? gOf(m.title, x.release) : a; };
  const gPick = (opts: { id: string }[], picked?: string[]): string[] => opts.map((o) => o.id).filter((id) => (picked || []).indexOf(id) >= 0);
  const gHit = (names: string[], sel: string[]): boolean => !sel.length || (names.length ? names.some((g) => sel.indexOf(g) >= 0) : sel.indexOf(GENRE_NONE) >= 0);
  const landText = (land: string[], total: number) => (land.length ? land.join("、") : `全部（${total} 部）`);
  // 票數、平均票價（票房 ÷ 票數）：沒有票數資料的排在最後
  const priceOf = (x: BoxOfficeItem) => (x.tickets ? x.total / x.tickets : 0);
  const moneyKey = (x: BoxOfficeItem): { tier: number; v: number; hi: EntryHi } =>
    sort === "tickets" ? (x.tickets ? { tier: 1, v: x.tickets, hi: { kind: "tickets", text: ticketsText(x.tickets), tier: "none", note: "張票" } } : { tier: 0, v: 0, hi: { kind: "tickets", text: "–", tier: "none" } })
    : (x.tickets ? { tier: 1, v: priceOf(x), hi: { kind: "price", text: `${Math.round(priceOf(x))} 元`, tier: "none", note: "平均票價" } } : { tier: 0, v: 0, hi: { kind: "price", text: "–", tier: "none" } });
  const boxEntry = (x: BoxOfficeItem, by: BoxSort, past: boolean, old: boolean): MovieEntry => {
    const m = match(x.name) || null;
    const [moneyLine, info] = boxOfficeLines(x, by, past);
    // 重點欄放排序依據的那個金額；說明行只留另一個金額（沒有就把第二行往上移）
    const weekly = x.week !== null && !x.since;
    const hi: EntryHi = by === "week"
      ? (weekly ? { kind: "money", text: money(x.week as number), tier: "none", note: past ? "當週" : "本週" } : { kind: "money", text: money(x.total), tier: "none", note: past ? "上映至當時" : "上映至今" })
      : { kind: "money", text: money(x.total), tier: "none", note: "累計" };
    const other = by === "week" ? (weekly ? `累計 ${money(x.total)}` : "") : by === "total" && weekly ? `本週 ${money(x.week as number)}` : "";
    void moneyLine;
    return { key: `${x.name}|${x.release}`, rank: x.rank, name: x.name, x, m, lines: other ? [other, info] : [info, ""], light: old && !m, hi };
  };
  if (b && scope === "year") {
    // 年度：那幾年上映、有票房紀錄的片（含已下檔）。可以依累計票房、上映日期、評分、上映院數排
    const everyone = boxOfficeBy(b, "year", selYears, wk.id);
    const countries = boxCountries(everyone);
    const land = boxCountriesPicked(countries, opt.countries || []);
    const issuers = boxIssuers(everyone);
    const firm = boxCountriesPicked(issuers, opt.issuers || []);
    const poolCF = boxByIssuer(boxByCountry(everyone, land), firm); // 名次已經依累計票房排好
    const genres = gCounts(poolCF.map((x) => gOfBox(x)));
    const genSel = gPick(genres, opt.genres);
    const pool = genSel.length ? poolCF.filter((x) => gHit(gOfBox(x), genSel)) : poolCF;
    const yr = opt.yearRatings ? opt.yearRatings.ratings : {};
    const noneHi = (kind: EntryHi["kind"], note?: string): EntryHi => ({ kind, text: "–", tier: "none", ...(note ? { note } : {}) });
    // 累計院數：官方票房資料的戲院數是「上映以來累計放映過的戲院數」，但官方資料慢一到兩週（只算到 b.end 那一天）。
    // 還在上映的片，如果今天有場次的影城已經比官方的數字多（剛擴大上映、或上週只有少數戲院搶先場），就用今天的數字，
    // 這樣上映中和已下檔的片都是「放映過的戲院數」，可以放在一起比（《善男信女》：官方到 11/15 只有 1 間，現在是 22 間）
    const theatersOf = (x: BoxOfficeItem, m: TwMovie | null): number => Math.max(x.theaters || 0, m && !m.comingSoon ? m.cinemaCount || 0 : 0);
    // 上映日期：官方記的是「第一次有票房」的日期，有搶先場的片會比正式上映日早（《善男信女》官方 11/05、正式 11/20）。
    // 還在上映的片，場次通有正式上映日、而且只比官方的晚兩個月以內（同一次上映）就用它；差更多的是舊片重映，照官方的
    const dateOf = (x: BoxOfficeItem, m: TwMovie | null): string => {
      const off = (x.release || "").slice(0, 10), tw = m && !m.comingSoon ? (m.release || "").slice(0, 10) : "";
      return off && tw && tw > off && Date.parse(tw) - Date.parse(off) <= 60 * 86400e3 ? tw : off;
    };
    const keyOf = (x: BoxOfficeItem, m: TwMovie | null): { tier: number; v: number; hi: EntryHi } => {
      if (sort === "date") { const d = dateOf(x, m); return d ? { tier: 1, v: Number(d.replace(/-/g, "")) || 0, hi: { kind: "date", text: mdOf(d), tier: "none", note: d.slice(0, 4) } } : { tier: 0, v: 0, hi: noneHi("date", "日期不明") }; }
      if (sort === "cinemas") { const th = theatersOf(x, m); return th ? { tier: 1, v: th, hi: { kind: "cinemas", text: String(th), tier: "none", note: "累計院數" } } : { tier: 0, v: 0, hi: noneHi("cinemas") }; }
      if (sort === "rating") {
        if (rate === "community") {
          const ck = dataKey(x.name, x.release), c = opt.community && opt.community[ck] ? fromDist(opt.community[ck], 0) : null;
          if (!c || !c.n) return { tier: 0, v: 0, hi: noneHi("community", "還沒有人評分") };
          { const few = c.n < COMMUNITY_MIN;
            return { tier: few && fewLast ? 1 : 2, v: c.avg, hi: { kind: "community", text: c.avg.toFixed(1), tier: ratingTier("imdb", c.avg), note: few ? `${c.n} 人・未滿 ${COMMUNITY_MIN}` : `${c.n} 人` } }; }
        }
        // 伺服器慢慢查好的年度評分；還沒查到、但片還在上映的，用上映中那份的分數
        const r = yr[yearRatingKey(x.name, x.release)];
        const i = r && r.i ? { s: r.i, few: (r.v || 0) < 500 } : m && m.score ? { s: m.score, few: !!m.scoreFew } : null;
        const t = r && r.t !== undefined ? r.t : m ? m.tomato : undefined;
        const p = r && r.p !== undefined ? r.p : m ? m.popcorn : undefined;
        if (rate === "tomato") return t !== undefined ? { tier: 2, v: t, hi: { kind: "tomato", text: `${t}%`, tier: tomatoTier(t, r && r.t !== undefined ? !!r.c : !!(m && m.tomatoCert)), note: tomatoLabel(t, r && r.t !== undefined ? !!r.c : !!(m && m.tomatoCert)) } } : { tier: 0, v: 0, hi: noneHi("tomato") };
        if (rate === "popcorn") return p !== undefined ? { tier: 2, v: p, hi: { kind: "popcorn", text: `${p}%`, tier: popcornTier(p, r && r.p !== undefined ? !!r.h : !!(m && m.popcornCert)), note: popcornLabel(p, r && r.p !== undefined ? !!r.h : !!(m && m.popcornCert)) } } : { tier: 0, v: 0, hi: noneHi("popcorn") };
        return i ? { tier: i.few && fewLast ? 1 : 2, v: i.s, hi: { kind: "imdb", text: i.s.toFixed(1), tier: ratingTier("imdb", i.s), ...(i.few ? { note: "評分人數少" } : {}) } } : { tier: 0, v: 0, hi: noneHi("imdb") };
      }
      if (sort === "tickets" || sort === "price") return moneyKey(x);
      return { tier: 1, v: x.total, hi: { kind: "money", text: money(x.total), tier: "none" } }; // 歷年只有一種票房（上映以來的累計），不用另外標
    };
    const keyedAll = pool.map((x) => { const m = match(x.name) || null; return { x, m, k: keyOf(x, m), rank: sort === "total" ? x.rank : (null as number | null) }; }).filter((e) => hit(e.x.name, e.m?.en));
    // 狀態篩選：只看上映中／已下檔。各選項的部數是照其他條件篩過之後的數字
    const st = opt.status === "now" || opt.status === "few" || opt.status === "off" ? opt.status : "";
    const stOf = (s: string) => keyedAll.filter((e) => boxStatus(e.x, e.m) === s);
    const stCount = { now: stOf("now").length, few: stOf("few").length, off: stOf("off").length };
    const keyed = st ? stOf(st) : keyedAll;
    if (sort === "rating" || sort === "cinemas" || sort === "tickets" || sort === "price") keyed.slice().sort((a, c) => c.k.tier - a.k.tier || c.k.v - a.k.v).forEach((e, i) => { if (e.k.tier > 0) e.rank = i + 1; });
    keyed.sort((a, c) => c.k.tier - a.k.tier || (asc ? a.k.v - c.k.v : c.k.v - a.k.v));
    const entries = keyed.map(({ x, m, k: kk, rank }): MovieEntry => {
      const info = [boxIsRerun(x, b) ? "重映" : boxHasLaterRun(x, b) ? "首映" : "", boxMainCountry(x.country), sort === "date" ? "" : releaseLabel(dateOf(x, m)), theatersOf(x, m) && sort !== "cinemas" ? `${theatersOf(x, m)} 間戲院` : ""].filter(Boolean).join("｜");
      return { key: `${x.name}|${x.release}`, rank, name: x.name, x, m, lines: sort === "total" ? [info, ""] : [`票房 ${money(x.total)}`, info], light: !m, hi: kk.hi, status: boxStatus(x, m) };
    });
    const rateName = rates.find((r) => r.id === rate)!.label;
    const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
    const yt = yearText(selYears);
    const src = `這是全台灣戲院的票房。資料來源：${b.source}。官方每週更新一次。`;
    const cov = opt.yearRatings && opt.yearRatings.total ? `評分由伺服器慢慢建立中：全部 ${opt.yearRatings.total} 部已查 ${Object.keys(yr).length + opt.yearRatings.missed} 部，還沒查到的顯示「–」。` : "評分資料還在建立中，還沒查到的顯示「–」。";
    return {
      ...base, sorts: yearSorts, weeks: [], weekSummary: "",
      countries, selCountries: land, everyone: everyone.length, countrySummary: landText(land, everyone.length), entries, rest: [],
      issuers, selIssuers: firm, issuerSummary: landText(firm, everyone.length),
      genres, selGenres: genSel, genreSummary: landText(genSel, pool.length),
      statusSel: st, statusPicks: [{ id: "", label: "全部", count: keyedAll.length }, { id: "now", label: "上映中", count: stCount.now }, { id: "few", label: "少數戲院", count: stCount.few }, { id: "off", label: "已下檔", count: stCount.off }],
      title: (st ? STATUS_LABEL[st] + "｜" : "") + (sort === "total" ? `${yt} 年票房排行（截至 ${md(b.end)}）${dirTag}` : `${yt} 年上映 ${entries.length} 部｜${sort === "date" ? (asc ? "最早上映在前" : "最新上映在前") : sort === "rating" ? `${rateName}${asc ? "低到高" : "高到低"}` : sort === "tickets" ? `累計票數${asc ? "少到多" : "多到少"}` : sort === "price" ? `平均票價${asc ? "低到高" : "高到低"}` : `累計院數${asc ? "少到多" : "多到少"}`}`) + boxCountryTag(land) + issuerTag(firm),
      footer: sort === "total" ? boxOfficeFooter(b, "year", selYears, wk.id)
        : `${yt} 年上映、有票房紀錄的電影（已經下檔的也在裡面）${sort === "date" ? "依上映日期排序" : sort === "tickets" ? "依累計票數排序（上映以來賣出的票數）" : sort === "price" ? "依平均票價排序（累計票房 ÷ 累計票數；特殊廳、演唱會轉播的票價較高）" : sort === "rating" ? `依${rateName}排序。${rate === "community" ? (fewLast ? `未滿 ${COMMUNITY_MIN} 人的排在中間。` : `未滿 ${COMMUNITY_MIN} 人的也照分數一起排。`) : cov}` : `依累計院數排序：上映以來放映過的戲院數（官方票房資料，算到 ${md(b.end)}）。還在上映的片，今天有場次的影城如果比官方的數字多，就用今天的數字，所以上映中和已下檔的片算法相同`}。${src}`.replace("。。", "。"),
      restTitle: "", restFooter: "", paged: true,
    };
  }
  if (b && (sort === "week" || sort === "total" || sort === "tickets" || sort === "price")) {
    const extra = sort === "tickets" || sort === "price"; // 依票數、平均票價排：一樣是這一週有票房的那些片，只是換一個數字排
    const by: BoxSort = extra ? "total" : (sort as BoxSort);
    const past = by === "week" && wk.past;
    const everyone = extra
      ? b.list.map((x) => ({ x, k: moneyKey(x) })).sort((a, c) => c.k.tier - a.k.tier || c.k.v - a.k.v).map(({ x }, i) => ({ ...x, rank: i + 1 }))
      : boxOfficeBy(b, by, selYears, wk.id);
    const countries = boxCountries(everyone);
    const land = boxCountriesPicked(countries, opt.countries || []);
    const issuers = boxIssuers(everyone);
    const firm = boxCountriesPicked(issuers, opt.issuers || []);
    const afterCF = boxByIssuer(boxByCountry(everyone, land), firm);
    const genres = gCounts(afterCF.map((x) => gOfBox(x)));
    const genSel = gPick(genres, opt.genres);
    const afterG = genSel.length ? afterCF.filter((x) => gHit(gOfBox(x), genSel)) : afterCF;
    const entries = afterG.map((x) => {
      const e = boxEntry(x, by, past, by === "year" || past);
      if (!extra) return e;
      const kk = moneyKey(x);
      return { ...e, rank: kk.tier ? e.rank : null, hi: kk.hi, lines: [`累計 ${money(x.total)}`, e.lines[e.lines[1] ? 1 : 0]] as [string, string] };
    }).filter((e) => hit(e.name, e.m?.en));
    if (asc) entries.reverse(); // 低到高：最後一名在最上面，名次數字照原本的
    // 上映中但沒進榜：場次通有場次、這一週的票房資料裡沒有的片（剛上映還沒統計到，或只在少數戲院放映）
    let rest: MovieEntry[] = [];
    if (by !== "year" && !past && !land.length && !firm.length && !genSel.length) {
      const ranked: Record<string, boolean> = {};
      for (const x of b.list) ranked[communityKey(x.name)] = true;
      rest = movies.filter((m) => !m.comingSoon && !ranked[communityKey(m.title)] && hit(m.title, m.en))
        .map((m) => ({ key: m.slug, rank: null, name: m.title, x: null, m, lines: movieLines(m), light: false }));
    }
    return {
      ...base, sorts: scope === "year" ? [] : sortsAll, weeks: by === "week" ? boxWeekOptions(b) : [],
      weekSummary: by === "week" ? ((o) => (o ? `${o.label}（${o.note}）` : ""))(boxWeekOptions(b).find((o) => o.id === wk.id)) : "",
      countries, selCountries: land, everyone: everyone.length, countrySummary: landText(land, everyone.length), entries, rest,
      issuers, selIssuers: firm, issuerSummary: landText(firm, everyone.length),
      genres, selGenres: genSel, genreSummary: landText(genSel, afterG.length),
      title: (extra ? `上映中｜${sort === "tickets" ? "累計票數" : "平均票價"}（截至 ${mdOf(b.end)}）` : boxOfficeTitle(b, by, selYears, wk.id)) + dirTag + boxCountryTag(land) + issuerTag(firm),
      footer: extra ? `只排上映中的電影：這一週有賣出票的共 ${b.list.length} 部。${sort === "tickets" ? "累計票數是上映以來賣出的票數。" : "平均票價是累計票房 ÷ 累計票數；特殊廳、演唱會轉播的票價較高。"}這是全台灣戲院的票房。資料來源：${b.source}。官方每週更新一次。` : boxOfficeFooter(b, by, selYears, wk.id),
      restTitle: rest.length ? `其他上映中｜未進榜（${rest.length}）` : "", restFooter: "有場次、但這一週的票房資料裡還沒有的片：剛上映還沒統計到，或只在少數戲院放映。依今天放映的影城數排序。",
      paged: by === "year",
    };
  }
  // 不靠票房的排法：以場次通上映中的片為主，對得到票房的附上金額與出品國
  const boxOf: Record<string, BoxOfficeItem> = {};
  for (const x of b ? b.list : []) boxOf[communityKey(x.name)] ||= x;
  const pool = movies.filter((m) => !m.comingSoon).map((m) => ({ m, x: boxOf[communityKey(m.title)] || null, d: m.release || "" }));
  for (const p of pool) if (!p.d && p.x) p.d = p.x.release.slice(0, 10);
  const countries = boxCountries(pool.filter((p) => p.x).map((p) => p.x as BoxOfficeItem));
  const land = boxCountriesPicked(countries, opt.countries || []);
  const issuers = boxIssuers(pool.filter((p) => p.x).map((p) => p.x as BoxOfficeItem));
  const firm = boxCountriesPicked(issuers, opt.issuers || []);
  const list = pool.filter((p) => (!land.length || (!!p.x && land.indexOf(boxMainCountry(p.x.country)) >= 0)) && (!firm.length || (!!p.x && firm.indexOf(boxMainIssuer(p.x.issue)) >= 0)) && hit(p.m.title, p.m.en));
  // 排序：每一列算出「級別」和「數值」。級別高的永遠在前（沒有資料的不管升冪降冪都在最後），同一級別裡才依數值、方向排。
  // sort 是穩定的：數值一樣時維持原本（影城數多到少）的順序
  const none = (kind: EntryHi["kind"], note?: string): EntryHi => ({ kind, text: "–", tier: "none", ...(note ? { note } : {}) });
  const rated = (m: TwMovie): { tier: number; v: number; hi: EntryHi } => {
    if (rate === "tomato") return m.tomato !== undefined ? { tier: 2, v: m.tomato, hi: { kind: "tomato", text: `${m.tomato}%`, tier: tomatoTier(m.tomato, m.tomatoCert), note: tomatoLabel(m.tomato, m.tomatoCert) } } : { tier: 0, v: 0, hi: none("tomato") };
    if (rate === "popcorn") return m.popcorn !== undefined ? { tier: 2, v: m.popcorn, hi: { kind: "popcorn", text: `${m.popcorn}%`, tier: popcornTier(m.popcorn, m.popcornCert), note: popcornLabel(m.popcorn, m.popcornCert) } } : { tier: 0, v: 0, hi: none("popcorn") };
    if (rate === "community") {
      const ck = dataKey(m.title, m.release), c = opt.community && opt.community[ck] ? fromDist(opt.community[ck], 0) : null;
      if (!c || !c.n) return { tier: 0, v: 0, hi: none("community", "還沒有人評分") };
      // 未滿門檻的（評分人數少、容易被一兩個人左右）：預設排在「有滿人數」和「沒有評分」中間；選了「照分數一起排」就跟滿人數的一起
      const few = c.n < COMMUNITY_MIN;
      return { tier: few && fewLast ? 1 : 2, v: c.avg, hi: { kind: "community", text: c.avg.toFixed(1), tier: ratingTier("imdb", c.avg), note: few ? `${c.n} 人・未滿 ${COMMUNITY_MIN}` : `${c.n} 人` } };
    }
    // IMDb：評分人數還很少的（剛上映的片常常只有幾十人評、分數偏高）排在評分人數夠的後面
    return m.score ? { tier: m.scoreFew && fewLast ? 1 : 2, v: m.score, hi: { kind: "imdb", text: m.score.toFixed(1), tier: ratingTier("imdb", m.score), ...(m.scoreFew ? { note: "評分人數少" } : {}) } } : { tier: 0, v: 0, hi: none("imdb") };
  };
  const thisYear = todayTPE().slice(0, 4);
  const weekAgo = new Date(Date.parse(todayTPE()) - 7 * 86400e3).toISOString().slice(0, 10);
  const keyOf = (p: { m: TwMovie; d: string }): { tier: number; v: number; hi: EntryHi } =>
    sort === "date" ? { tier: p.d ? 1 : 0, v: Number(p.d.replace(/-/g, "")) || 0, hi: p.d ? { kind: "date", text: mdOf(p.d), tier: "none", ...(p.d.slice(0, 4) !== thisYear ? { note: p.d.slice(0, 4) } : p.d >= weekAgo ? { note: "新片" } : {}) } : none("date", "日期不明") }
    : sort === "rating" ? rated(p.m)
    : { tier: p.m.noShowToday ? 0 : 1, v: p.m.cinemaCount || 0, hi: p.m.cinemaCount ? { kind: "cinemas", text: String(p.m.cinemaCount), tier: "none", note: "間影城" } : none("cinemas", p.m.noShowToday ? "今天無場次" : "") };
  const genres = gCounts(list.map((p) => gOf(p.m.title, p.d)));
  const genSel = gPick(genres, opt.genres);
  const listG = genSel.length ? list.filter((p) => gHit(gOf(p.m.title, p.d), genSel)) : list;
  const keyed = listG.map((p) => ({ p, k: keyOf(p), rank: null as number | null }));
  // 名次：一律是「由高到低（新到舊、多到少）」的名次；反過來排時數字照舊，只是最後一名在最上面。沒有資料的沒有名次
  if (sort !== "date") keyed.slice().sort((a, c) => c.k.tier - a.k.tier || c.k.v - a.k.v).forEach((e, i) => { if (e.k.tier > 0) e.rank = i + 1; }); // 上映日期很多片同一天，排名次沒有意義
  keyed.sort((a, c) => c.k.tier - a.k.tier || (asc ? a.k.v - c.k.v : c.k.v - a.k.v));
  const entries = keyed.map(({ p: { m, x, d }, k, rank }): MovieEntry => {
    // 說明行：重點欄已經顯示的那一項（評分、日期、影城數）不再重複
    const first = [m.noShowToday && sort !== "cinemas" ? (m.only && m.next ? `${mdOf(m.next)} 有場次` : "今天無場次") : "", d && sort !== "date" ? `${d.slice(0, 4) !== thisYear ? d.slice(0, 4) + "/" : ""}${mdOf(d)} 上映` : "" /* 不是今年上映的（重映的舊片）一律寫出年份 */, m.only || "", m.rating, m.runtime ? `${m.runtime} 分` : "", m.cinemaCount && sort !== "cinemas" && !m.only ? `${m.cinemaCount} 間影城` : ""].filter(Boolean).join("｜");
    return { key: m.slug, rank, name: m.title, x, m, lines: [first, x ? boxOfficeLines(x, "week")[0] : m.en || ""], light: false, hi: k.hi };
  });
  const rateName = rates.find((r) => r.id === rate)!.label;
  const how = sort === "date" ? `依上映日期排序，${asc ? "最早上映的在前" : "新上映的在前"}；不知道日期的在最後`
    : sort === "rating" ? `依${rateName}排序，${asc ? "低到高" : "高到低"}；${rate === "imdb" ? (fewLast ? "評分人數不到 500 人的分數不太準，排在後面，" : "評分人數不到 500 人的也照分數一起排（會標「評分人數少」），") : rate === "community" ? (fewLast ? `未滿 ${COMMUNITY_MIN} 人的排在中間（在滿人數的和沒有評分的之間），` : `未滿 ${COMMUNITY_MIN} 人的也照分數一起排，`) : ""}沒有這項評分的在最後`
    : `依今天放映的影城數排序，${asc ? "少到多" : "多到少"}；今天沒有場次、過幾天才有的在最後`;
  return {
    ...base, sorts: sortsAll, countries, selCountries: land, everyone: pool.length, countrySummary: landText(land, pool.length), entries, rest: [],
    issuers, selIssuers: firm, issuerSummary: landText(firm, pool.length),
    genres, selGenres: genSel, genreSummary: landText(genSel, listG.length),
    title: `上映中 ${entries.length} 部｜${sort === "date" ? (asc ? "最早上映在前" : "最新上映在前") : sort === "rating" ? `${rateName}${asc ? "低到高" : "高到低"}` : `放映影城${asc ? "少到多" : "多到少"}`}` + boxCountryTag(land) + issuerTag(firm),
    footer: `${how}。場次資料來自場次通${b ? `；票房是全台灣戲院的票房，資料來源：${b.source}` : ""}。${land.length || firm.length ? "篩選出品國別、發行商時，只列得出票房資料裡有的片。" : ""}`,
    paged: false,
  };
}
/** 「電影」清單要的資料一次讀好（票房、場次通的片單；依片刻評分排時才多讀評分總表）。票房讀不到時清單照樣出來 */
export async function loadMovieBoard(opt: { scope?: string; sort?: string; years?: string[]; week?: string; countries?: string[]; genres?: string[]; query?: string; asc?: boolean; rate?: string; fewLast?: boolean; issuers?: string[]; status?: string }): Promise<MovieBoard> {
  const year = opt.scope === "year" || opt.sort === "year";
  const needCommunity = opt.sort === "rating" && opt.rate === "community";
  const needYearRatings = year && opt.sort === "rating" && opt.rate !== "community"; // 年度依三大評分排：多讀伺服器的年度評分總表
  const [b, all, community, yearRatings, meta, genreOver] = await Promise.all([
    loadBoxFor(year ? "year" : "now", opt.sort || "week", opt.week || "").catch(() => null),
    loadMovies().catch(() => [] as TwMovie[]),
    needCommunity ? loadCommunitySummary() : Promise.resolve(null),
    // 現正上映／票房也讀年度總表當類別來源（上映中那份 meta 沒有的片它可能有）：手機上記過就很快，太慢（1.5 秒）就先不等
    needYearRatings || opt.scope === "year" ? loadYearRatings() : yearRatingsLatest ? Promise.resolve(yearRatingsLatest) : Promise.race([loadYearRatings().catch(() => null), delay(1500).then(() => null)]),
    loadMeta().catch(() => null), // 上映中那份資料也是類別來源（檔案小；歷年電影裡還在上映的片，電影頁就是用它）
    loadGenreOver().catch(() => null),
  ]);
  if (!b && !all.length) throw new Error("讀不到電影清單，請稍後再試");
  return movieBoard(b, all, { ...opt, community, yearRatings, meta, genreOver });
}
// ───────────────────────── 即將上映：場次通（已經排了場次）＋開眼的近期上映（還沒有場次） ─────────────────────────
export const UPCOMING_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/upcoming.json";
/** 還沒有場次的即將上映片（伺服器每六小時從開眼電影網的「近期上映」整理，海報用 TMDB 查好；見 tools/upcoming.mjs） */
export interface UpcomingFilm { title: string; release: string; rating: string; runtime: number; en: string; poster: string; url: string; tt?: string /* 伺服器向 TMDB 驗證過的 IMDb 編號 */; approx?: boolean /* 只知道是哪一週上映，日期是大約的 */; intro?: string /* 劇情簡介（TMDB 的中文簡介，沒有就沒有這一欄） */; director?: string; cast?: string /* 導演、演員（TMDB，用頓號接） */ }
let upcomingMem: { at: number; job: Promise<UpcomingFilm[]> } | null = null;
/** 讀即將上映的片單（記憶體 30 分鐘、手機 6 小時）；讀不到回傳空的（清單就只剩場次通有場次的片） */
export function loadUpcoming(): Promise<UpcomingFilm[]> {
  if (upcomingMem && Date.now() - upcomingMem.at < 1800e3) return upcomingMem.job;
  const job = (async (): Promise<UpcomingFilm[]> => {
    let disk: { at: number; films: UpcomingFilm[] } | null = null;
    try {
      disk = JSON.parse(cacheGet("upcoming.json") || "null");
    } catch (_) {}
    let films = disk && Array.isArray(disk.films) ? disk.films : [];
    if (!disk || Date.now() - disk.at > 6 * 3600e3) {
      try {
        const r = await platform().fetchText(UPCOMING_URL + "?t=" + Math.floor(Date.now() / 3600e3), { accept: "application/json" });
        const d = r.status === 200 ? JSON.parse(r.body) : null;
        if (d && Array.isArray(d.films)) {
          films = d.films.filter((f: UpcomingFilm) => f && typeof f.title === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f.release || ""));
          // 開眼代號 → 伺服器驗證過的 IMDb 編號：直接記在每一筆上（認片用）
          const tm = (d.tmdb && typeof d.tmdb === "object" ? d.tmdb : {}) as Record<string, { tt?: string }>;
          for (const f of films) { const code = (String(f.url || "").match(/\/(f[a-z]{3}\d{7,8})\//) || [])[1] || ""; const tt = code && tm[code] ? String(tm[code].tt || "") : ""; if (/^tt\d+$/.test(tt)) f.tt = tt; }
          cacheSet("upcoming.json", JSON.stringify({ at: Date.now(), films }));
        }
      } catch (_) {}
    }
    // 伺服器查好的海報：清單和電影頁直接用（不用手機再上網猜）
    for (const f of films) if (/^https:\/\/image\.tmdb\.org\//.test(f.poster || "")) yearPosterSeen[normTitle(f.title)] ||= f.poster;
    return films;
  })();
  upcomingMem = { at: Date.now(), job };
  return job;
}
/** 「即將上映」的一列：m = 場次通已經有場次的片；u = 還沒有場次、只知道上映日期的片（兩個不會同時是 null） */
export interface SoonEntry { key: string; title: string; m: TwMovie | null; u: UpcomingFilm | null; lines: [string, string] }
export interface SoonPick { id: string; label: string; count: number }
export interface SoonBoard {
  total: number; open: number; groups: { title: string; items: SoonEntry[] }[]; footer: string;
  /** 上映時間的選項（全部／兩週內／各個月份）與目前選的 */
  whens: SoonPick[]; when: string; whenLabel: string;
  /** 場次狀態的選項（全部／可查場次／尚未開放場次）與目前選的 */
  states: SoonPick[]; state: string; stateLabel: string;
}
export interface SoonOpt { when?: string; state?: string }
/** 把場次通「已經可以查場次」的片和「還沒有場次」的片合在一起，依上映月份分段 */
export function soonBoard(movies: TwMovie[], upcoming: UpcomingFilm[], query?: string, opt: SoonOpt = {}): SoonBoard {
  const k = (query || "").trim().toLowerCase();
  const hit = (name: string, en?: string) => !k || `${name} ${en || ""}`.toLowerCase().includes(k);
  const today = todayTPE();
  const upOf: Record<string, UpcomingFilm> = {};
  for (const u of upcoming) upOf[communityKey(u.title)] ||= u;
  const known: Record<string, boolean> = {}; // 場次通已經有的片（上映中的也算：開眼的日期偶爾比實際晚）
  for (const m of movies) known[communityKey(m.title)] = true;
  let rows: (SoonEntry & { release?: string })[] = [];
  for (const m of movies) {
    if (!m.comingSoon || !hit(m.title, m.en)) continue;
    const u = upOf[communityKey(m.title)];
    const release = m.release || (u ? u.release : ""); // 場次通沒寫上映日期的，用開眼的補
    const mm = release && !m.release ? { ...m, release } : m;
    const [a, b] = movieLines(mm);
    rows.push({ key: m.slug, title: m.title, m, u: null, lines: [[a, "可查場次"].filter(Boolean).join("｜"), b], release });
  }
  for (const u of upcoming) {
    if (known[communityKey(u.title)] || u.release <= today || !hit(u.title, u.en)) continue;
    rows.push({ key: "u|" + u.title + "|" + u.release, title: u.title, m: null, u, lines: [[`${mdOf(u.release)} ${u.approx ? "當週" : ""}上映`, u.rating, u.runtime ? `${u.runtime} 分` : "", "尚未開放場次"].filter(Boolean).join("｜"), u.en || ""], release: u.release });
  }
  rows.sort((a, b) => (a.release || "9999").localeCompare(b.release || "9999")); // 穩定排序：同一天有場次的在前
  // 篩選：上映時間（兩週內／某個月）和場次狀態。各選項後面的部數是「照另一個條件篩過之後」的數字
  const in2w = addDays(today, 14), thisYear = today.slice(0, 4);
  const whenOK = (r: { release?: string }, w: string) => !w || (w === "2w" ? !!r.release && r.release <= in2w : w === "none" ? !r.release : (r.release || "").slice(0, 7) === w);
  const stateOK = (r: SoonEntry, s: string) => !s || (s === "open" ? !!r.m : !r.m);
  const months = Array.from(new Set(rows.map((r) => (r.release || "").slice(0, 7)).filter(Boolean))).sort();
  const whenIds = ["", "2w", ...months, ...(rows.some((r) => !r.release) ? ["none"] : [])];
  const whenName = (w: string) => (!w ? "全部" : w === "2w" ? "兩週內" : w === "none" ? "日期未定" : `${w.slice(0, 4) === thisYear ? "" : w.slice(0, 4) + " 年 "}${Number(w.slice(5, 7))} 月`);
  const when = whenIds.indexOf(opt.when || "") >= 0 ? opt.when || "" : "";
  const state = opt.state === "open" || opt.state === "wait" ? opt.state : "";
  const stateName = (s: string) => (!s ? "全部" : s === "open" ? "可查場次" : "尚未開放場次");
  const whens = whenIds.map((w) => ({ id: w, label: whenName(w), count: rows.filter((r) => whenOK(r, w) && stateOK(r, state)).length }));
  const states = ["", "open", "wait"].map((s) => ({ id: s, label: stateName(s), count: rows.filter((r) => whenOK(r, when) && stateOK(r, s)).length }));
  rows = rows.filter((r) => whenOK(r, when) && stateOK(r, state));
  const open = rows.filter((r) => r.m).length;
  return {
    whens, when, whenLabel: whenName(when), states, state, stateLabel: stateName(state),
    total: rows.length, open, groups: soonGroups(rows).map((g) => ({ title: g.title, items: g.items.map(({ release: _r, ...e }) => e) })),
    footer: `標「可查場次」的已經可以找場次（資料來自場次通）；標「尚未開放場次」的是之後要上映、戲院還沒排場次的片${upcoming.length ? "（片單與上映日期來自開眼電影網，日期可能再調整）" : ""}。`,
  };
}
// ── 首頁的全域搜尋：影城、現正上映、即將上映、歷年電影、影展片一起找 ──
/** 最符合的一筆（片名或影城名跟搜尋字完全一樣）：不分類別集中放在最上面 */
export type BestHit =
  | { kind: "cinema"; c: Cinema }
  | { kind: "now"; m: TwMovie }
  | { kind: "soon"; e: SoonEntry }
  | { kind: "year"; x: BoxOfficeItem }
  | { kind: "fest"; f: Festival; film: FestivalFilm };
export interface GlobalHits {
  cinemas: Cinema[]; now: TwMovie[]; soon: SoonEntry[]; year: BoxOfficeItem[]; fest: { f: Festival; film: FestivalFilm }[];
  best: BestHit[]; // 名稱完全相同的（最多 3 筆）
  loose: boolean; // true = 照原本的字找不到，這些是「每個字各自比對」找出來的（你是不是要找…）
}
const CN_NUM: Record<string, string> = { "〇": "0", 零: "0", 一: "1", 二: "2", 三: "3", 四: "4", 五: "5", 六: "6", 七: "7", 八: "8", 九: "9" };
/** 搜尋用的比對字：全形轉半形、小寫、臺→台、國字數字換成阿拉伯數字、去掉空白和常見標點。
 *  兩邊（搜尋字、片名）都這樣轉過再比，所以「玩具總動員５」「玩具總動員五」「玩具總動員5」都算同一個 */
const searchKey = (s: string) => {
  let t = String(s || "");
  try { t = t.normalize("NFKC"); } catch (_) {}
  return t.toLowerCase().replace(/臺/g, "台").replace(/[〇零一二三四五六七八九]/g, (c) => CN_NUM[c]).replace(/[\s:：．.。・·,，、!！?？'"「」《》()（）\-—_]/g, "");
};
/** 一次找五類。歷年電影（七千多部）和影展片單要到這時候才讀；同一部片已經在現正上映／即將上映的，歷年電影那一組不重複列。
 *  - 可以打好幾個關鍵字（用空白隔開），每一個都要符合：「哥吉拉 2016」「威秀 台中」
 *  - 每一組裡照符合程度排：名稱完全相同 → 開頭相同 → 中間包含；同一層維持原本的順序
 *  - 名稱完全相同的另外集中在 best（最多 3 筆）
 *  - 照原本的字完全找不到時，改成「每個字各自比對」再找一次（loose = true） */
export async function globalSearch(query: string, cinemas: Cinema[]): Promise<GlobalHits> {
  const terms = String(query || "").split(/\s+/).map(searchKey).filter(Boolean);
  const whole = terms.join("");
  const out: GlobalHits = { cinemas: [], now: [], soon: [], year: [], fest: [], best: [], loose: false };
  if (!terms.length) return out;
  const [movies, upcoming, box, fests] = await Promise.all([
    loadMovies().catch(() => [] as TwMovie[]),
    loadUpcoming().catch(() => [] as UpcomingFilm[]),
    loadBoxOfficeFull().catch(() => null),
    loadFestivals().catch(() => [] as Festival[]),
    loadYearRatings().catch(() => null), // 裡面有每部片的首映年：結果要標「重映」
  ]);
  // 影展：今年的加上往年每一屆（往年的片單是各年一個小檔，這時候才讀）
  const allFests: Festival[] = [...fests];
  const thisYear = Number(todayTPE().slice(0, 4));
  const older = await Promise.all(festivalYears().filter((y) => !fests.some((f) => Number(f.start.slice(0, 4)) === y) && y !== thisYear).map((y) => loadFestivals(y).catch(() => [] as Festival[])));
  for (const list of older) for (const f of list) if (!allFests.some((x) => x.id === f.id)) allFests.push(f);
  allFests.sort((a, b) => b.start.localeCompare(a.start));

  // 候選：每一筆有「名稱」（算符合程度用）和「可以比對的全部文字」（名稱、英文片名、年份、縣市…）
  type Cand<T> = { v: T; name: string; hay: string };
  const cand = <T,>(v: T, name: string, ...more: (string | undefined)[]): Cand<T> => ({ v, name: searchKey(name), hay: searchKey([name, ...more].filter(Boolean).join(" ")) });
  const shown: Record<string, boolean> = {};
  for (const m of movies) shown[communityKey(m.title)] = true;
  const seen: Record<string, boolean> = {};
  const years = (box && box.years) || {};
  const yearCands: Cand<BoxOfficeItem>[] = [];
  for (const y of Object.keys(years).sort().reverse()) {
    for (const x of years[y]) {
      const key = communityKey(x.name), id = `${key}|${String(x.release || "").slice(0, 4)}`;
      if (shown[key] || seen[id]) continue;
      seen[id] = true;
      yearCands.push(cand(x, x.name, String(x.release || "").slice(0, 4), boxMainCountry(x.country)));
    }
  }
  yearCands.sort((a, c) => String(c.v.release || "").localeCompare(String(a.v.release || ""))); // 新的在前
  const pools = {
    cinemas: cinemas.map((c) => cand(c, c.name, c.city, c.district, c.id, c.aliases)),
    now: movies.filter((m) => !m.comingSoon).map((m) => cand(m, m.title, m.en, (m.release || "").slice(0, 4))),
    soon: soonBoard(movies, upcoming, "").groups.flatMap((g) => g.items).map((e) => cand(e, e.title, e.m ? e.m.en : e.u ? e.u.en : "", ((e.m ? e.m.release : e.u ? e.u.release : "") || "").slice(0, 4))),
    year: yearCands,
    fest: allFests.flatMap((f) => (f.films || []).map((film) => cand({ f, film }, film.title, f.name, f.start.slice(0, 4)))),
  };
  /** 符合程度：3 名稱完全相同、2 名稱開頭相同、1 其他（中間包含，或是靠年份、縣市這些符合的）；0 = 不符合 */
  const score = (c: Cand<unknown>): number => {
    if (!terms.every((t) => c.hay.includes(t))) return 0;
    return c.name === whole ? 3 : c.name.startsWith(whole) || c.name.startsWith(terms[0]) ? 2 : 1;
  };
  /** 寬鬆比對（照原本的字找不到時用）：搜尋字裡的每個字，有八成以上出現在名稱裡（順序不拘） */
  const chars = Array.from(new Set(Array.from(whole)));
  const looseScore = (c: Cand<unknown>): number => {
    if (chars.length < 2) return 0;
    const n = chars.filter((ch) => c.name.includes(ch)).length;
    return n >= Math.ceil(chars.length * 0.8) ? n : 0;
  };
  const pick = <T,>(pool: Cand<T>[], fn: (c: Cand<unknown>) => number, max = Infinity): { v: T; s: number }[] =>
    pool.map((c, i) => ({ v: c.v, s: fn(c), i })).filter((r) => r.s > 0).sort((p, q) => q.s - p.s || p.i - q.i).slice(0, max);
  let got = { cinemas: pick(pools.cinemas, score), now: pick(pools.now, score), soon: pick(pools.soon, score), year: pick(pools.year, score), fest: pick(pools.fest, score) };
  if (!(got.cinemas.length + got.now.length + got.soon.length + got.year.length + got.fest.length)) {
    out.loose = true;
    got = { cinemas: pick(pools.cinemas, looseScore, 5), now: pick(pools.now, looseScore, 8), soon: pick(pools.soon, looseScore, 8), year: pick(pools.year, looseScore, 12), fest: pick(pools.fest, looseScore, 8) };
  }
  out.cinemas = got.cinemas.map((r) => r.v);
  out.now = got.now.map((r) => r.v);
  out.soon = got.soon.map((r) => r.v);
  out.year = got.year.map((r) => r.v);
  out.fest = got.fest.map((r) => r.v);
  if (!out.loose) {
    const best: BestHit[] = [
      ...got.now.filter((r) => r.s === 3).map((r): BestHit => ({ kind: "now", m: r.v })),
      ...got.soon.filter((r) => r.s === 3).map((r): BestHit => ({ kind: "soon", e: r.v })),
      ...got.cinemas.filter((r) => r.s === 3).map((r): BestHit => ({ kind: "cinema", c: r.v })),
      ...got.year.filter((r) => r.s === 3).map((r): BestHit => ({ kind: "year", x: r.v })),
      ...got.fest.filter((r) => r.s === 3).map((r): BestHit => ({ kind: "fest", f: r.v.f, film: r.v.film })),
    ];
    out.best = best.slice(0, 3);
  }
  return out;
}
/** 「即將上映」要的資料一次讀好 */
export async function loadSoonBoard(query?: string, opt: SoonOpt = {}): Promise<SoonBoard> {
  const [movies, upcoming] = await Promise.all([loadMovies(), loadUpcoming().catch(() => [] as UpcomingFilm[])]);
  return soonBoard(movies, upcoming, query, opt);
}
// ───────────────────────── 年度排行的三大評分（伺服器慢慢建立的總表） ─────────────────────────
export const YEAR_RATINGS_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/ratings-years.json";
/** 一部片的紀錄：i = IMDb 分數、v = 評分人數、t = 番茄指數、c = 1 新鮮認證、p = 爆米花指數、id = IMDb 編號、u = 爛番茄網址的片名代稱 */
export interface YearRating { ta?: number /* 影評平均（滿分 10） */; tn?: number /* 幾則影評 */; pa?: number /* 觀眾平均（滿分 5） */; pn?: string /* 幾人評（例：5,000+） */; id?: string; i?: number; v?: number; t?: number; c?: number; p?: number; h?: number /* 1 = 爆米花認證熱門 */; u?: string; y?: number /* 這部片原本是哪一年的（TMDB 的首映年） */; g?: number[] /* TMDB 類別代號 */ }
export interface YearRatings { total: number; missed: number; ratings: Record<string, YearRating>; miss?: Record<string, 1> /* 伺服器查過、TMDB 上對不到是哪一部的片（片名|年） */ }
/** TMDB 的電影類別代號 → 中文（固定的 19 種，不會變）。查到的只存代號，顯示時才換成中文 */
export const GENRE_NONE = "無類別"; // 類別篩選裡的特別選項：還查不到類別的片
export const GENRES: Record<number, string> = {
  28: "動作", 12: "冒險", 16: "動畫", 35: "喜劇", 80: "犯罪", 99: "紀錄片", 18: "劇情",
  10751: "家庭", 14: "奇幻", 36: "歷史", 27: "恐怖", 10402: "音樂", 9648: "懸疑",
  10749: "愛情", 878: "科幻", 10770: "電視電影", 53: "驚悚", 10752: "戰爭", 37: "西部",
};
/** 類別代號陣列 → 中文名稱陣列（最多 3 個，認得的才留） */
/** 類別選單用：依固定順序列出代號和名稱 */
export const GENRE_LIST: { code: number; label: string }[] = Object.keys(GENRES).map((c) => ({ code: Number(c), label: GENRES[Number(c)] }));
export const genreNames = (g?: number[]): string[] => (Array.isArray(g) ? g.map((n) => GENRES[n]).filter(Boolean).slice(0, 3) : []);
/** 一部片的類別：上映中用 meta、下檔用年度總表（都靠 title＋year 分辨同名片）。回傳中文名稱（最多 3 個） */
export async function movieGenres(title: string, release?: string): Promise<string[]> {
  // 順序跟清單的類別篩選（movieBoard 的 gOf）一樣：管理員核可的 → 年度總表（片名＋上映年）→ 上映中那份資料。
  // 兩邊順序不同的話，同一部片在清單和電影頁可能顯示不同的類別
  const ov = (await loadGenreOver().catch(() => ({} as Record<string, number[]>)))[communityKey(title)];
  if (ov && ov.length && overApplies(title, release)) return genreNames(ov);
  const yr = yearRatingsLatest || (await loadYearRatings().catch(() => null));
  if (yr && release && /\d{4}/.test(release)) {
    const rec = yr.ratings[yearRatingKey(title, release)];
    if (rec && rec.g) return genreNames(rec.g);
  }
  const me = await metaOf(title, release);
  if (me && me.g && me.g.length) return genreNames(me.g);
  const oi = officialIdents[communityKey(title)]; // 官網來源的片、別處都沒有資料：用伺服器認出那一部的類別
  if (oi && oi.g) return genreNames(oi.g);
  const cf = catalogHit(title, release); // 片庫建檔的那一部
  return cf && cf.g.length ? genreNames(cf.g) : [];
}
/** 總表的鍵：去掉標點空白的片名｜上映年（跟 tools/ratings-years.mjs 同一把） */
export const yearRatingKey = (name: string, release: string): string => `${normTitle(name)}|${String(release || "").slice(0, 4)}`;
let yearRatingsMem: { at: number; job: Promise<YearRatings | null> } | null = null;
/** 讀年度評分總表（記憶體 30 分鐘、手機 6 小時）；讀不到回傳 null */
export function loadYearRatings(): Promise<YearRatings | null> {
  if (yearRatingsMem && Date.now() - yearRatingsMem.at < 1800e3) return yearRatingsMem.job;
  const job = (async (): Promise<YearRatings | null> => {
    let disk: { at: number; data: YearRatings } | null = null;
    try {
      disk = JSON.parse(cacheGet("ratings-years3.json") || "null");
    } catch (_) {}
    if (disk && disk.data && Date.now() - disk.at < 6 * 3600e3) return disk.data;
    try {
      const r = await platform().fetchText(YEAR_RATINGS_URL + "?t=" + Math.floor(Date.now() / 1800e3), { accept: "application/json" });
      const d = r.status === 200 ? JSON.parse(r.body) : null;
      if (d && d.ratings && typeof d.ratings === "object") {
        const miss: Record<string, 1> = {}; for (const mk of Object.keys(d.miss || {})) miss[mk] = 1;
        const data: YearRatings = { total: Number(d.total) || 0, missed: Object.keys(miss).length, ratings: d.ratings, miss };
        try { cacheSet("ratings-years3.json", JSON.stringify({ at: Date.now(), data })); } catch (_) {}
        return data;
      }
    } catch (_) {}
    return disk && disk.data ? disk.data : null;
  })().then((d) => { if (d) yearRatingsLatest = d; return d; }); // 記下來：判斷重映時要查首映年
  yearRatingsMem = { at: Date.now(), job };
  return job;
}

// ── 已下檔的片的劇情簡介（伺服器向 TMDB 查的中文簡介，每個上映年一個檔；進到那部片的頁面才讀那一年的）──
type IntroEntry = string | { t?: string; d?: string; c?: string; o?: string /* 原文片名 */ }; // 舊格式是只有簡介的字串
const introMem: Record<string, Promise<Record<string, IntroEntry>>> = {};
/** 這部片的簡介、導演、演員（伺服器向 TMDB 查的）；沒有的那一項是空字串 */
export function loadIntro(name: string, release: string): Promise<{ intro: string; director: string; cast: string; orig?: string }> {
  const none = { intro: "", director: "", cast: "" };
  const year = String(release || "").slice(0, 4);
  if (!/^20\d{2}$/.test(year)) return Promise.resolve(none);
  const job = (introMem[year] ||= (async (): Promise<Record<string, IntroEntry>> => {
    const file = `intro-${year}.json`;
    try {
      const c = JSON.parse(cacheGet(file) || "null");
      if (c && c.data && Date.now() - c.at < 24 * 3600e3) return c.data;
    } catch (_) {}
    const r = await platform().fetchText(`https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/${file}?t=${Math.floor(Date.now() / 3600e3)}`, { accept: "application/json" });
    const d = r.status === 200 ? JSON.parse(r.body) : null;
    if (!d || typeof d !== "object") { delete introMem[year]; return {}; } // 這次讀不到：下次再試
    try { cacheSet(file, JSON.stringify({ at: Date.now(), data: d })); } catch (_) {}
    return d;
  })().catch(() => { delete introMem[year]; return {}; }));
  return job.then((m) => {
    const v = m[yearRatingKey(name, release)];
    if (!v) return none;
    return typeof v === "string" ? { ...none, intro: v } : { intro: String(v.t || ""), director: String(v.d || ""), cast: String(v.c || ""), ...(v.o ? { orig: String(v.o) } : {}) };
  });
}

// ───────────────────────── 收藏電影 ─────────────────────────
export const isFavMovie = (s: Settings, title: string): boolean => { favFix(s); const k = dataKey(title); return (s.favMovies || []).some((f) => f.key === k); };
/** 收藏／取消收藏（直接改 s，呼叫的人負責存檔）；回傳現在是不是收藏中 */
export function toggleFavMovie(s: Settings, m: { title: string; en?: string; poster?: string; fest?: FavMovie["fest"] }): boolean {
  favFix(s);
  const key = dataKey(m.title);
  const list = s.favMovies || [];
  if (list.some((f) => f.key === key)) {
    s.favMovies = list.filter((f) => f.key !== key);
    return false;
  }
  const fid = m.fest ? "" : dataFid[key] || fidNow(communityKey(m.title));
  s.favMovies = [{ key, title: m.title, ...(m.en ? { en: m.en } : {}), ...(m.poster && /^https:/.test(m.poster) ? { poster: m.poster } : {}), ...(m.fest ? { fest: m.fest } : {}), ...(fid ? { fid } : {}), at: Date.now() }, ...list].slice(0, 200);
  return true;
}
/** 收藏的片現在該連到哪裡：有場次的電影頁（movie）、還沒有場次的即將上映（soon）、影展片（fest）、已下檔但票房排行上有（box）、都沒有（none） */
export type FavTarget =
  | { kind: "movie"; m: TwMovie }
  | { kind: "soon"; u: UpcomingFilm }
  | { kind: "fest"; f: Festival; film: FestivalFilm }
  | { kind: "box"; x: BoxOfficeItem }
  | { kind: "none" };
export interface FavRow { fav: FavMovie; target: FavTarget; line: string; kind: FavTarget["kind"] }
/** 收藏清單：每部片現在的狀態（上映中幾間影城、幾號上映、哪個影展、已下檔）和該連到哪一頁。
 *  順序：有場次的在前，再來是即將上映、影展、已下檔；同一類裡後收藏的在前 */
export async function favMovieRows(s: Settings): Promise<FavRow[]> {
  await dataReady();
  favFix(s);
  const favs = s.favMovies || [];
  if (!favs.length) return [];
  const festIds = Array.from(new Set(favs.map((f) => (f.fest ? f.fest.id : "")).filter(Boolean)));
  const [movies, upcoming, box, ...fests] = await Promise.all([
    loadMovies().catch(() => [] as TwMovie[]),
    loadUpcoming().catch(() => [] as UpcomingFilm[]),
    loadBoxOffice().catch(() => null),
    ...festIds.map((id) => festivalFind(id).catch(() => null)),
  ]);
  const today = todayTPE();
  // 收藏時記了電影編號的：先找「現在認定成同一個編號」的那一部（改了片名、或有同名的別部片時才不會開錯）；找不到才照舊用片名
  const ix = favs.some((f) => !f.fest && /^tt\d+$/.test(f.fid || "")) ? await Promise.race([loadFilmIndex().then((r) => r.ix), delay(1500).then(() => null)]).catch(() => null) : null;
  const byFid = <T,>(list: T[], fav: FavMovie, title: (x: T) => string, release: (x: T) => string | undefined): T | undefined => {
    if (!ix || fav.fest || !/^tt\d+$/.test(fav.fid || "")) return undefined;
    return list.find((x) => { const r = filmIdIn(ix, title(x), release(x)); return !!r.src && r.fid === fav.fid; });
  };
  const rows = favs.map((fav): FavRow => {
    const m = byFid(movies, fav, (x) => x.title, (x) => x.release || undefined) || movies.find((x) => communityKey(x.title) === fav.key);
    if (m) return { fav, kind: "movie", target: { kind: "movie", m }, line: m.comingSoon ? [m.release ? `${mdOf(m.release)} 上映` : "即將上映", "可查場次"].join("｜") : [m.noShowToday ? "上映中｜今天無場次" : "上映中", m.cinemaCount ? `${m.cinemaCount} 間影城` : ""].filter(Boolean).join("｜") };
    const f = fav.fest ? fests[festIds.indexOf(fav.fest.id)] : null;
    const film = f ? f.films.find((x) => x.id === fav.fest!.film) || f.films.find((x) => communityKey(x.title) === fav.key) : null;
    if (f && film) return { fav, kind: "fest", target: { kind: "fest", f, film }, line: `${f.name}（${festivalStateLabel(f)}）` };
    const u = byFid(upcoming.filter((x) => x.release > today), fav, (x) => x.title, (x) => x.release) || upcoming.find((x) => communityKey(x.title) === fav.key && x.release > today);
    if (u) return { fav, kind: "soon", target: { kind: "soon", u }, line: `${u.release.slice(0, 4) === today.slice(0, 4) ? "" : u.release.slice(0, 4) + "/"}${mdOf(u.release)} ${u.approx ? "當週" : ""}上映｜尚未開放場次` };
    const x = box ? byFid(box.list, fav, (b) => b.name, (b) => b.release || undefined) || box.list.find((b) => communityKey(b.name) === fav.key) : null;
    if (x) return { fav, kind: "box", target: { kind: "box", x }, line: `目前沒有場次｜累計票房 ${money(x.total)}` };
    return { fav, kind: "none", target: { kind: "none" }, line: fav.fest ? `${fav.fest.name}｜目前沒有場次` : "目前沒有場次（可能已下檔）" };
  });
  const order: Record<string, number> = { movie: 0, soon: 1, fest: 2, box: 3, none: 4 };
  return rows.sort((a, b) => order[a.kind] - order[b.kind] || b.fav.at - a.fav.at);
}
// ── 收藏電影清單的快照：上一次查到的狀態（哪一類、說明那一行、海報）記在手機上，下次展開時先畫這一份，查好最新的再換上 ──
export interface FavSnap { key: string; kind: string; line: string; poster: string }
/** 這份收藏清單（sig = 收藏了哪些片）上一次的快照；沒有或太舊（超過 7 天）回傳 null */
export function favSnapGet(sig: string): FavSnap[] | null {
  try {
    const c = JSON.parse(cacheGet("fav-rows.json") || "null");
    return c && c.sig === sig && Array.isArray(c.rows) && Date.now() - c.at < 7 * 86400e3 ? c.rows : null;
  } catch (_) { return null; }
}
export function favSnapSet(sig: string, rows: FavSnap[]): void {
  try { cacheSet("fav-rows.json", JSON.stringify({ sig, at: Date.now(), rows })); } catch (_) {}
}
/** 已下檔的收藏片：到年度票房排行（2016 年至今）找它的票房資料；找不到回傳 null */
export async function favMovieBox(fav: FavMovie): Promise<BoxOfficeItem | null> {
  const b = await loadBoxOfficeFull().catch(() => null);
  if (!b || !b.years) return null;
  for (const y of Object.keys(b.years).sort().reverse()) {
    const x = b.years[y].find((i) => communityKey(i.name) === fav.key);
    if (x) return x;
  }
  return null;
}
/** 「即將上映」依上映月份分段：「11 月（3）」「12 月（5）」…，不知道上映日期的放最後一段 */
export function soonGroups<T extends { release?: string }>(list: T[]): { title: string; items: T[] }[] {
  const out: { key: string; items: T[] }[] = [];
  for (const m of list) {
    const key = m.release && /^\d{4}-\d{2}/.test(m.release) ? m.release.slice(0, 7) : "";
    const g = out.find((x) => x.key === key);
    if (g) g.items.push(m);
    else out.push({ key, items: [m] });
  }
  out.sort((a, b) => (a.key || "9999").localeCompare(b.key || "9999"));
  const thisYear = todayTPE().slice(0, 4);
  return out.map((g) => ({ title: `${g.key ? `${g.key.slice(0, 4) === thisYear ? "" : g.key.slice(0, 4) + " 年 "}${Number(g.key.slice(5, 7))} 月` : "日期未定"}（${g.items.length}）`, items: g.items }));
}
/** 電影清單（上映中、即將上映）每一列的兩行說明，各自一行不換行：
 *  第一行：「今天無場次」或上映日期｜分級｜片長｜放映影城數；第二行：英文片名 */
export function movieLines(m: TwMovie): [string, string] {
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const head = m.noShowToday ? (m.only && m.next ? `${md(m.next)} 有場次` : "今天無場次") : m.comingSoon ? (m.release ? `${md(m.release)} 上映` : "") : "";
  return [[head, m.only || "", m.rating, m.runtime ? `${m.runtime} 分` : "", m.cinemaCount && !m.only ? `${m.cinemaCount} 間影城` : ""].filter(Boolean).join("｜"), m.en || ""];
}

const movieDayCache: Record<string, TwMovieDay> = {};
const mergedDayCache: Record<string, TwMovieDay> = {};
/** 某部電影某天在哪些影城放映（不給日期 = 今天）。同一部片在場次通分成好幾頁的（見 mergeSameMovies），幾頁的場次合在一起 */
/** 一部片某一天在哪些影城演。場次通的電影頁之外，再把秀泰官網有、場次通沒列的補進來：
 *  場次通還沒列出的日期（預售、特別場）、沒列到的秀泰影城、同一間影城少掉的版本和場次。
 *  （影城頁早就這樣補了；電影頁沒補的話，同一場從影城看得到、從電影卻找不到） */
const chainDayCache: Record<string, TwMovieDay> = {}; // 補過官網場次的結果（同一次使用拿到同一份，畫面上「已補齊版本」的記號才留得住）
export async function movieDay(slug: string, date?: string): Promise<TwMovieDay> {
  const ck = slug + "|" + (date || "");
  if (chainDayCache[ck]) return chainDayCache[ck];
  const out = await movieDayChain(slug, date);
  if (out.chained) chainDayCache[ck] = out.day;
  return out.day;
}
async function movieDayChain(slug: string, date?: string): Promise<{ day: TwMovieDay; chained: boolean }> {
  const today = todayTPE();
  // 官網那份最多等 1.5 秒（讀過會記住）；等不到就先只用場次通的，不拖慢電影頁
  const chainJob = Promise.race([chainAll(), delay(1500).then(() => null)]);
  let base: TwMovieDay | null = isChainSlug(slug) ? null : await movieDayTw(slug, date).catch(() => null);
  const chain = await (isChainSlug(slug) ? chainAll() : chainJob);
  if (!chain && isChainSlug(slug)) throw new Error("秀泰的場次暫時讀不到，請稍後再試");
  if (!chain) return { day: base || (await movieDayTw(slug, date)), chained: false };
  // 只有秀泰官網有的片：沒有場次通的頁，整份從官網的資料組出來
  let pure = false;
  if (isChainSlug(slug)) {
    const title = slug.slice(CHAIN_SLUG.length), key = normTitle(title);
    let info: Movie | null = null;
    const days: Record<string, boolean> = {};
    for (const id of Object.keys(chain)) for (const d of Object.keys(chain[id].schedules || {})) {
      if (d < today) continue;
      const m = chain[id].schedules[d].find((x) => normTitle(x.title) === key);
      if (m) { days[d] = true; info = info || m; }
    }
    const all = Object.keys(days).sort();
    if (!all.length || !info) throw new Error("這部片目前沒有場次");
    base = { title, en: "", rating: info.rating || "", runtime: info.runtime || 0, date: date && days[date] ? date : all[0], dates: [], cinemas: [] } as TwMovieDay;
    pure = true;
  } else if (date && (!base || base.date !== date)) {
    const head = await movieDayTw(slug, undefined).catch(() => null);
    if (!head) { if (base) return { day: base, chained: false }; throw new Error("讀不到這部片的場次"); }
    base = { ...head, date, cinemas: [] };
    pure = true;
  }
  if (!base) return { day: await movieDayTw(slug, date), chained: false };
  // 這部片在官網那份裡的寫法：片名本身，加上場次通其他頁的片名（沙丘／沙丘(重映版)）
  const names = [base.title, slug, ...(altSlugs[slug] || [])].map((t) => normTitle(t)).filter(Boolean);
  const hitOf = (list: Movie[] | undefined) => (list || []).filter((m) => names.indexOf(normTitle(m.title)) >= 0);
  const want = base.date;
  const more: Record<string, boolean> = {};
  const add: { id: string; versions: Version[] }[] = [];
  for (const id of Object.keys(chain)) {
    const sch = chain[id].schedules || {};
    for (const d of Object.keys(sch)) if (d >= today && hitOf(sch[d]).length) more[d] = true;
    const vs = hitOf(sch[want]).flatMap((m) => m.versions);
    if (vs.length) add.push({ id, versions: vs });
  }
  const dates = Array.from(new Set([...(base.dates.length ? base.dates : pure ? [] : [base.date]), ...Object.keys(more)])).sort();
  if (!add.length && dates.length === base.dates.length) return { day: base, chained: true };
  const all = add.length ? await loadCinemas().catch(() => [] as Cinema[]) : [];
  const cinemas = base.cinemas.map((c) => ({ ...c, versions: c.versions.map((v) => ({ ...v, times: v.times.slice() })) }));
  for (const a of add) {
    let c = cinemas.find((x) => x.id === a.id);
    if (!c) {
      const info = all.find((x) => x.id === a.id);
      if (!info) continue;
      cinemas.push((c = { id: a.id, name: info.name, city: info.city, district: info.district, address: info.address || "", versions: [], full: true }));
    }
    c.versions = mergeOfficial(c.versions, a.versions);
  }
  return { day: { ...base, dates, cinemas }, chained: true };
}
async function movieDayTw(slug: string, date?: string): Promise<TwMovieDay> {
  if (!moviesCache) await loadMovies().catch(() => null); // 要先知道這部片有沒有其他頁
  const alts = altSlugs[slug] || [];
  if (!alts.length) return movieDayOne(slug, date);
  const ck = slug + "|" + (date || "");
  if (mergedDayCache[ck]) return mergedDayCache[ck];
  // 各頁先讀預設那一天（要知道各自有哪些日期可選）；主要那一頁今天沒場次的，就以最早有場次的那一頁為準
  const firsts = (await Promise.all([slug, ...alts].map((s) => movieDayOne(s, undefined).then((d) => ({ s, d }), () => null)))).filter((x): x is { s: string; d: TwMovieDay } => !!x);
  if (!firsts.length) return movieDayOne(slug, date);
  const dates = Array.from(new Set(firsts.flatMap((x) => x.d.dates.length ? x.d.dates : [x.d.date]))).sort();
  const want = date || firsts.map((x) => x.d.date).sort()[0];
  const days = (await Promise.all(firsts.map((x) => (x.d.date === want ? Promise.resolve(x.d) : x.d.dates.indexOf(want) >= 0 ? movieDayOne(x.s, want).catch(() => null) : Promise.resolve(null))))).filter((d): d is TwMovieDay => !!d);
  const head = firsts[0].s === slug ? firsts[0].d : firsts[0].d;
  const all = firsts.map((x) => x.d);
  const first = <K extends keyof TwMovieDay>(key: K): TwMovieDay[K] => (head[key] || (all.find((d) => d[key]) || head)[key]) as TwMovieDay[K];
  // 影城合在一起：同一間影城兩頁都有的，版本接在一起（同名的版本場次合併）
  const cinemas: TwMovieCinema[] = [];
  for (const d of days) for (const c of d.cinemas) {
    const old = cinemas.find((x) => x.id === c.id);
    if (!old) { cinemas.push({ ...c, versions: c.versions.map((v) => ({ ...v, times: v.times.slice() })) }); continue; }
    for (const v of c.versions) {
      const ov = old.versions.find((x) => x.label === v.label);
      if (ov) ov.times = Array.from(new Set([...ov.times, ...v.times])).sort();
      else old.versions.push({ ...v, times: v.times.slice() });
    }
  }
  const out: TwMovieDay = { ...head, en: first("en"), rating: first("rating"), runtime: first("runtime"), image: first("image"), release: all.map((d) => d.release || "").filter(Boolean).sort()[0] || head.release, intro: first("intro"), director: first("director"), cast: first("cast"), date: want, dates, cinemas };
  return (mergedDayCache[ck] = out);
}
async function movieDayOne(slug: string, date?: string): Promise<TwMovieDay> {
  const path = encodeURIComponent(slug).replace(/%3A/gi, ":");
  const url = `${TW}/movies/${path}/${date ? date + "/" : ""}`;
  if (!movieDayCache[url]) {
    const d = await parse<TwMovieDay>("parseTwMovieDay", await getText(url));
    await fillRuntimes([d]);
    movieDayCache[url] = d;
  }
  return movieDayCache[url];
}

/** 這間影城這一天、這部片的完整版本與場次（讀影城頁）；找不到這部片回傳 null */
export async function movieCinemaVersions(c: Cinema, date: string, title: string): Promise<Version[] | null> {
  const r = await moviesOf(c, date);
  const k = normTitle(title), bk = normTitle(baseTitle(title));
  const hit = r.movies.find((m) => normTitle(m.title) === k) || r.movies.find((m) => normTitle(baseTitle(m.title)) === bk);
  return hit && hit.versions.some((v) => v.times.length) ? hit.versions : null;
}

/** 補齊電影頁各影城的版本：場次通的電影頁每間影城只列一種版本（例如只有 4DX），其他版本要讀影城頁才有。
 *  ids：要補的影城（不給就全部）；一次 6 間。直接改 day 裡的資料，補過的影城標記 full */
export async function fillMovieDay(day: TwMovieDay, ids?: string[]): Promise<TwMovieDay> {
  const todo = day.cinemas.filter((c) => !c.full && (!ids || ids.indexOf(c.id) >= 0));
  const queue = todo.slice();
  await Promise.all(
    Array.from({ length: Math.min(6, queue.length) }, async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        try {
          const cinema: Cinema = { id: c.id, name: c.name, city: c.city, district: c.district, source: "tw", url: `${TW}/cinemas/${c.id}/`, address: c.address };
          const full = await movieCinemaVersions(cinema, day.date, day.title);
          const count = (vs: Version[]) => vs.reduce((a, v) => a + v.times.length, 0);
          if (full && count(full) >= count(c.versions)) c.versions = full; // 影城頁讀到的比較少就不換（可能是對錯片）
          c.full = true;
        } catch (_) {
          // 這間讀不到：保留電影頁給的那一種版本，下次再試
        }
      }
    })
  );
  return day;
}
/** 這些影城都補齊了嗎 */
export const movieDayFilled = (day: TwMovieDay, ids: string[]) => day.cinemas.every((c) => c.full || ids.indexOf(c.id) < 0);

/** 影城地址：清單或電影頁沒有時，讀一次影城頁補上 */
export async function cinemaAddress(c: Cinema): Promise<string> {
  if (c.address) return c.address;
  try {
    return (await datesOf(c)).address || "";
  } catch (_) {
    return "";
  }
}

// ───────────────────────── 特殊廳 ─────────────────────────

// 所有版本（Scriptable、Scripting、網頁、原生 App）的特殊廳篩選都只用這一份清單和 formatsOf，沒有第二套規則。
// 判斷方式：看來源網頁上每排場次前面的版本標籤裡有沒有這些字（各影城寫法不同，所以一類對應好幾種寫法）
export const FORMATS = ["IMAX", "杜比", "4DX", "MX4D", "ScreenX", "巨幕", "LED", "頂級廳", "3D"] as const;
export type Format = (typeof FORMATS)[number];
const FORMAT_RE: Record<Format, RegExp> = {
  IMAX: /IMAX/i,
  杜比: /DOLBY|杜比|(?<![A-Z])DVA(?![A-Z])|ATMOS/i, // Dolby Cinema、秀泰的 DVA（Dolby Vision＋Atmos）、Atmos 廳
  "4DX": /4DX/i,
  MX4D: /MX4D/i,
  ScreenX: /SCREEN\s*X/i,
  巨幕: /巨幕|寬巨|TITAN|LUXE|ULTRA/i, // 秀泰 巨幕／寬巨／ULTRA、MUVIE TITAN、新光 LUXE
  LED: /(?<![A-Z])LED(?![A-Z])|ONYX/i, // LG LED Cinema 等 LED 螢幕廳
  頂級廳: /gold\s*class|mucrown|金鑽|貴賓|VIP|皇家|丹普|REMMI/i,
  "3D": /(?<![A-Z0-9])3D/i,
};

/** 版本標籤屬於哪些特殊廳，例如「IMAX 雷射 英語」→ ["IMAX"]；一個標籤可以同時屬於好幾類（「IMAX 3D」） */
export function formatsOf(label: string): Format[] {
  return FORMATS.filter((f) => FORMAT_RE[f].test(label));
}

/** 只留下符合特殊廳的版本；format 為空時原樣回傳 */
export function filterVersions(versions: Version[], format: Format | "" | undefined): Version[] {
  return format ? versions.filter((v) => formatsOf(v.label).indexOf(format) >= 0) : versions;
}

/** 複選版：留下屬於「其中任一種」特殊廳的版本；一種都沒選就原樣回傳 */
export function filterVersionsAny(versions: Version[], formats: Format[]): Version[] {
  return formats.length ? versions.filter((v) => formatsOf(v.label).some((f) => formats.indexOf(f) >= 0)) : versions;
}
/** 「依電影找場次」的一列：某一天、某間影城（版本已經照特殊廳篩過） */
export interface MovieRow { day: TwMovieDay; date: string; cinema: TwMovieCinema }
/** 把幾天的資料攤平成一列一列，照條件篩選：縣市、特殊廳都可以複選（空的 = 不限），favIds 有給就只留收藏影城。
 *  排序：縣市（北到南）→ 影城 → 日期 */
export function movieRows(days: TwMovieDay[], opt: { cities: string[]; formats: Format[]; favIds?: string[] | null }): MovieRow[] {
  const rows: MovieRow[] = [];
  const order: string[] = []; // 影城第一次出現的順序
  for (const day of days.slice().sort((a, b) => a.date.localeCompare(b.date)))
    for (const c of day.cinemas) {
      if (opt.cities.length && opt.cities.indexOf(c.city) < 0) continue;
      if (opt.favIds && opt.favIds.indexOf(c.id) < 0) continue;
      const versions = filterVersionsAny(c.versions, opt.formats);
      if (!versions.length) continue;
      if (order.indexOf(c.id) < 0) order.push(c.id);
      rows.push({ day, date: day.date, cinema: { ...c, versions } });
    }
  const cityRank = (x: string) => CITY_ORDER.indexOf(x) + 1 || 99;
  return rows.sort((a, b) => cityRank(a.cinema.city) - cityRank(b.cinema.city) || order.indexOf(a.cinema.id) - order.indexOf(b.cinema.id) || a.date.localeCompare(b.date));
}
/** 一次讀這部片好幾天的放映影城（讀不到的那一天略過） */
export async function movieDays(slug: string, dates: string[]): Promise<TwMovieDay[]> {
  const got = await Promise.all(dates.map((d) => movieDay(slug, d).catch(() => null)));
  return got.filter((d): d is TwMovieDay => !!d);
}

// ───────────────────────── 影展 ─────────────────────────
// 影展場次由另外的售票系統販售，影城的一般時刻表不會列。伺服器定期讀影展官網公開的場次表（tools/festival.mjs），
// 整理成 data 分支的 festival.json；裡面有還沒演的場次，App 就多出「影展」分類，影展結束就自動消失。
// 這一類只讀伺服器整理好的檔，手機不會自己去讀影展官網。
export const FESTIVAL_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/festival.json";
export interface FestivalFilm { id: string; title: string; mins: number; rating: string; url: string; poster?: string; trailer?: string; intro?: string; credits?: string }
/** 官網來源的片、伺服器認出是哪一部：TMDB 的簡介、導演、演員（上映中、歷年都沒有這部片的資料時用）。沒有回傳 null */
export function officialAbout(title: string): { intro: string; director: string; cast: string } | null {
  const oi = officialIdents[communityKey(title)];
  return oi && (oi.o || oi.dr || oi.ca) ? { intro: oi.o || "", director: oi.dr || "", cast: oi.ca || "" } : null;
}
/** 管理員認定過的上映中片：簡介、導演、演員照認定的那一部（伺服器向 TMDB 查的），蓋過場次通的文案。沒有認定就回傳 null（照舊用場次通的） */
export async function movieAboutOver(title: string, release?: string): Promise<{ intro: string; director: string; cast: string } | null> {
  const me = await metaOf(title, release);
  const ab = me && me.imo && me.ab ? me.ab : null;
  return ab && overApplies(title, release) ? { intro: String(ab.t || ""), director: String(ab.d || ""), cast: String(ab.c || "") } : null;
}
/** 電影頁的「劇情簡介」：簡介本文，加上導演、演員（各一行）；都沒有就是空的 */
export function movieAbout(d: { intro?: string; director?: string; cast?: string } | null | undefined): { text: string; credits: string } {
  return { text: (d && d.intro) || "", credits: [d && d.director ? `導演：${d.director}` : "", d && d.cast ? `演員：${d.cast}` : ""].filter(Boolean).join("\n") };
}
/** 影展片的預告：官網有放預告就直接開那一支；沒有就開 YouTube 的搜尋結果（寧可搜尋也不要猜錯） */
export function festivalTrailer(film: FestivalFilm): { url: string; label: string } {
  return /^https:\/\//.test(film.trailer || "")
    ? { url: film.trailer as string, label: "觀看預告" }
    : { url: `https://www.youtube.com/results?search_query=${encodeURIComponent(film.title + " 預告")}`, label: "搜尋預告" };
}
export interface FestivalSession { film: string; date: string; time: string; venue: string; room: string; ticket: string }
export interface Festival {
  id: string;
  name: string;
  start: string; // 影展期間 YYYY-MM-DD
  end: string;
  site: string; // 官網場次表
  source: string; // 資料來源的名稱
  ticketing?: string; // 售票系統的名稱
  films: FestivalFilm[];
  sessions: FestivalSession[];
}
let festivalsNow: Festival[] = []; // 這次執行讀到的（同步拿，給分頁列判斷要不要顯示「影展」）
/** 影展現在的狀態：now 進行中、soon 還沒開始、past 已經結束 */
export function festivalState(f: Festival): "now" | "soon" | "past" {
  const today = todayTPE();
  return f.end < today ? "past" : f.start > today ? "soon" : "now";
}
let festivalYearsNow: number[] = []; // 有影展資料的年份（新的在前）
type FestivalFile = { updated: number; years?: number[]; festivals: Festival[] };
const festivalSort = (list: Festival[]): Festival[] => {
  const rank = { now: 0, soon: 1, past: 2 };
  return list
    .filter((f) => f && Array.isArray(f.sessions) && f.sessions.length > 0)
    .sort((a, b) => rank[festivalState(a)] - rank[festivalState(b)] || (festivalState(a) === "soon" ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)));
};
/** 某一年的影展：進行中的排最前面，再來是即將開始的，已經結束的排最後、新的在前。讀不到就是空的。
 *  不指定年份 = 今年；今年還沒有任何影展資料時，改給最近一個有資料的年份（回顧用）。
 *  往年的影展每年存成一個檔，選到那一年才讀 */
export async function loadFestivals(year?: number): Promise<Festival[]> {
  const thisYear = Number(todayTPE().slice(0, 4));
  const data = await loadServed<FestivalFile>("festival", FESTIVAL_URL, 24 * 14, (d) => Array.isArray(d.festivals)).catch(() => null);
  festivalsNow = festivalSort(data ? data.festivals : []);
  const years = new Set<number>((data && Array.isArray(data.years) ? data.years : []).filter((y) => y >= 2000 && y <= thisYear && (y !== thisYear || festivalsNow.length > 0)));
  if (festivalsNow.length) years.add(thisYear);
  festivalYearsNow = Array.from(years).sort((a, b) => b - a);
  const want = year && festivalYearsNow.indexOf(year) >= 0 ? year : festivalsNow.length ? thisYear : festivalYearsNow[0] || thisYear;
  if (want === thisYear) return festivalsNow;
  const old = await loadServed<FestivalFile>(`festival-${want}`, FESTIVAL_URL.replace(/\.json$/, `-${want}.json`), 24 * 30, (d) => Array.isArray(d.festivals)).catch(() => null);
  return festivalSort(old ? old.festivals : []);
}
/** 有影展資料的年份，新的在前（要先 loadFestivals 過） */
export const festivalYears = (): number[] => festivalYearsNow;
/** 「影展」分類要不要出現：今年有影展，或有往年的可以回顧 */
export const festivalsAny = (): boolean => festivalsNow.length > 0 || festivalYearsNow.length > 0;
/** 用代碼找影展（代碼最後帶年份，往年的也找得到） */
export async function festivalFind(id: string): Promise<Festival | null> {
  const y = Number((id.match(/-(\d{4})$/) || [])[1]) || 0;
  return (await loadFestivals(y || undefined)).find((f) => f.id === id) || null;
}
/** 影展期間的短寫法：「6/26–7/7」 */
export function festivalPeriod(f: Festival): string {
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return `${md(f.start)}–${md(f.end)}`;
}
/** 把影展分成兩組給畫面分開列：還沒結束的（進行中、即將開始）和已經結束的；空的那組不出現 */
export function festivalGroups(list: Festival[]): { title: string; past: boolean; items: Festival[] }[] {
  const live = list.filter((f) => festivalState(f) !== "past");
  const past = list.filter((f) => festivalState(f) === "past");
  return [
    { title: "進行中・即將開始", past: false, items: live },
    { title: "已結束（回顧）", past: true, items: past },
  ].filter((g) => g.items.length > 0);
}
/** 影展分成「進行中・即將開始」和「已結束」兩頁，一次只看一頁（已結束的不跟進行中的排在一起）。
 *  tab：使用者點的那一頁（空的 = 看選中的影展在哪一頁；都沒選就先看還沒結束的，沒有才看已結束的）。
 *  回傳兩頁的名稱與個數、現在在哪一頁、這一頁的影展、選中的那一個 */
export function festivalPick(list: Festival[], tab: string, festId: string): { tabs: { id: string; label: string; count: number }[]; tab: string; items: Festival[]; f: Festival | null } {
  const live = list.filter((f) => festivalState(f) !== "past");
  const past = list.filter((f) => festivalState(f) === "past");
  const tabs = [
    { id: "live", label: "進行中・即將開始", count: live.length },
    { id: "past", label: "已結束", count: past.length },
  ].filter((t) => t.count > 0);
  const picked = list.find((f) => f.id === festId) || null;
  const where = (f: Festival) => (festivalState(f) === "past" ? "past" : "live");
  const at = tabs.some((t) => t.id === tab) ? tab : picked ? where(picked) : live.length ? "live" : "past";
  const items = at === "past" ? past : live;
  return { tabs, tab: at, items, f: (picked && items.indexOf(picked) >= 0 ? picked : items[0]) || null };
}
/** 選單上一個影展的說明：還沒結束的寫狀態（進行中／幾月幾日開始），已結束的寫期間 */
export const festivalChipNote = (f: Festival): string => (festivalState(f) === "past" ? festivalPeriod(f) : festivalStateLabel(f));
/** 選中的影展那一行狀態：「已結束｜2026/6/26–7/7」「進行中｜2026/11/6–11/22」 */
export const festivalStatusLine = (f: Festival): string => `${festivalStateLabel(f)}｜${f.start.slice(0, 4)}/${festivalPeriod(f)}`;
/** 這次執行已經讀到的影展（沒讀過是空的） */
export const festivalsReady = (): Festival[] => festivalsNow;
/** 影展有場次的日期（整個影展期間；已經結束的影展也列，可以回頭看） */
export function festivalDates(f: Festival): string[] {
  return Array.from(new Set(f.sessions.map((x) => x.date))).sort();
}
/** 一進來先看哪一天：影展期間是今天，還沒開始是第一天，已經結束也是第一天 */
export function festivalDefaultDate(f: Festival): string {
  const dates = festivalDates(f);
  const today = todayTPE();
  return dates.indexOf(today) >= 0 ? today : dates.find((d) => d > today) || dates[0] || "";
}
/** 影展名稱後面的狀態說明：「進行中」「6/26 開始」「已結束」 */
export function festivalStateLabel(f: Festival): string {
  const st = festivalState(f);
  return st === "now" ? "進行中" : st === "past" ? "已結束" : `${Number(f.start.slice(5, 7))}/${Number(f.start.slice(8, 10))} 開始`;
}
/** 場地的顯示名稱：官網只寫「MUVIE」「台北信義威秀」，補成看得懂的；影廳接在後面 */
export function festivalPlace(x: { venue: string; room: string }): string {
  const v = /^MUVIE$/i.test(x.venue) ? "MUVIE CINEMAS" : x.venue;
  const room = /^[A-Za-z0-9 ]+$/.test(x.room) ? `${x.room} 廳` : x.room; // 只有英數的廳名（TITAN）補上「廳」；「3F放映廳」「2F放映室」原樣
  return [v, room].filter(Boolean).join(" ");
}
/** 影展的某一天：每部片一筆，附當天的場次（依第一場的時間排） */
export function festivalDay(f: Festival, date: string): { film: FestivalFilm; sessions: FestivalSession[] }[] {
  const by: Record<string, FestivalSession[]> = {};
  for (const x of f.sessions) if (x.date === date) (by[x.film] ||= []).push(x);
  const film = (id: string) => f.films.find((m) => m.id === id) || { id, title: "（片名未提供）", mins: 0, rating: "", url: f.site };
  return Object.keys(by)
    .map((id) => ({ film: film(id), sessions: by[id].sort((a, b) => a.time.localeCompare(b.time)) }))
    .sort((a, b) => a.sessions[0].time.localeCompare(b.sessions[0].time) || a.film.title.localeCompare(b.film.title));
}
/** 一部片在影展期間的所有場次 */
export function festivalFilmSessions(f: Festival, filmId: string): FestivalSession[] {
  return f.sessions.filter((x) => x.film === filmId).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
/** 清單上每一列的兩行說明：分級｜片長｜這天幾場；時間與影廳 */
export function festivalLines(film: FestivalFilm, sessions: FestivalSession[]): [string, string] {
  return [
    [film.rating, film.mins ? `${film.mins} 分` : "", `這天 ${sessions.length} 場`].filter(Boolean).join("｜"),
    sessions.map((x) => `${x.time} ${festivalPlace(x)}`).join("、"),
  ];
}
/** 在這一年的所有影展裡用片名找片（不分日期）：每部片一筆，附它在那個影展的所有場次 */
export function festivalSearch(list: Festival[], query: string): { f: Festival; film: FestivalFilm; sessions: FestivalSession[] }[] {
  const k = query.trim().toLowerCase().replace(/臺/g, "台");
  if (!k) return [];
  const out: { f: Festival; film: FestivalFilm; sessions: FestivalSession[] }[] = [];
  for (const f of list) for (const film of f.films) if (film.title.toLowerCase().replace(/臺/g, "台").indexOf(k) >= 0) out.push({ f, film, sessions: festivalFilmSessions(f, film.id) });
  return out;
}
/** 搜尋結果每一列的兩行說明：分級｜片長｜共幾場；哪個影展、哪幾天 */
export function festivalSearchLines(f: Festival, film: FestivalFilm, sessions: FestivalSession[]): [string, string] {
  const days = Array.from(new Set(sessions.map((x) => `${Number(x.date.slice(5, 7))}/${Number(x.date.slice(8, 10))}`)));
  return [
    [film.rating, film.mins ? `${film.mins} 分` : "", `共 ${sessions.length} 場`].filter(Boolean).join("｜"),
    [f.name, days.slice(0, 4).join("、") + (days.length > 4 ? " 等" : "")].filter(Boolean).join("｜"),
  ];
}
/** 影展場地對應到 App 裡的影城（地址、導航用）；對不到就給一個只有名字的 */
export function festivalCinema(x: { venue: string; room: string }, cinemas: Cinema[], f: Festival): Cinema {
  const v = x.venue.replace(/影城$/, "");
  const hit = /^MUVIE$/i.test(v)
    ? cinemas.find((c) => /MUVIE/i.test(c.name) && /台北|松仁/.test(c.name + c.district)) || cinemas.find((c) => /MUVIE/i.test(c.name))
    : cinemas.find((c) => c.name.replace(/影城$/, "") === v) || cinemas.find((c) => v.length >= 4 && c.name.indexOf(v) >= 0);
  return hit || { id: "fest-" + x.venue, name: festivalPlace({ venue: x.venue, room: "" }) || f.name, city: "", district: "", source: "tw", url: f.site };
}
/** 分頁列上「影展」那一顆的小字：有進行中的寫「進行中」，否則是最近要開始的日期，都結束了寫「回顧」 */
export function festivalNote(list: Festival[]): string {
  if (list.some((f) => festivalState(f) === "now")) return "進行中";
  const next = list.filter((f) => festivalState(f) === "soon").map((f) => f.start).sort()[0] || "";
  return next ? `${Number(next.slice(5, 7))}/${Number(next.slice(8, 10))} 開始` : list.length || festivalYearsNow.length ? "回顧" : "";
}
/** 影展清單下方的說明 */
export function festivalFooter(f: Festival): string {
  const past = festivalState(f) === "past" ? "這個影展已經結束，場次留著給你回頭看。" : "";
  return `${past}場次來自${f.source}${festivalState(f) === "past" ? "" : `，${f.ticketing ? `購票會開啟${f.ticketing}` : "購票請到官網"}，是否售完請以售票頁為準`}。影展的片名在院線上映時可能不同。`;
}

// ───────────────────────── 距離 ─────────────────────────

export interface LatLng {
  lat: number;
  lng: number;
}

/** 兩點直線距離（公里） */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function cinemaPos(c: Cinema): LatLng | null {
  const g = GEO[c.id];
  return g ? { lat: g[0], lng: g[1] } : null;
}

/** 依距離排序；沒有座標的影城排最後 */
export function nearest(cinemas: Cinema[], me: LatLng, limit = 20): { cinema: Cinema; km: number | null }[] {
  return cinemas
    .map((c) => {
      const p = cinemaPos(c);
      return { cinema: c, km: p ? distanceKm(me, p) : null };
    })
    .sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9))
    .slice(0, limit);
}

export function kmLabel(km: number | null | undefined): string {
  if (km === null || km === undefined) return "";
  return km < 1 ? `${Math.round(km * 1000)} 公尺` : `${km < 10 ? km.toFixed(1) : Math.round(km)} 公里`;
}

// ───────────────────────── 現在有什麼可以看 ─────────────────────────

export interface TimeWindow {
  id: string;
  label: string;
  /** 分鐘，從 00:00 起算；凌晨場用 24:00 之後表示 */
  from: number;
  to: number;
  todayOnly?: boolean;
}

export const WINDOWS: TimeWindow[] = [
  { id: "soon", label: "接下來 3 小時", from: -1, to: -1, todayOnly: true },
  { id: "morning", label: "中午前", from: 0, to: 12 * 60 },
  { id: "afternoon", label: "下午 12–17 點", from: 12 * 60, to: 17 * 60 },
  { id: "evening", label: "晚上 17–21 點", from: 17 * 60, to: 21 * 60 },
  { id: "night", label: "深夜 21 點後", from: 21 * 60, to: 29 * 60 },
  { id: "all", label: "整天", from: 0, to: 29 * 60 },
];

/** 場次在片單日的第幾分鐘；凌晨場（00:00–04:59）算到 24 點之後 */
export function showMinute(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (isLate(t) ? h + 24 : h) * 60 + m;
}

export interface Hit {
  cinema: Cinema;
  movie: Movie;
  version: Version;
  time: string;
  date: string;
  km: number | null;
  day?: string; // 查的是哪一天（複選多天時用來分日期顯示；凌晨場算前一個營業日）
  ctx: { booking: string; sourceUrl: string; address: string };
}

/** 在多間影城裡找出某天、某時段開演的所有場次 */
export async function findShowtimes(
  scope: { cinema: Cinema; km: number | null }[],
  date: string,
  win: TimeWindow,
  format: Format | "" = "",
  onProgress?: (done: number, total: number) => void
): Promise<{ hits: Hit[]; failed: string[]; noData: string[] }> {
  // 要查哪幾個營業日、各自的時段。一般只有一段；
  // 過了午夜查「接下來 3 小時」時，正在演的凌晨場屬於「前一個營業日」的片單，所以要查前一天（跨過清晨 5 點的部分才查今天）
  let plans: { date: string; from: number; to: number }[] = [{ date, from: win.from, to: win.to }];
  if (win.id === "soon") {
    const hm = nowHM();
    const now = showMinute(hm); // 凌晨是 24:00 之後
    if (isLate(hm) && date === todayTPE()) {
      const dayEnd = 29 * 60; // 營業日到清晨 5 點
      plans = [{ date: addDays(date, -1), from: now, to: Math.min(now + 180, dayEnd) }];
      if (now + 180 > dayEnd) plans.push({ date, from: 5 * 60, to: now + 180 - 24 * 60 });
    } else {
      plans = [{ date, from: now, to: now + 180 }];
    }
  }
  const hits: Hit[] = [];
  const failed = new Set<string>();
  const noData = new Set<string>();
  let done = 0;
  const queue = scope.slice();
  async function worker() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const own = lateOnOwnDate(item.cinema.source);
      for (const plan of plans) {
        // 要讀哪幾天的片單：一般就是營業日那天；場次通的凌晨場在隔天的片單上，時段跨過午夜時要多讀一天
        const pages: { page: string; late: boolean | null }[] = own
          ? [{ page: plan.date, late: false }, ...(plan.to > 24 * 60 ? [{ page: addDays(plan.date, 1), late: true }] : [])]
          : [{ page: plan.date, late: null }];
        for (const pg of pages) {
          if (own && !pg.late && plan.from >= 24 * 60) continue; // 只要凌晨的部分，不用讀當天
          try {
            const r = await moviesOf(item.cinema, pg.page);
            for (const m of r.movies)
              for (const v of filterVersions(m.versions, format))
                for (const t of v.times) {
                  if (pg.late !== null && isLate(t) !== pg.late) continue;
                  const min = showMinute(t);
                  if (min >= plan.from && min < plan.to)
                    hits.push({ cinema: item.cinema, movie: m, version: v, time: t, date: pg.page, km: item.km, ctx: { booking: r.booking, sourceUrl: r.sourceUrl, address: r.address } });
                }
          } catch (_) {
            // 分清楚「來源沒有這天的資料」和「真的讀不到」：影城頁讀得到、只是沒列這一天，就不算失敗
            let known: string[] | null = null;
            try {
              known = (await datesOf(item.cinema)).dates;
            } catch (_) {}
            if (known && known.indexOf(pg.page) < 0) {
              if (pg.page === date) noData.add(item.cinema.name); // 前後一天的片單還沒有或已撤掉是常態，不用提示
            } else failed.add(item.cinema.name);
          }
        }
      }
      onProgress && onProgress(++done, scope.length);
    }
  }
  await Promise.all([0, 1, 2, 3, 4, 5].map(worker)); // 同時最多 6 間，避免一次打太多網站
  hits.sort((a, b) => showMinute(a.time) - showMinute(b.time) || (a.km ?? 1e9) - (b.km ?? 1e9));
  return { hits, failed: Array.from(failed), noData: Array.from(noData).filter((n) => !failed.has(n)) };
}

/** 複選版：多個日期 × 多個時段 × 多種特殊廳一起找（影城的片單有快取，同一間同一天只會讀一次）。
 *  時段沒選＝整天；「接下來 3 小時」只對今天有效；特殊廳沒選＝不限，選了幾種就是「其中任一種」 */
export async function findShowtimesMulti(
  scope: { cinema: Cinema; km: number | null }[],
  dates: string[],
  winIds: string[],
  formats: Format[] = []
): Promise<{ hits: Hit[]; failed: string[]; noData: string[] }> {
  const today = todayTPE();
  const days = Array.from(new Set(dates.length ? dates : [today])).sort();
  let wins = WINDOWS.filter((w) => winIds.indexOf(w.id) >= 0);
  if (!wins.length || wins.some((w) => w.id === "all")) wins = WINDOWS.filter((w) => w.id === "all");
  const seen = new Set<string>();
  const hits: Hit[] = [];
  const failed = new Set<string>();
  const noData = new Set<string>();
  for (const day of days) {
    // 「接下來 3 小時」只有今天有意義；其他天如果只選了它，就不查那一天
    const use = wins.filter((w) => !w.todayOnly || day === today);
    for (const w of use) {
      const r = await findShowtimes(scope, day, w, "");
      for (const h of r.hits) {
        if (formats.length && !formatsOf(h.version.label).some((f) => formats.indexOf(f) >= 0)) continue;
        const k = [h.cinema.id, h.date, h.movie.title, h.version.label, h.time].join("|");
        if (seen.has(k)) continue; // 時段重疊（例如同時選了「接下來 3 小時」和「晚上」）
        seen.add(k);
        hits.push({ ...h, day });
      }
      r.failed.forEach((n) => failed.add(n));
      r.noData.forEach((n) => noData.add(n));
    }
  }
  hits.sort((a, b) => (a.day || "").localeCompare(b.day || "") || showMinute(a.time) - showMinute(b.time) || (a.km ?? 1e9) - (b.km ?? 1e9));
  return { hits, failed: Array.from(failed), noData: Array.from(noData).filter((n) => !failed.has(n)) };
}
/** 複選後標題列用的短摘要（只有一行的空間）：「11/22｜晚上 17–21 點」「11/22–11/24｜2 個時段」「3 天｜整天」 */
export function multiLabel(dates: string[], winIds: string[]): string {
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const ds = dates.slice().sort();
  const run = ds.every((d, i) => !i || d === addDays(ds[i - 1], 1)); // 連續的幾天
  const day = ds.length === 1 ? md(ds[0]) : run ? `${md(ds[0])}–${md(ds[ds.length - 1])}` : `${ds.length} 天`;
  const wins = WINDOWS.filter((w) => winIds.indexOf(w.id) >= 0);
  const w = !wins.length || wins.some((x) => x.id === "all") ? "整天" : wins.length === 1 ? wins[0].label : `${wins.length} 個時段`;
  return `${day}｜${w}`;
}
/** 完整的查詢條件（放在內文，可以換行）：「日期：11/22、11/24\n時段：晚上 17–21 點、深夜 21 點後」 */
export function multiDetail(dates: string[], winIds: string[]): string {
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const wins = WINDOWS.filter((w) => winIds.indexOf(w.id) >= 0);
  const w = !wins.length || wins.some((x) => x.id === "all") ? "整天" : wins.map((x) => x.label).join("、");
  return `日期：${dates.slice().sort().map(md).join("、")}\n時段：${w}`;
}

/** 把結果依電影分組，場次多的排前面 */
export function groupByMovie(hits: Hit[]): { title: string; runtime: number; rating?: string; hits: Hit[] }[] {
  // 同一部片各來源的片名寫法不同（半形／全形冒號、空白、異體字）：用去掉標點空白的片名歸組，不然會被拆成兩部
  const map: Record<string, { title: string; runtime: number; rating?: string; hits: Hit[] }> = {};
  for (const h of hits) {
    const key = normTitle(h.movie.title) || h.movie.title;
    const g = map[key] || (map[key] = { title: h.movie.title, runtime: h.movie.runtime, rating: h.movie.rating, hits: [] });
    if (!g.runtime && h.movie.runtime) g.runtime = h.movie.runtime;
    if (!g.rating && h.movie.rating) g.rating = h.movie.rating;
    g.hits.push(h);
  }
  return Object.values(map).sort((a, b) => b.hits.length - a.hits.length || showMinute(a.hits[0].time) - showMinute(b.hits[0].time));
}

/** 戲院官網的片名常把英文片名接在中文後面（誠品：「黑球 The Black Ball」）：拆成中文、英文兩段；不是這種寫法回傳 null */
export function splitZhEnTitle(title: string): { zh: string; en: string } | null {
  const cut = String(title || "").match(/^(.*[\u4e00-\u9fff][^A-Za-z]*?)\s+([A-Za-z][\x20-\x7e’‘“”：，！？·]*)$/);
  return cut && cut[1].trim() ? { zh: cut[1].trim(), en: cut[2].trim() } : null;
}
/** 在電影清單（場次通的片單）上找這個片名是哪一部：片名相同 → 去掉裝飾字相同 → 「中文＋英文」拆開後中文相同。
 *  最後一種怕把「XX Part Two」這種續集併進第一集，要再對得上一項才算同一部：英文片名相同，或片長只差 3 分鐘以內 */
export function findListedMovie(list: TwMovie[], title: string, runtime = 0): TwMovie | undefined {
  const k = normTitle(title), b = normTitle(baseTitle(title));
  const hit = list.find((m) => normTitle(m.title) === k) || list.find((m) => normTitle(baseTitle(m.title)) === b);
  if (hit) return hit;
  // 「中文＋英文」：每一個空白都試著當分界（左邊要有中文、右邊要有英文字母而且沒有中文），
  // 這樣中文片名裡有數字或英文（「28年毀滅倒數 28 Years Later」）、英文有重音字母（Amélie）的也拆得開
  const t = String(title || "").trim();
  for (let i = t.indexOf(" "); i > 0; i = t.indexOf(" ", i + 1)) {
    const left = t.slice(0, i).trim(), right = t.slice(i + 1).trim();
    if (!/[\u4e00-\u9fff]/.test(left) || !/[A-Za-z]/.test(right) || /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(right)) continue;
    const zh = normTitle(baseTitle(left)), en = normTitle(right);
    if (!zh) continue;
    const m = list.find((x) => {
      if (normTitle(x.title) !== zh && normTitle(baseTitle(x.title)) !== zh) return false;
      const men = normTitle(x.en || "");
      return (!!men && !!en && (men === en || men.indexOf(en) >= 0 || en.indexOf(men) >= 0)) || (runtime > 0 && x.runtime > 0 && Math.abs(runtime - x.runtime) <= 3);
    });
    if (m) return m;
  }
  return undefined;
}
/** 官網來源的戲院（誠品、光點…）：片名換成電影清單上那一部的片名，這樣戲院頁、場次頁、行事曆用的都是同一個片名，
 *  海報、評分、簡介、類別才會跟那部片的電影頁是同一份資料（見 CLAUDE.md「同一部電影，只有一份資料」）。
 *  清單上沒有這部片（只有這間戲院在演）：照官網原本的片名，不硬拆。
 *  換完片名後同一天變成同名的幾筆（官網把不同版本列成兩部）合成一筆 */
async function officialTitles(r: MultiDay, ident?: Record<string, OfficialIdent>): Promise<MultiDay> {
  const list = await loadMovies().catch(() => [] as TwMovie[]);
  const schedules: Record<string, Movie[]> = {};
  for (const day of Object.keys(r.schedules)) {
    const out: Movie[] = [];
    for (const m of r.schedules[day]) {
      const tw = list.length ? findListedMovie(list, m.title, m.runtime) : undefined;
      // 片單上沒有：看伺服器有沒有認出是哪一部（用英文片名＋片長向 TMDB 確認過，再對回即將上映／歷年資料裡的片名）
      const rec = tw ? undefined : ident && ident[`${m.title}|${m.runtime || 0}`];
      const title = tw ? tw.title : rec && rec.t ? rec.t : m.title; // 都認不出來的照官網原本的寫法（硬拆可能把「沙丘 Part Two」變成「沙丘」）
      if (rec && rec.t && (rec.id || rec.p || rec.g || rec.o)) officialIdents[communityKey(rec.t)] = rec;
      const deco = ident && ident[`${m.title}|${m.runtime || 0}`] ? ident[`${m.title}|${m.runtime || 0}`].d || "" : ""; // 活動字樣標在版本上（同一部片的一般場和 QA 場才分得清）
      const fixed: Movie = { ...m, title, ...(rec && rec.rel ? { release: rec.rel } : {}), ...(tw ? { runtime: tw.runtime || m.runtime, rating: tw.rating || m.rating } : {}) /* 片長、分級也用電影清單上那一筆 */, versions: m.versions.map((v) => ({ ...v, label: deco ? `${deco}・${v.label}` : v.label, times: v.times.slice() })) };
      const same = out.find((x) => normTitle(x.title) === normTitle(title));
      if (!same) { out.push(fixed); continue; }
      for (const v of fixed.versions) {
        const sv = same.versions.find((x) => x.label === v.label);
        if (!sv) same.versions.push(v); else for (const t of v.times) if (sv.times.indexOf(t) < 0) sv.times.push(t);
      }
      for (const v of same.versions) v.times.sort();
    }
    schedules[day] = out;
  }
  return { ...r, schedules };
}
/** 這部片在官網來源的戲院（誠品、光點、真善美…）哪幾天有場次：日期 → 那幾間戲院（格式跟場次通電影頁的影城一樣）。
 *  場次通的電影頁只有它自己收錄的影城；這幾間要另外從官網的時刻表找，電影頁才看得到全部有演的地方。
 *  片名用的是換成電影清單上那一部之後的（見 officialTitles），所以直接比片名就對得上 */
const offForMem: Record<string, { at: number; job: Promise<Record<string, TwMovieCinema[]>> }> = {};
/** 同一部片、同樣的日期兩分鐘內問過就用同一份。電影頁是「先畫、讀好再補畫」：補畫那一次如果又重新讀，
 *  慢一點的來源永遠趕不上，官網戲院就一直補不上去（清單算了這幾間、電影頁卻沒有） */
export function officialCinemasFor(title: string, dates: string[]): Promise<Record<string, TwMovieCinema[]>> {
  const key = communityKey(title) + "|" + dates.join(",");
  const hit = offForMem[key];
  if (hit && Date.now() - hit.at < 120e3) return hit.job;
  const job = officialCinemasRead(title, dates);
  offForMem[key] = { at: Date.now(), job };
  job.catch(() => { if (offForMem[key] && offForMem[key].job === job) delete offForMem[key]; });
  return job;
}
async function officialCinemasRead(title: string, dates: string[]): Promise<Record<string, TwMovieCinema[]>> {
  const ck = communityKey(title), nk = normTitle(title);
  const out: Record<string, TwMovieCinema[]> = {};
  await Promise.all(EXTRA.map(async (c) => {
    // 一間讀太久（官網慢、要手機自己讀）就先不等它：最多 4 秒
    const md = await Promise.race([multiDay(c).catch(() => null), delay(4000).then(() => null)]);
    if (!md) return;
    for (const date of dates) {
      const mv = (md.schedules[date] || []).find((x) => normTitle(x.title) === nk || communityKey(x.title) === ck);
      if (!mv || !mv.versions.length) continue;
      (out[date] ||= []).push({ id: c.id, name: c.name, city: c.city, district: c.district || "", address: c.address || "", versions: mv.versions.map((v) => ({ ...v, times: v.times.slice() })), full: true });
    }
  }));
  // 只有開眼電影網有的戲院（微風、哈拉、美麗新、各地的獨立戲院…三十幾間）：用伺服器抓好的那一份（只有今天、明天），
  // 不一間一間去讀開眼（太慢）。開眼的片名寫法跟場次通差在標點、全形半形的也算同一部
  try {
    const at = (await Promise.race([loadAtData().catch(() => null), delay(3000).then(() => null)])) || servedStale<AtData>("at-data"); // 過了保鮮期的也拿來看（只會用到今天、明天還在的那幾天）
    if (at && at.days) {
      const cs = (await loadCinemas().catch(() => [] as Cinema[])).filter((c) => c.source === "at");
      const same = (t: string) => normTitle(t) === nk || communityKey(t) === ck || looseSameFilm(title, t) >= 1;
      for (const c of cs) {
        const days = at.days[c.id.replace(/^at-/, "")] || {};
        for (const date of dates) {
          const day = days[date];
          const mv = day && day.movies ? day.movies.find((x) => same(x.title)) : undefined;
          if (!mv || !mv.versions.length) continue;
          (out[date] ||= []).push({ id: c.id, name: c.name, city: c.city, district: c.district || "", address: day.address || c.address || "", versions: mv.versions.map((v) => ({ ...v, times: v.times.slice() })), full: true });
        }
      }
    }
  } catch (_) {}
  return out;
}
/** 幫每一組（一部片）找出電影清單上對應的那部片，畫面才能從片名連到電影頁（簡介、所有影城的場次）。
 *  片名對不上（官網來源的戲院用的片名不同）或清單讀不到的，就沒有 movie */
export async function linkMovies<T extends { title: string }>(groups: T[]): Promise<(T & { movie?: TwMovie })[]> {
  const list = await loadMovies().catch(() => [] as TwMovie[]);
  const linked = groups.map((g) => {
    const movie = findListedMovie(list, g.title, Number((g as { runtime?: number }).runtime) || 0);
    return movie ? { ...g, movie } : g;
  }) as (T & { movie?: TwMovie; hits?: Hit[]; runtime?: number; rating?: string })[];
  // 對到電影清單上「同一部片」的幾組合成一組（片名帶「特別場」「4K修復版」之類的字，場次通當成同一部）：
  // 片名、片長、分級一律用電影清單上那一筆，大家看到的都一樣；場次合在一起照時間排
  const out: typeof linked = [];
  const bySlug: Record<string, (typeof linked)[number]> = {};
  for (const g of linked) {
    const m = g.movie;
    if (!m) { out.push(g); continue; }
    const first = bySlug[m.slug];
    if (first) {
      if (first.hits && g.hits) first.hits = first.hits.concat(g.hits).sort((a, b) => (a.day || a.date).localeCompare(b.day || b.date) || showMinute(a.time) - showMinute(b.time));
      if (!first.runtime && g.runtime) first.runtime = g.runtime;
      if (!first.rating && g.rating) first.rating = g.rating;
      continue;
    }
    const one = { ...g, title: m.title, ...(m.runtime ? { runtime: m.runtime } : {}), ...(m.rating ? { rating: m.rating } : {}) };
    bySlug[m.slug] = one;
    out.push(one);
  }
  if (out.every((g) => g.hits)) out.sort((a, b) => (b.hits as Hit[]).length - (a.hits as Hit[]).length || showMinute((a.hits as Hit[])[0].time) - showMinute((b.hits as Hit[])[0].time));
  return out as (T & { movie?: TwMovie })[];
}
/** 在「現在有什麼可以看」的結果裡再搜尋：片名（或英文片名）符合的整部留下；
 *  片名不符合的，只留影城名稱或廳別版本符合的那幾場（例如打「信義」「IMAX」）。空字串 = 不篩 */
export function nowFilter<T extends { title: string; hits: Hit[]; movie?: TwMovie }>(groups: T[], query: string): T[] {
  const k = query.trim().toLowerCase().replace(/臺/g, "台");
  if (!k) return groups;
  const has = (s: string) => String(s || "").toLowerCase().replace(/臺/g, "台").indexOf(k) >= 0;
  const out: T[] = [];
  for (const g of groups) {
    if (has(g.title) || has(g.movie?.en || "")) { out.push(g); continue; }
    const hits = g.hits.filter((h) => has(h.cinema.name) || has(h.version.label) || has(h.cinema.city || ""));
    if (hits.length) out.push({ ...g, hits });
  }
  return out;
}
/** 「現在有什麼可以看」每部片標題列的說明：幾場｜片長｜分級 */
export const nowGroupLine = (g: { hits: unknown[]; runtime?: number; rating?: string }): string =>
  [`${g.hits.length} 場`, g.runtime ? `${g.runtime} 分鐘` : "", g.rating || ""].filter(Boolean).join("｜");

// ───────────────────────── 評分：IMDb、爛番茄、爆米花 ─────────────────────────
// 不需要 TMDB 金鑰：IMDb 的搜尋建議可以直接用中文片名找到 tt 編號；有金鑰時改用 TMDB 對應的 IMDb 編號，比較準。

export interface Ratings {
  imdb?: { score: number; votes: number; url: string };
  tomato?: { score: number; certified: boolean; url: string; avg?: number; count?: number }; // 番茄指數（影評）：avg = 影評平均（滿分 10）；count = 幾則影評
  popcorn?: { score: number; url: string; certified?: boolean; avg?: number; count?: string }; // 爆米花指數（觀眾）：certified = 認證熱門；avg = 觀眾平均（滿分 5）；count = 評分人數級距
  err?: string; // 查詢失敗的原因（不會存進快取，方便回報問題）
}
/** 把例外變成一句看得懂的話（不把 JSON、HTML 內容印到畫面上） */
const errText = (e: unknown): string => {
  const m = String((e as Error)?.message || e || "");
  if (/JSON|Unexpected|Unrecognized|token|SyntaxError|<|\{/i.test(m)) return "回傳的內容不是預期格式";
  if (/time|network|offline|connect|cancel|host|SSL|TLS|socket/i.test(m)) return "連線失敗";
  return m.replace(/[{}"\[\]]/g, "").trim().slice(0, 40) || "讀取失敗";
};

const IMDB_GQL = "https://api.graphql.imdb.com/";
export interface Ident { id: string; name: string; year: number }

/** 找 IMDb 編號（同時拿到英文片名與年份，給爛番茄用）：有金鑰走 TMDB，否則用 IMDb 搜尋建議 */
async function identify(title: string, en: string | undefined, errs: string[], yearHint = 0): Promise<Ident | null> {
  const token = ((await loadSettings()).tmdbToken || "").trim();
  // 有開眼的上映年份時，只接受年份相差 1 年內的結果，避免同名的舊片、紀錄片被當成這部（對不到就顯示「-」）
  const okYear = (y: number) => !yearHint || !y || Math.abs(y - yearHint) <= 1;
  // IMDb 搜尋建議：一次請求、很小，手機上最快
  const viaImdb = (async (): Promise<Ident | null> => {
    for (const q of [en, ...searchTitles(title)].filter(Boolean) as string[]) {
      const key = q.toLowerCase().replace(/[\\/?#%]/g, " ").trim();
      try {
        const r = await platform().fetchText(`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(key)}.json`, { "User-Agent": UA });
        const d = (JSON.parse(r.body).d || []) as any[];
        // 年份對不上、但英文片名一字不差的也算（沒標「重映」字樣的舊片重映：《超人再起》2006 年的片 2026 年重映）
        const sameName = (x: any) => !!en && q === en && normEn(String(x.l || "")) === normEn(en);
        const hit = d.find((x) => /^tt/.test(x.id) && (x.qid === "movie" || x.qid === "tvMovie" || x.qid === "video") && (okYear(Number(x.y) || 0) || sameName(x)));
        if (hit) return { id: hit.id, name: String(hit.l || en || ""), year: Number(hit.y) || 0 };
      } catch (e) {
        errs.push("IMDb 搜尋暫時讀不到");
      }
    }
    return null;
  })();
  if (!token) return viaImdb;
  // 有金鑰：TMDB 對應的 IMDb 編號比較準，但要 2～3 次請求；跟 IMDb 搜尋同時查，TMDB 2.5 秒內沒回就先用 IMDb 的結果
  const viaTmdb = (async (): Promise<Ident | null> => {
    try {
      const hit = await tmdbFind(title, token);
      if (hit) {
        const [ids, d] = await Promise.all([tmdb(`/movie/${hit.id}/external_ids`, token), tmdb(`/movie/${hit.id}?language=en-US`, token)]);
        const year = Number(String(d?.release_date || "").slice(0, 4)) || 0;
        if (ids?.imdb_id && okYear(year)) return { id: String(ids.imdb_id), name: d?.title || d?.original_title || en || "", year };
      }
    } catch (e) {
      errs.push("TMDB 暫時讀不到");
    }
    return null;
  })();
  const first = await Promise.race([viaTmdb, delay(2500).then(() => "slow" as const)]);
  if (first && first !== "slow") return first;
  return (await viaImdb) || (await viaTmdb);
}

/** 爛番茄網址猜測：英文片名 → /m/the_odyssey、/m/the_odyssey_2026 */
const rtSlug = (name: string) => name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

/** 讀爛番茄電影頁：回傳分數與頁面上的片名／年份（用來確認猜對頁） */
async function rtPage(url: string): Promise<{ critics: number; certified: boolean; audience: number; hot: boolean; avg: number; count: string; cavg: number; ccount: number; name: string; year: number } | null> {
  const r = await get(url);
  if (!r.ok) return null;
  const page = r.body;
  const j = (page.match(/<script[^>]*id="media-scorecard-json"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  if (!j) return null;
  const d = JSON.parse(j);
  const pct = (x: any) => (x && /\d/.test(String(x.scorePercent || "")) ? Number(String(x.scorePercent).replace(/\D/g, "")) : -1);
  const ld = (page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1];
  let name = "", year = 0;
  try {
    const o = ld ? JSON.parse(ld) : {};
    const m = String(o.name || "").match(/^(.*?)\s*\((\d{4})\)\s*$/);
    name = m ? m[1] : String(o.name || "");
    year = m ? Number(m[2]) : Number(String(o.dateCreated || "").slice(0, 4)) || 0;
  } catch (_) {}
  return { critics: pct(d.criticsScore), certified: !!d.criticsScore?.certified, audience: pct(d.audienceScore), hot: !!d.audienceScore?.certified, avg: Number(d.audienceScore?.averageRating) || 0, count: String(d.audienceScore?.bandedRatingCount || "").slice(0, 60), cavg: Number(d.criticsScore?.averageRating) || 0, ccount: Number(d.criticsScore?.reviewCount || d.criticsScore?.ratingCount) || 0, name, year };
}

const normEn = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** 爛番茄：先直接猜網址（快），猜不到再用搜尋頁 */
/** 直接讀一部片的爛番茄頁（已經知道網址時用；資料流程補影評平均、觀眾平均時用） */
export const rtScores = (url: string) => rtPage(url);
async function rtFind(name: string, year: number): Promise<{ url: string; s: NonNullable<Awaited<ReturnType<typeof rtPage>>> } | null> {
  const okYear = (y: number) => !year || !y || Math.abs(y - year) <= 1;
  const okName = (n: string) => !n || normEn(n) === normEn(name) || normEn(n).startsWith(normEn(name));
  const slug = rtSlug(name);
  if (slug) {
    const urls = [`https://www.rottentomatoes.com/m/${slug}`, ...(year ? [`https://www.rottentomatoes.com/m/${slug}_${year}`] : [])];
    const pages = await Promise.all(urls.map((u) => rtPage(u).catch(() => null)));
    // 有年份的網址比較明確，先看它
    for (const i of pages.length > 1 ? [1, 0] : [0]) {
      const s = pages[i];
      if (s && okYear(s.year) && okName(s.name)) return { url: urls[i], s };
    }
  }
  const html = await getText(`https://www.rottentomatoes.com/search?search=${encodeURIComponent(name)}`);
  const list: { year: number; url: string; title: string }[] = [];
  for (const m of html.matchAll(/<search-page-media-row([\s\S]*?)<\/search-page-media-row>/g)) {
    const b = m[1];
    const url = (b.match(/href="(https:\/\/www\.rottentomatoes\.com\/m\/[^"]+)"[^>]*slot="title"/) || b.match(/href="(https:\/\/www\.rottentomatoes\.com\/m\/[^"]+)"/) || [])[1];
    if (!url) continue;
    const t = (b.match(/slot="title"[^>]*>\s*([^<]+?)\s*</) || [])[1] || "";
    list.push({ year: Number((b.match(/release-year="(\d*)"/) || [])[1] || 0), url, title: t.replace(/&amp;/g, "&").replace(/&#39;/g, "'") });
  }
  const pick =
    list.find((x) => normEn(x.title) === normEn(name) && okYear(x.year)) ||
    list.find((x) => year && Math.abs(x.year - year) <= 1 && normEn(x.title).includes(normEn(name)));
  if (!pick) return null;
  const s = await rtPage(pick.url);
  return s ? { url: pick.url, s } : null;
}

/** 已經確定是哪一部片（IMDb 編號、英文片名、年份）時直接查評分，不用再猜（伺服器用 TMDB 確認過的片走這裡） */
export const ratingsOfIdent = (who: Ident): Promise<Ratings> => findRatings("", undefined, undefined, who);
async function findRatings(title: string, en?: string, slug?: string, known?: Ident, mustYear = 0): Promise<Ratings> {
  const out: Ratings = {};
  const errs: string[] = [];
  const who = known || (await identify(title, en, errs, mustYear || (await atYearHint(title, slug, en))));
  if (!who) {
    out.err = errs.join("；") || "IMDb 上找不到這部片";
    return out;
  }
  // IMDb 評分與爛番茄同時查
  const imdbJob = (async () => {
    const url = `https://www.imdb.com/title/${who.id}/`;
    // 找到片但 IMDb 還沒有評分（新片、兒童片常見）：不算錯誤，畫面上就顯示「-」
    // 1) IMDb 的公開評分檔（不需要特殊標頭，手機上最穩）
    try {
      const r = await platform().fetchText(`https://p.media-imdb.com/static-content/documents/v1/title/${who.id}/ratings%3Fjsonp=imdb.rating.run:imdb.api.title.ratings/data.json`, { "User-Agent": UA });
      const j = JSON.parse(r.body.replace(/^[^{]*/, "").replace(/\)\s*$/, ""));
      if (j?.resource) {
        const score = Number(j.resource.rating) || 0;
        if (score) out.imdb = { score, votes: Number(j.resource.ratingCount) || 0, url };
        return; // 有回資料：有分就有分，沒分就是還沒有評分
      }
    } catch (_) {
      // 評分檔讀不到或不是 JSON（例如回 HTML 錯誤頁）：改用備用來源
    }
    // 2) 備用：IMDb GraphQL（需要特定標頭）
    const q = `{ title(id:"${who.id}"){ ratingsSummary{aggregateRating voteCount} } }`;
    const r = await platform().fetchText(`${IMDB_GQL}?query=${encodeURIComponent(q)}`, {
      "User-Agent": UA,
      "content-type": "application/json",
      "x-imdb-client-name": "imdb-web-next-localized",
      Referer: "https://www.imdb.com/",
    });
    if (r.status < 200 || r.status >= 300) throw new Error("status " + r.status);
    const t = JSON.parse(r.body)?.data?.title;
    const score = Number(t?.ratingsSummary?.aggregateRating) || 0;
    if (score) out.imdb = { score, votes: Number(t.ratingsSummary.voteCount) || 0, url };
    // 沒分數：IMDb 上還沒有評分，不算錯誤
  })().catch(() => errs.push("IMDb 評分暫時讀不到"));
  const rtJob = (async () => {
    if (!who.name) return;
    const f = await rtFind(who.name, who.year);
    if (!f) return;
    if (f.s.critics >= 0) out.tomato = { score: f.s.critics, certified: f.s.certified, url: f.url, ...(f.s.cavg ? { avg: f.s.cavg } : {}), ...(f.s.ccount ? { count: f.s.ccount } : {}) };
    if (f.s.audience >= 0) out.popcorn = { score: f.s.audience, url: f.url, ...(f.s.hot ? { certified: true } : {}), ...(f.s.avg ? { avg: f.s.avg } : {}), ...(f.s.count ? { count: f.s.count } : {}) };
  })().catch(() => errs.push("爛番茄暫時讀不到"));
  await Promise.all([imdbJob, rtJob]);
  if (errs.length) out.err = errs.join("；");
  return out;
}

const ratingsMem: Record<string, Promise<Ratings>> = {};
/** 評分（記在手機 3 天；查不到的下次打開再試） */
/** 年度評分總表裡這個片名的那一筆（鍵是「片名|上映年」）。同名好幾年都有的（首映、重映各一筆），
 *  用分數最齊全的那一筆（IMDb、番茄、爆米花有幾項）；一樣齊全就用比較新的那一年 */
function yearRatingByTitle(yr: YearRatings, normed: string): YearRating | null {
  let best: YearRating | null = null, bestN = -1, bestYear = "";
  for (const key of Object.keys(yr.ratings)) {
    if (!key.startsWith(normed + "|") || key.length !== normed.length + 5) continue;
    const r = yr.ratings[key], y = key.slice(-4);
    const n = (r.i ? 1 : 0) + (r.t !== undefined ? 1 : 0) + (r.p !== undefined ? 1 : 0);
    if (n > bestN || (n === bestN && y > bestYear)) { best = r; bestN = n; bestYear = y; }
  }
  return best;
}
/** 把年度評分總表的一筆換成電影頁用的格式 */
function ratingsFromYear(r: YearRating): Ratings {
  const out: Ratings = {};
  const rt = r.u ? `https://www.rottentomatoes.com/m/${r.u}` : "";
  if (r.i && r.id) out.imdb = { score: r.i, votes: r.v || 0, url: `https://www.imdb.com/title/${r.id}/` };
  if (r.t !== undefined && rt) out.tomato = { score: r.t, certified: !!r.c, url: rt, ...(r.ta ? { avg: r.ta } : {}), ...(r.tn ? { count: r.tn } : {}) };
  if (r.p !== undefined && rt) out.popcorn = { score: r.p, url: rt, ...(r.h ? { certified: true } : {}), ...(r.pa ? { avg: r.pa } : {}), ...(r.pn ? { count: r.pn + " Ratings" } : {}) };
  return out;
}
/** 這部片要不要嚴格比年份（回傳上映年；不用就是 0）。
 *  伺服器已經用片名在 TMDB 找過、對不到是哪一部的片（年度總表的 miss 名單），手機再用片名去 IMDb 猜很容易猜到片名相近的別部片
 *  （2026 的泰國片《永恆》被配到 2021 的《永恆族》：評分、海報整組都是別人的）。這種片只接受年份差一年以內的結果，對不到就顯示「-」。
 *  片名寫明是重映、修復版的不比（上映日是重映日，跟原片年份本來就對不上） */
async function strictYear(title: string, release?: string): Promise<number> {
  const yy = release && /\d{4}/.test(release) ? Number(release.slice(0, 4)) : 0;
  if (!yy || isReissue(title)) return 0;
  const yr = yearRatingsLatest || (await Promise.race([loadYearRatings().catch(() => null), delay(1500).then(() => null)]));
  return yr && yr.miss && yr.miss[yearRatingKey(title, release!)] ? yy : 0;
}
export function movieRatings(title: string, en?: string, slug?: string, release?: string): Promise<Ratings> {
  if (!release) release = releaseOf(title) || undefined; // 沒帶上映日期來問的：用票房資料裡的上映日，跟其他地方（海報、電影頁）用同一個年份
  const k = normTitle(title);
  // 同名、不同年的其實是不同電影（例如《驀然回首》2024 的 Look Back 和 2026 的另一部）。
  // 帶上映年時，快取和年度評分總表都用「片名|年」當鍵，才不會兩部互相覆蓋或對到別部的分數
  const yy = release && /\d{4}/.test(release) ? release.slice(0, 4) : "";
  const yk = yy ? k + "|" + yy : k;
  return (ratingsMem[yk] ||= (async () => {
    const read = (): Record<string, Ratings & { at: number }> => {
      try {
        return JSON.parse(cacheGet("ratings.json") || "{}") || {};
      } catch (_) {
        return {};
      }
    };
    const hit = read()[yk] as (Ratings & { at: number; v?: number; ident?: string }) | undefined;
    const has = (x: Ratings) => !!(x.imdb || x.tomato || x.popcorn);
    // 管理員確認過是 IMDb 的哪一部：直接照編號抓，蓋過伺服器和手機自己猜的（記 1 天；對應換了就重抓）
    const io = await identOver(title, release);
    if (io) {
      if (hit && hit.v === RATINGS_V && hit.ident === io.id && Date.now() - hit.at < 86400e3) return hit;
      const r = await findRatings("", undefined, undefined, { id: io.id, name: io.name, year: io.year });
      if (!r.err || has(r)) {
        const all = read();
        const { err: _e, ...keep } = r;
        all[yk] = { ...keep, at: Date.now(), v: RATINGS_V, ident: io.id } as Ratings & { at: number };
        cacheSet("ratings.json", JSON.stringify(all));
      }
      return r;
    }
    if (catalogHit(title, release)) return {} as Ratings; // 片庫的片但 TMDB 沒記 IMDb 編號：不用片名猜，寧可顯示「-」
    // 有分數記 7 天；查過但沒有任何評分（新片、演唱會）記 1 天，不用每次進電影頁都重查。
    // 舊版（比對規則改了，例如加了年份檢查）記下的一律重查，避免手機上留著對錯片的分數
    const me = await metaOf(title, release);
    // 伺服器查的時間比手機記的新：一律用伺服器的（伺服器修正過配錯的片時，手機上記著的舊分數才會跟著換掉）
    if (hit && !hit.ident && hit.v === RATINGS_V && Date.now() - hit.at < (has(hit) ? 7 : 1) * 86400e3 && !(me && me.r && me.ra && me.ra > hit.at)) return hit;
    if (me && me.r && me.ra) return me.r; // 伺服器已經查好評分（空物件 = 查過、沒有評分）
    // 已經下檔的片（伺服器的片單上沒有）：年度評分總表裡有就直接用，不用手機再去 IMDb、爛番茄各查一次。
    // 帶了上映年就用「片名|年」精準對（同名片不會對錯）；沒帶才退回只用片名找
    if (!me) {
      const yr = yearRatingsLatest || (await Promise.race([loadYearRatings().catch(() => null), delay(1500).then(() => null)]));
      const rec = yr ? ((yy && yr.ratings[yearRatingKey(title, release!)]) || yearRatingByTitle(yr, k)) : null;
      if (rec) return ratingsFromYear(rec);
    }
    // 官網來源的片、伺服器認出是哪一部了：照那個編號查，不用片名猜
    const oi = officialIdents[communityKey(title)];
    const r = oi && oi.id ? await findRatings("", undefined, undefined, { id: oi.id, name: oi.n || "", year: oi.y || 0 }) : await findRatings(title, en, slug, undefined, await strictYear(title, release));
    // 有錯（連線失敗）：不寫進手機快取（下次啟動再試），但這次執行內記住結果，重畫時不用再查
    if (!r.err || has(r)) {
      const all = read();
      for (const [key, v] of Object.entries(all)) if (Date.now() - v.at > 7 * 86400e3) delete all[key];
      const { err: _e, ...keep } = r;
      all[yk] = { ...keep, at: Date.now(), v: RATINGS_V } as Ratings & { at: number };
      cacheSet("ratings.json", JSON.stringify(all));
    }
    return r;
  })());
}
/** ratings.json 紀錄的版本：比對規則改了就加 1，讓舊紀錄重查 */
const RATINGS_V = 5; // 加了「片名|年」區分同名片：舊的快取重查

/** 評分顏色等級：good（綠）／mid（黃）／bad（紅） */
/** 番茄指數照爛番茄自己的三級：認證新鮮（爛番茄給的標章，綠）／新鮮（60% 以上，黃）／腐爛（低於 60%，紅） */
export function tomatoTier(score: number, certified?: boolean): "good" | "mid" | "bad" {
  return score < 60 ? "bad" : certified ? "good" : "mid";
}
/** 爆米花指數照爛番茄自己的三級：認證熱門（爛番茄給的標章，綠）／熱門（60% 以上，黃）／冷掉（低於 60%，紅） */
export const popcornTier = (score: number, certified?: boolean): "good" | "mid" | "bad" => (score < 60 ? "bad" : certified ? "good" : "mid");
export const popcornLabel = (score: number, certified?: boolean): string => (score < 60 ? "冷掉" : certified ? "認證熱門" : "熱門");
/** 爛番茄的評分人數級距（英文）換成短的中文：「5,000+ Verified Ratings」→「5,000+ 人評」 */
export const popcornCount = (s?: string): string => String(s || "").replace(/\s*(Verified\s+)?Ratings?/i, " 人評").replace(/Fewer than\s*/i, "不到 ").trim();
export const tomatoLabel = (score: number, certified?: boolean): string => (score < 60 ? "腐爛" : certified ? "認證新鮮" : "新鮮");
export function ratingTier(kind: "imdb" | "pct", v: number): "good" | "mid" | "bad" {
  const x = kind === "imdb" ? v * 10 : v;
  return x >= 75 ? "good" : x >= 60 ? "mid" : "bad";
}

// ───────────────────────── 片刻評分（大家一起統計） ─────────────────────────
// 後端是 Cloudflare Worker（worker/ 資料夾）：每部片一個計數器，一台手機一票，可以改票或取消。
// 片名鍵用去掉裝飾字、重映字樣後的片名，所以兩個 App、同一部片的不同場次條目都算在一起。

/** 網頁版的網址（「關於」與隱私權政策也放在這裡） */
export const SITE_URL = "https://app.twmovietime.workers.dev";
export const ABOUT_URL = SITE_URL + "/about/";
export const PRIVACY_URL = SITE_URL + "/privacy/";
export const COMMUNITY_API = "https://movie-ratings.twmovietime.workers.dev";
export interface Community {
  n: number; // 評分人數
  avg: number; // 平均（1～10 分，一位小數；沒人評分是 0）
  dist: number[]; // 1 分～10 分各幾人
  mine: number; // 這支手機給的分數（0 = 還沒評）
  tags?: Record<string, number>; // 心得標籤：代號 → 幾人選
  myTags?: string[]; // 這支手機選的心得標籤
  notes?: number; // 看得到的短評有幾則
  op?: string; // 管理員核可的海報（TMDB 路徑）
  og?: number[]; // 管理員核可的類別覆蓋（TMDB 代號）：有的話電影頁優先用它，蓋過 TMDB 的自動分類
}
/** 心得標籤：評完分可以點選的看片心得（推薦程度選一個；亮點、氛圍各最多 3 個；觀影提醒不限）。只有固定的選項、不能打字，所以不會暴雷。
 *  代號送到伺服器統計，名稱只在 App 裡；要改名稱直接改這裡，代號不要動（動了舊的統計就對不上） */
export const REVIEW_TAGS: { group: string; single?: boolean; max?: number; tags: { id: string; label: string }[] }[] = [
  { group: "推薦程度", single: true, tags: [{ id: "stream", label: "等串流就好" }, { id: "cinema", label: "值得進戲院" }, { id: "again", label: "想二刷" }] },
  { group: "亮點", max: 3, tags: [{ id: "story", label: "劇情" }, { id: "cast", label: "演員" }, { id: "visual", label: "畫面" }, { id: "music", label: "配樂" }, { id: "pace", label: "節奏" }, { id: "ending", label: "結局有力" }] },
  { group: "氛圍", max: 3, tags: [{ id: "funny", label: "好笑" }, { id: "tears", label: "催淚" }, { id: "brainy", label: "燒腦" }, { id: "tense", label: "緊張" }, { id: "healing", label: "療癒" }, { id: "heavy", label: "沉重" },
    { id: "hype", label: "熱血" }, { id: "romance", label: "浪漫" }, { id: "scary", label: "恐怖" }, { id: "warm", label: "溫馨" }, { id: "bleak", label: "壓抑" }, { id: "rush", label: "爽快" }, { id: "puzzled", label: "困惑" }] },
  { group: "觀影提醒", tags: [{ id: "credits", label: "有片尾彩蛋" }, { id: "prequel", label: "建議先看前作" }, { id: "bigscreen", label: "適合大銀幕" }, { id: "nokids", label: "不適合小孩" }, { id: "long", label: "片長有感" }] },
];
/** 各組上限加起來（1＋3＋3＋5）；伺服器也用這個數字擋 */
export const REVIEW_TAGS_MAX = 12;
/** 那一組選滿時要顯示的話 */
export const reviewTagsFull = (id: string): string => {
  const g = REVIEW_TAGS.find((x) => x.tags.some((t) => t.id === id));
  return g && g.max ? `「${g.group}」最多選 ${g.max} 個，先取消一個再選` : "選太多了，先取消一個再選";
};
/** 標籤區最下面那行說明 */
export const REVIEW_TAGS_NOTE = "推薦程度選一個，亮點、氛圍各最多 3 個。只有這些選項，不會有劇透。";
const TAG_LABEL: Record<string, string> = {};
for (const g of REVIEW_TAGS) for (const t of g.tags) TAG_LABEL[t.id] = t.label;
export const reviewTagLabel = (id: string): string => TAG_LABEL[id] || "";
/** 點一個標籤之後的新選擇：已選的再點一次是取消；單選的那一組（推薦程度）選了一個，同組其他的自動取消。
 *  回傳 null = 那一組已經選滿了，不能再加 */
export function reviewTagsToggle(mine: string[], id: string): string[] | null {
  if (mine.indexOf(id) >= 0) return mine.filter((x) => x !== id);
  const g = REVIEW_TAGS.find((x) => x.tags.some((t) => t.id === id));
  const rest = g && g.single ? mine.filter((x) => !g.tags.some((t) => t.id === x)) : mine;
  if (g && g.max && rest.filter((x) => g.tags.some((t) => t.id === x)).length >= g.max) return null;
  return rest.length >= REVIEW_TAGS_MAX ? null : [...rest, id];
}
/** 最多人選的幾個心得標籤（評分滿 5 人才顯示；至少 2 人選的才列；pct = 佔評分人數的百分比） */
export function topReviewTags(c: Community | null | false | undefined, max = 4): { id: string; label: string; n: number; pct: number }[] {
  if (!c || c.n < COMMUNITY_MIN || !c.tags) return [];
  return Object.keys(c.tags)
    .map((id) => ({ id, label: reviewTagLabel(id), n: Number(c.tags![id]) || 0, pct: Math.round(((Number(c.tags![id]) || 0) / c.n) * 100) }))
    .filter((t) => t.label && t.n >= 2)
    .sort((a, b) => b.n - a.n || a.id.localeCompare(b.id))
    .slice(0, max);
}
/** 這支手機的匿名代號：第一次用時隨機產生，存在本機；只用來做「一台一票、可以改票」 */
function deviceId(): string {
  const ok = (x: string | null): x is string => !!x && /^[A-Za-z0-9_-]{16,64}$/.test(x);
  const saved = cacheGet("device-id.txt");
  if (ok(saved)) return saved;
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  for (let i = 0; i < 24; i++) id += chars[Math.floor(Math.random() * chars.length)];
  cacheSet("device-id.txt", id);
  return id;
}
export const communityKey = (title: string) => normTitle(baseTitle(title)).slice(0, 120);

// ── 帳號（只有網頁版有 Google 登入）：登入後，評分、標籤、短評改用帳號身分（一個帳號一票，不分裝置），
//    另外記進「我的片單」；個人頁公開的話，短評旁邊會顯示暱稱。沒登入的人照舊用裝置的匿名代號。
let siteBase = ""; // 網頁版：目前這個網站自己（同網域，不用繞一圈）；其他版本用正式站的網址
/** 網頁版開機時設定：帳號、意見回饋這些功能打目前這個網站 */
export function setSiteBase(origin: string): void { siteBase = /^https?:\/\//.test(origin) ? origin : ""; }
const siteApi = (): string => siteBase || SITE_URL;
let accountToken: (() => string) | null = null;
/** 網頁版開機時設定：怎麼拿登入憑證（沒登入回傳空字串） */
export function setAccount(fn: (() => string) | null): void { accountToken = fn; }
export const signedIn = (): boolean => !!(accountToken && accountToken());
/** 打網頁版伺服器的帳號功能（/api/social/*）。帶登入憑證；沒登入的人帶裝置代號（看短評、檢舉用） */
async function socialCall(op: string, body: Record<string, unknown> = {}): Promise<{ status: number; data: any }> {
  const token = accountToken ? accountToken() : "";
  // 會留下紀錄的動作（評分、短評、片單、特典）：帶上這部片的電影編號，伺服器跟著片名鍵一起記
  if (FID_OPS[op] && typeof body.m === "string" && !body.fid) { const fid = await fidForKey(body.m).catch(() => ""); if (fid) body = { ...body, fid }; }
  const r = await platform().fetchText(`${siteApi()}/api/social/${op}`, { accept: "application/json", "content-type": "application/json" }, { method: "POST", body: JSON.stringify(token ? { token, ...body } : { d: deviceId(), ...body }) });
  let data: any = null;
  try { data = JSON.parse(r.body); } catch (_) {}
  return { status: r.status, data };
}
const SOCIAL_ERR: Record<string, string> = {
  "not signed in": "登入已經失效，請重新登入", "too many": "操作太頻繁，請稍後再試", "bad handle": "社群帳號只要填帳號名稱（英文、數字、底線、句點）", "bad name": "暱稱要 2～16 個字，只能用中英文、數字和底線", "name taken": "這個暱稱有人用了，換一個",
  "rename later": "暱稱 14 天內只能改一次", "private": "對方沒有公開個人頁", "not found": "找不到這個帳號", "too many follows": "追蹤的人數到上限了", "bad date": "日期不對（不能是未來的日期）", "bad emoji": "頭像只能放一個表情符號", "too many gifts": "特典記錄到上限了（一部片 20 張、總共 500 張）", "no links": "名稱和影城不能放網址或帳號", "bad url": "請貼 Threads 文章的連結（在文章按分享 → 複製連結）", "bad week": "年份、週次或版本不對", "forbidden": "只有管理員可以操作", "bad bio": "自我介紹最多 80 個字，不能放連結或聯絡方式",
};
/** 帳號功能：做不成就丟出看得懂的錯誤 */
export async function social<T = any>(op: string, body: Record<string, unknown> = {}): Promise<T> {
  const r = await socialCall(op, body);
  if (r.status !== 200 || !r.data) throw new Error(SOCIAL_ERR[(r.data && r.data.error) || ""] || "暫時連不上，請稍後再試");
  return r.data as T;
}
/** 問過要不要取暱稱、使用者按了「稍後再說」：記在這台，之後評分、寫短評不再跳出來問（設定 → 我的片單 隨時可以設） */
export const profileSkipped = (): boolean => cacheGet("profile-skip.txt") === "1";
export const setProfileSkipped = (on: boolean): void => cacheSet("profile-skip.txt", on ? "1" : "");
export interface Profile { name: string; color: string; emoji?: string; bio?: string; code?: string; th?: string; ig?: string; tw?: string; pub?: boolean; hidden?: boolean; canRename?: boolean }
/** 觀影方式（可以複選） */
export const WATCH_HOW: { id: string; label: string }[] = [{ id: "cinema", label: "電影院" }, { id: "second", label: "二輪電影院" }, { id: "stream", label: "串流" }];
export const howLabel = (how?: string[]): string => WATCH_HOW.filter((h) => (how || []).indexOf(h.id) >= 0).map((h) => h.label).join("、");
export interface DiaryEntry { k: string; fid?: string; title: string; s: number; x: string; sp: number; seen: string; at: number; priv?: number; how?: string[]; g?: number; by?: { name: string; color: string; emoji?: string } }
/** 通知頁的一列：up 有人推我的短評／down 有人噓／reply 有人回覆我／follow 有人追蹤我。who = 是誰（最多列兩個有公開個人頁的人），n = 總共幾個人 */
export interface Activity { kind: "up" | "down" | "reply" | "mention" | "follow" | "request" | "accepted"; at: number; n: number; who: { name: string; color: string; emoji?: string }[]; k?: string; title?: string; x?: string; px?: string; back?: number; returned?: number; fresh?: number }
/** 通知上的時間：剛剛、幾分鐘、幾小時、幾天，再久就寫日期 */
// ── 資料更新狀況 ──
// 各份資料由伺服器的排程定時更新；這裡列出每一份的頻率，上次更新時間問網頁伺服器（它去看排程紀錄，5 分鐘內的人共用同一份答案）
export interface DataFlow { id: string; label: string; what: string; every: string; lateH: number /* 超過幾小時沒成功算落後 */; admin?: boolean }
export const DATA_FLOWS: DataFlow[] = [
  { id: "meta", label: "場次與電影資料", what: "各影城場次、三大評分、海報、即將上映、影展", every: "每小時整點", lateH: 3 },
  { id: "boxoffice", label: "票房", what: "官方約每週二公布上一週的數字", every: "每小時檢查", lateH: 3 },
  { id: "community", label: "片刻評分", what: "清單上的片刻評分和短評數；電影頁裡的是即時的", every: "每 30 分鐘", lateH: 2 },
  { id: "ratings", label: "歷年電影評分", what: "年度排行裡舊片的三大評分，分批補齊", every: "每 6 小時", lateH: 14 },
  { id: "backup-user", label: "使用者資料備份", what: "片單、特典、收藏、帳號", every: "每天凌晨 4 點", lateH: 30, admin: true },
  { id: "backup", label: "評分伺服器備份", what: "評分、短評", every: "每週一凌晨 3 點", lateH: 24 * 8.5, admin: true },
];
export interface DataFlowState { id: string; error?: number; last?: { at: number; end: number; state: string } | null; ok?: number; fails?: number }
export async function loadDataStatus(): Promise<{ at: number; flows: Record<string, DataFlowState> }> {
  const r = await platform().fetchText(`${siteApi()}/api/data-status`, { accept: "application/json", "content-type": "application/json" }, { method: "POST", body: "{}" }); // 用 POST：網頁版的 GET 會被當成外部網址轉發
  if (r.status !== 200) throw new Error("讀不到更新狀況（" + r.status + "）");
  const d = JSON.parse(r.body);
  const flows: Record<string, DataFlowState> = {};
  for (const f of Array.isArray(d.flows) ? d.flows : []) if (f && typeof f.id === "string") flows[f.id] = f;
  return { at: Number(d.at) || Date.now(), flows };
}
/** 幾點更新的：今天只寫時間，其他寫日期＋時間（台灣時間） */
export function clockLabel(at: number): string {
  if (!at) return "還沒有紀錄";
  const p = (n: number) => String(n).padStart(2, "0");
  const d = new Date(at + 8 * 3600e3), day = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`, hm = `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  return day === todayTPE() ? `今天 ${hm}` : `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${hm}`;
}
/** 這個排程現在的狀態：ok 正常、late 落後（太久沒成功）、fail 最近一次失敗、unknown 讀不到 */
export function dataFlowHealth(f: DataFlow, st: DataFlowState | undefined): "ok" | "late" | "fail" | "unknown" {
  if (!st || st.error !== undefined || !st.ok) return "unknown";
  if (Date.now() - st.ok > f.lateH * 3600e3) return "late";
  return st.last && /^(failure|timed_out|startup_failure)$/.test(st.last.state) ? "fail" : "ok";
}
export function agoLabel(at: number): string {
  const m = Math.floor((Date.now() - at) / 60000);
  if (m < 1) return "剛剛";
  if (m < 60) return `${m} 分鐘`;
  if (m < 60 * 24) return `${Math.floor(m / 60)} 小時`;
  if (m < 60 * 24 * 30) return `${Math.floor(m / 1440)} 天`;
  return noteDate(at);
}
export interface SocialCounts { films: number; notes: number; following: number; followers: number; gifts?: number; giftsPub?: number }
export const PROFILE_COLORS: { id: string; hex: string }[] = [
  { id: "blue", hex: "#0a84ff" }, { id: "green", hex: "#30b158" }, { id: "orange", hex: "#ff9f0a" }, { id: "red", hex: "#ff453a" },
  { id: "purple", hex: "#bf5af2" }, { id: "pink", hex: "#ff375f" }, { id: "teal", hex: "#40c8e0" }, { id: "gray", hex: "#8e8e93" },
];
/** 頭像的底色：內建的顏色名稱，或自訂的色號（#rrggbb） */
export const profileColor = (id: string): string => (/^#[0-9a-f]{6}$/i.test(String(id || "")) ? String(id) : (PROFILE_COLORS.find((c) => c.id === id) || PROFILE_COLORS[0]).hex);
/** 底色上面的字要用白色還是深色（底色很淺的時候用深色才看得清楚） */
export function profileInk(id: string): string {
  const h = profileColor(id);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 170 ? "#1c1c1e" : "#fff";
}
/** 選頭像時列出來的幾個表情符號（也可以自己輸入別的） */
export const PROFILE_EMOJI = ["🎬", "🍿", "🎞️", "🎥", "⭐", "🌙", "👻", "🐱", "🐶", "🦊", "🐼", "🐧", "😎", "🤓", "🥹", "🫠"];
/** 片單上「看過」的寫法 */
export const seenLabel = (seen: string): string => (!seen ? "" : seen === "?" ? "看過" : `${seen.replace(/-/g, "/")} 看過`);
/** 登入後：把這台裝置原本匿名評過的片併進帳號（一次 20 部，分批送）。回傳併了幾部 */
export async function adoptRatings(): Promise<number> {
  const all = readMyVotes();
  const keys = Object.keys(all).filter((k) => all[k] && all[k].s > 0).map((k) => ({ k, title: all[k].title || k }));
  let n = 0;
  for (let i = 0; i < keys.length; i += 20) {
    const r = await socialCall("adopt", { d: deviceId(), keys: keys.slice(i, i + 20) });
    if (r.status !== 200) break;
    n += (r.data && r.data.adopted) || 0;
  }
  return n;
}
/** 登出：這台記的「我評過幾分」是帳號的，不再適用（下次看到那部片會重新跟伺服器確認） */
export function forgetMyVotes(): void {
  cacheSet("my-votes10b.json", "{}");
  for (const k of Object.keys(communityMem)) delete communityMem[k];
  for (const k of Object.keys(notesMem)) delete notesMem[k];
}
const communityMem: Record<string, Community & { at: number }> = {};
/** 已經讀過的片刻評分（畫面重畫時用，不用再等網路） */
export function communityCached(title: string): Community | null {
  return communityMem[dataKey(title)] || null;
}

// 省伺服器請求：所有片的評分統計每 30 分鐘由 GitHub Actions 存成靜態檔（data 分支），App 平常只讀這個檔；
// 自己投的票記在手機上。只有投票、以及每部片第一次（之後每 30 天一次）確認自己的票時才會打到伺服器。
export const COMMUNITY_SUMMARY_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/data/community10.json"; // 10 分制的總表（舊版 App 讀的 5 星制是 community.json）
type Summary = Record<string, number[]>;
let summaryMem: { at: number; job: Promise<Summary | null> } | null = null;
let summaryAt = 0; // 那份檔是什麼時候匯出的（舊的檔沒有這一欄 = 0）
let summaryNotes: Record<string, number> = {}; // 同一份檔裡每部片的短評則數
let summaryTags: Record<string, Record<string, number>> = {}; // 同一份檔裡的心得標籤統計（片名鍵 → 代號 → 人數）
/** 靜態總表（記 5 分鐘）；還沒有這個檔或讀不到回傳 null，改用伺服器 */
function loadSummary(): Promise<Summary | null> {
  if (summaryMem && Date.now() - summaryMem.at < 300e3) return summaryMem.job;
  const job = (async () => {
    try {
      const r = await platform().fetchText(COMMUNITY_SUMMARY_URL + "?t=" + Math.floor(Date.now() / 300e3), { accept: "application/json" });
      if (r.status !== 200) return null;
      const data = JSON.parse(r.body);
      const m = data?.movies;
      if (m && typeof m === "object") summaryAt = Number(data.at) || 0;
      if (m && typeof m === "object" && data.tags && typeof data.tags === "object") summaryTags = data.tags;
      if (m && typeof m === "object" && data.notes && typeof data.notes === "object") summaryNotes = data.notes;
      return m && typeof m === "object" ? (m as Summary) : null;
    } catch (_) {
      return null;
    }
  })();
  summaryMem = { at: Date.now(), job };
  return job;
}
/** 所有片的片刻評分總表（片名鍵 → 1～10 分各幾人）；讀不到回傳 null */
export const loadCommunitySummary = (): Promise<Record<string, number[]> | null> => loadSummary();
/** 這支手機的投票紀錄：s = 我給的分數，at = 上次跟伺服器確認的時間；dist／dat = 伺服器最近回的統計（剛投完票時比靜態檔新） */
interface MyVote { title?: string; s: number; at: number; dist?: number[]; dat?: number; t?: string[]; tags?: Record<string, number>; nn?: number; nat?: number }
const readMyVotes = (): Record<string, MyVote> => {
  try {
    return JSON.parse(cacheGet("my-votes10b.json") || "{}") || {}; // 10 分制換了檔名：舊檔記的是 5 星制的分數，不能沿用（再換一次：改制時舊評分全部清掉了）
  } catch (_) {
    return {};
  }
};
function saveMyVote(k: string, c: Community, fresh: boolean, title = "") {
  const all = readMyVotes();
  const keepTitle = title || (all[k] && all[k].title) || "";
  for (const [key, v] of Object.entries(all)) if (!v.s && Date.now() - v.at > 60 * 86400e3) delete all[key]; // 沒投票的舊紀錄清掉
  const t = c.myTags && c.myTags.length ? c.myTags : undefined;
  all[k] = fresh ? { s: c.mine, at: Date.now(), dist: c.dist, dat: Date.now(), t, tags: c.tags, nn: c.notes, nat: Date.now() } : { s: c.mine, at: Date.now(), t };
  if (keepTitle) all[k].title = keepTitle; // 片名（登入時併進帳號的片單要用）
  cacheSet("my-votes10b.json", JSON.stringify(all));
}
const fromDist = (dist: number[], mine: number): Community => {
  const d = Array.from({ length: 10 }, (_, i) => Number(dist[i]) || 0);
  const n = d.reduce((a, b) => a + b, 0);
  const sum = d.reduce((a, c, i) => a + c * (i + 1), 0);
  return { n, avg: n ? Math.round((sum / n) * 10) / 10 : 0, dist: d, mine };
};
/** 讀片刻評分（5 秒內讀過或剛投過票就直接用） */
export async function communityStats(title: string): Promise<Community> {
  await dataReady();
  const k = dataKey(title);
  const hit = communityMem[k];
  if (hit && Date.now() - hit.at < 5000) return { n: hit.n, avg: hit.avg, dist: hit.dist, mine: hit.mine, tags: hit.tags, myTags: hit.myTags, notes: hit.notes, og: hit.og };
  const mine = readMyVotes()[k];
  if (mine && Date.now() - mine.at < 30 * 86400e3) {
    const summary = await loadSummary();
    if (summary) {
      // 剛投完票的 45 分鐘內用伺服器當時回的統計（靜態檔還沒更新）
      // 用我投票當下伺服器回的統計，還是用靜態檔？靜態檔比我的票舊（還沒算到我那一票）就用前者；
      // 檔案沒有匯出時間（舊格式）的話，照舊只信 45 分鐘
      const newer = (t?: number) => !!t && (summaryAt ? t > summaryAt : Date.now() - t < 45 * 60e3);
      const recent = !!(mine.dist && newer(mine.dat));
      const c: Community = { ...fromDist(recent ? mine.dist! : summary[k] || [], mine.s), tags: (recent && mine.tags) || summaryTags[k] || {}, myTags: mine.t || [], notes: typeof mine.nn === "number" && newer(mine.nat) ? mine.nn : summaryNotes[k] || 0 };
      communityMem[k] = { ...c, at: Date.now() };
      return c;
    }
  }
  const r = signedIn()
    ? await socialCall("stats", { m: k }).then((x) => ({ status: x.status, body: JSON.stringify(x.data) }))
    : await platform().fetchText(`${COMMUNITY_API}/v2/stats?m=${encodeURIComponent(k)}&d=${encodeURIComponent(deviceId())}`, { accept: "application/json" });
  if (r.status !== 200) throw new Error("片刻評分暫時讀不到");
  const c = JSON.parse(r.body) as Community;
  communityMem[k] = { ...c, at: Date.now() };
  saveMyVote(k, c, false);
  return c;
}
/** 海報特典：管理員貼的 Threads 文章連結（哪一年第幾週、第幾版）。只放連結，內容留在原作者那邊 */
export interface BonusPost { y: number; w: number; v: number; url: string }
/** 這一天是哪一年的第幾週（ISO 週：週一到週日算一週，1/4 所在的那週是第 1 週）。2026-11-30～12-06 是第 49 週 */
export function isoWeek(date: string): { y: number; w: number } {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); // 移到同一週的週四：週四在哪一年，這週就算哪一年
  const y = d.getUTCFullYear();
  return { y, w: Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 86400e3 + 1) / 7) };
}
let bonusMem: { at: number; list: BonusPost[] } | null = null;
let bonusBusy: Promise<BonusPost[]> | null = null;
const bonusFetch = (): Promise<BonusPost[]> => bonusBusy || (bonusBusy = socialCall("bonus").then((r) => {
  if (r.status !== 200 || !r.data || !Array.isArray(r.data.list)) throw new Error("暫時讀不到");
  bonusMem = { at: Date.now(), list: r.data.list as BonusPost[] };
  cacheSet("bonus.json", JSON.stringify(bonusMem));
  return bonusMem.list;
}).finally(() => { bonusBusy = null; }));
/** 全部的海報特典連結。有存過就先用存的（超過 20 分鐘在背景更新，下次進來就是新的），不拖慢畫面；第一次才等，最多等 1.5 秒 */
export async function bonusPosts(force = false): Promise<BonusPost[]> {
  if (force) return bonusFetch();
  if (!bonusMem) { try { const c = JSON.parse(cacheGet("bonus.json") || "null"); if (c && Array.isArray(c.list)) bonusMem = c; } catch (_) {} }
  if (bonusMem) {
    if (Date.now() - bonusMem.at > 20 * 60e3) bonusFetch().catch(() => {});
    return bonusMem.list;
  }
  return Promise.race([bonusFetch().catch(() => [] as BonusPost[]), delay(1500).then(() => [] as BonusPost[])]);
}
/** 這一天所在那一週的特典文章，新的版本在前 */
export async function bonusFor(date: string): Promise<{ w: number; posts: BonusPost[] }> {
  const { y, w } = isoWeek(date);
  const list = await bonusPosts().catch(() => [] as BonusPost[]);
  return { w, posts: list.filter((p) => p.y === y && p.w === w).sort((a, b) => b.v - a.v) };
}
/** 特典收藏：自己記「哪部片拿到哪一張特典」。img = TMDB 的海報路徑（沒有對應的圖就是空的） */
export interface Gift { id: number; k: string; fid?: string; title: string; kind: string; size?: string; hall?: string; name: string; cinema: string; d: string; img: string; at: number }
/** 是什麼東西 */
export const GIFT_KINDS: { id: string; label: string; icon: string }[] = [{ id: "poster", label: "海報", icon: "🖼" }, { id: "card", label: "小卡／票卡", icon: "🎫" }, { id: "other", label: "其他", icon: "🎁" }];
/** 海報尺寸（選「海報」才有） */
export const GIFT_SIZES: { id: string; label: string }[] = [{ id: "a3", label: "A3" }, { id: "other", label: "其他尺寸" }, { id: "unknown", label: "不確定" }];
/** 影廳版本（選填）：確定是一般版才選「一般版」 */
export const GIFT_HALLS: { id: string; label: string }[] = [{ id: "", label: "不指定" }, { id: "std", label: "一般版" }, { id: "imax", label: "IMAX" }, { id: "4dx", label: "4DX" }, { id: "dolby", label: "Dolby" }, { id: "screenx", label: "ScreenX" }, { id: "other", label: "其他" }];
export const giftKind = (id: string) => GIFT_KINDS.find((x) => x.id === id) || GIFT_KINDS[GIFT_KINDS.length - 1];
/** 特典的顯示名稱，照實際填的內容組：「A3 海報」「A3 海報 · IMAX 版」「海報 · 一般版」；有自己填名稱就用名稱當前半段 */
export function giftLabel(g: { kind: string; size?: string; hall?: string; name: string }): string {
  const base = g.kind === "poster" ? (g.size === "a3" ? "A3 海報" : "海報") : g.kind === "card" ? "小卡／票卡" : "特典";
  const hall = GIFT_HALLS.find((x) => x.id && x.id === g.hall);
  return [g.name || base, hall ? (hall.id === "std" ? "一般版" : hall.id === "other" ? "其他版本" : `${hall.label} 版`) : ""].filter(Boolean).join(" · ");
}
export const giftImg = (path: string, size = "w342"): string => (TMDB_PATH.test(path) ? `https://image.tmdb.org/t/p/${size}${path}` : "");
/** 這部片是 IMDb 的哪一部（沿用評分那一套認定：管理員 → 伺服器資料 → 自己找）。認不出來回傳空字串——那就只能記文字，不給挑圖 */
export async function filmImdbId(title: string, release?: string): Promise<string> {
  const r = await Promise.race([movieRatings(title, undefined, undefined, release).catch(() => null), delay(8000).then(() => null)]);
  return ((r && r.imdb && r.imdb.url.match(/tt\d{6,10}/)) || [])[0] || "";
}
/** 這部片在 TMDB 上的海報（由伺服器代查）：記錄特典時挑圖用 */
/** 海報牆上的一張：p = TMDB 路徑，l = 海報上的文字是什麼語言（空的 = 沒有字），r = 哪個地區的版本 */
export interface WallPoster { p: string; l: string; r?: string }
/** 海報語言的分組（挑圖時的選單）：中文分「臺灣」和其他地區，其餘常見的各一組，剩下的歸「其他語言」 */
export const WALL_LANGS: { id: string; label: string }[] = [{ id: "zh-TW", label: "中文（臺灣）" }, { id: "zh", label: "中文（其他地區）" }, { id: "none", label: "無文字" }, { id: "en", label: "英文" }, { id: "ja", label: "日文" }, { id: "ko", label: "韓文" }, { id: "other", label: "其他語言" }];
export const wallLang = (x: WallPoster): string => (x.l === "zh" ? (x.r === "TW" ? "zh-TW" : "zh") : !x.l ? "none" : x.l === "en" || x.l === "ja" || x.l === "ko" ? x.l : "other");
/** 這部片在 TMDB 上的海報清單，和它在 TMDB 的編號（0 = 不知道）。fresh = 剛去 TMDB 補了圖，請伺服器重抓 */
export async function giftWallInfo(imdb: string, fresh = false): Promise<{ list: WallPoster[]; tmdb: number }> {
  const r = await socialCall("gift-wall", fresh ? { imdb, fresh: true } : { imdb });
  if (r.status === 429) throw new Error("今天查圖的次數到上限了，可以先不配圖");
  if (r.status !== 200 || !r.data) throw new Error("海報暫時讀不到，可以先不配圖");
  return { list: (r.data.list || []) as WallPoster[], tmdb: Number(r.data.tmdb) || 0 };
}
export const giftWall = async (imdb: string): Promise<WallPoster[]> => (await giftWallInfo(imdb)).list;
/** TMDB 網站上這部片的海報頁（登入後可以在那裡上傳）；lang 是挑圖時選的語言分組，帶過去就直接停在那個語言 */
export function tmdbPosterPage(tmdb: number, lang: string): string {
  const il = lang === "zh-TW" || lang === "zh" ? "zh" : lang === "none" ? "xx" : /^(en|ja|ko)$/.test(lang) ? lang : "";
  return "https://www.themoviedb.org/movie/" + tmdb + "/images/posters?language=zh-TW" + (il ? "&image_language=" + il : "");
}
/** 回報類別時的候選：TMDB 上同名的片（由網頁版伺服器代查，金鑰不在 App 裡） */
export interface GenreCandidate { id: number; t: string; o: string; y: number; p: string; g: number[] }
export async function findGenreCandidates(q: string, en = "", year = ""): Promise<GenreCandidate[]> {
  const r = await socialCall("genre-find", { q, en, y: year });
  if (r.status === 429) throw new Error("今天查詢的次數到上限了，請改用自己勾選");
  if (r.status !== 200 || !r.data) throw new Error("暫時查不到，請稍後再試，或改用自己勾選");
  return (r.data.list || []) as GenreCandidate[];
}
/** 用這部片的片名找 TMDB 候選：完整片名找不到時，換比較短的寫法再找（去括號、去「劇場版」、只留【】或副標前面那一段），最多試 4 種。
 *  回傳找到的候選和實際用的關鍵字；都找不到就是空的 */
export async function findGenreCandidatesFor(title: string, en = "", year = ""): Promise<{ list: GenreCandidate[]; q: string }> {
  const base = baseTitle(title);
  const head = base.split(/[【〈《\[]|\s[-－–]\s?|[-－–]{1}(?=[^\d])/)[0] || "";
  const tries: string[] = [];
  for (const t of [...searchTitles(title), head, head.replace(/劇場版|電影版/g, " ")]) { const x = t.replace(/\s+/g, " ").trim(); if (x.length >= 2 && tries.indexOf(x) < 0) tries.push(x); }
  let first = true;
  for (const q of tries.slice(0, 4)) {
    const list = await findGenreCandidates(q, first ? en : "", year);
    first = false;
    if (list.length) return { list, q };
  }
  return { list: [], q: tries[0] || base };
}
// ── 片庫：場次、票房資料裡沒有的片，使用者從 TMDB 搜尋結果點開時才建檔（存在網頁版伺服器），建了就固定。
//    之後這個片名的海報、類別、評分、簡介都照建檔的那一部走，不再用片名猜。優先順序排在管理員認定和資料流程之後。
export interface CatalogFilm { tmdb: number; title: string; id: string /* IMDb 編號；TMDB 沒記就是空的 */; o: string; y: number; p: string; g: number[]; intro: string; director: string; cast: string; rt: number }
let catalogMem: { films: Record<string, CatalogFilm>; miss: Record<string, number> } | null = null;
function catalogStore(): { films: Record<string, CatalogFilm>; miss: Record<string, number> } {
  if (catalogMem) return catalogMem;
  let d: any = null;
  try { d = JSON.parse(cacheGet("catalog.json") || "null"); } catch (_) {}
  return (catalogMem = { films: (d && d.films) || {}, miss: (d && d.miss) || {} });
}
function catalogSave(): void {
  const st = catalogStore();
  const ks = Object.keys(st.films);
  if (ks.length > 600) for (const k of ks.slice(0, ks.length - 600)) delete st.films[k]; // 手機上只留最近的 600 部（其餘用到再問伺服器）
  for (const k of Object.keys(st.miss)) if (Date.now() - st.miss[k] > 86400e3) delete st.miss[k];
  try { cacheSet("catalog.json", JSON.stringify(st)); } catch (_) {}
}
function catalogNote(f: CatalogFilm): CatalogFilm {
  const st = catalogStore(), k = communityKey(f.title);
  delete st.films[k]; st.films[k] = f; delete st.miss[k];
  return f;
}
/** 這個片名是不是片庫裡的片（只看這台已經知道的，不上網）。帶了上映年、跟建檔那一部差超過一年：是同名的別部片，不適用 */
export function catalogHit(title: string, release?: string): CatalogFilm | null {
  const f = catalogStore().films[communityKey(title)];
  if (!f) return null;
  const y = release && /\d{4}/.test(release) ? Number(release.slice(0, 4)) : 0;
  return y && f.y && Math.abs(y - f.y) > 1 ? null : f;
}
/** 問伺服器這幾個片名有沒有建過檔（這台不知道、今天也還沒問過的才問）。片單、個人頁、電影頁開之前先呼叫，海報和評分才會照建檔的那一部 */
export async function catalogKnow(titles: string[]): Promise<void> {
  const st = catalogStore();
  const ask = Array.from(new Set(titles.filter((t) => { const k = communityKey(t); return t && !st.films[k] && !(Date.now() - (st.miss[k] || 0) < 86400e3); }))).slice(0, 60);
  if (!ask.length) return;
  const r = await Promise.race([socialCall("film-get", { ts: ask }).catch(() => null), delay(2500).then(() => null)]);
  if (!r || r.status !== 200 || !r.data) return;
  for (const t of ask) st.miss[communityKey(t)] = Date.now();
  for (const f of (r.data.list || []) as CatalogFilm[]) if (f && f.title && f.tmdb) catalogNote(f);
  catalogSave();
}
/** 在所有電影裡找（TMDB；由網頁版伺服器代查） */
export type CatalogCandidate = GenreCandidate & { ty?: number /* TMDB 記的台灣上映年（跟首映年不同時才有，多半是重映） */ };
export async function catalogFind(q: string): Promise<CatalogCandidate[]> {
  const r = await socialCall("film-find", { q: q.trim().slice(0, 80) });
  if (r.status === 429) throw new Error("今天查詢的次數到上限了，請明天再試");
  if (r.status !== 200 || !r.data) throw new Error("暫時查不到，請稍後再試");
  return (r.data.list || []) as CatalogCandidate[];
}
/** 先問這一部是 IMDb 的哪一部（還不建檔）；已經建過檔的話 film 是那一份 */
export async function catalogPeek(tmdb: number): Promise<{ id: string; y: number; film: CatalogFilm | null }> {
  const r = await socialCall("film-open", { id: tmdb, peek: true });
  if (r.status === 429) throw new Error("今天查詢的次數到上限了，請明天再試");
  if (r.status === 404) throw new Error("TMDB 上找不到這部片");
  if (r.status !== 200 || !r.data) throw new Error("暫時讀不到這部片，請稍後再試");
  return { id: String(r.data.id || ""), y: Number(r.data.y) || 0, film: (r.data.film as CatalogFilm) || null };
}
// ── 電影編號：一部片一個編號，所有「這是哪一部片」的判斷都問這裡 ──
//    有 IMDb 編號就用它（tt…）；只有 TMDB 編號的用 tm…；都沒有的（影展片、特別放映）暫時用「k:片名鍵|年」。
//    來源照可信度：管理員認定 → 上映中 → 即將上映 → 歷年 → 官網戲院 → 片庫。同名的片靠上映年分開（差一年以內才算同一次上映）。
export interface FilmIdent { fid: string; src: string; multi?: string[] /* 沒帶上映年、同一個片名在歷年資料裡對到不只一個編號 */ }
export interface IdSources {
  admin: Record<string, IdentOver>; // 片名鍵 → 管理員認定
  now: { title: string; year: number; id: string }[]; // 上映中（meta 認定）
  soon: { title: string; year: number; id: string }[]; // 即將上映
  years: { title: string; year: number; id: string }[]; // 歷年（每一次上映一筆）
  official: { title: string; year: number; id: string }[]; // 官網來源的戲院認出的
  catalog: { title: string; year: number; id: string; tmdb: number }[]; // 片庫
}
export interface FilmIndex { admin: Record<string, IdentOver>; by: Record<string, { src: string; year: number; fid: string }[]> }
const SRC_ORDER = ["上映中", "即將上映", "歷年", "官網戲院", "片庫"];
export function buildFilmIndex(src: IdSources): FilmIndex {
  const by: FilmIndex["by"] = {};
  const add = (label: string, title: string, year: number, fid: string) => { if (fid) (by[communityKey(title)] ||= []).push({ src: label, year: year || 0, fid }); };
  const tt = (id: string) => (/^tt\d+$/.test(id || "") ? id : "");
  for (const r of src.now) add("上映中", r.title, r.year, tt(r.id));
  for (const r of src.soon) add("即將上映", r.title, r.year, tt(r.id));
  for (const r of src.years) add("歷年", r.title, r.year, tt(r.id));
  for (const r of src.official) add("官網戲院", r.title, r.year, tt(r.id));
  for (const r of src.catalog) add("片庫", r.title, r.year, tt(r.id) || (r.tmdb ? "tm" + r.tmdb : ""));
  return { admin: src.admin, by };
}
/** 這個片名（和上映年）是哪一部片。純計算，不上網 */
export function filmIdIn(ix: FilmIndex, title: string, release?: string | number): FilmIdent {
  return filmIdKeyIn(ix, communityKey(title), typeof release === "number" ? release : release && /\d{4}/.test(release) ? Number(release.slice(0, 4)) : 0);
}
/** 同上，直接給片名鍵和上映年（0 = 不知道） */
export function filmIdKeyIn(ix: FilmIndex, k: string, y: number): FilmIdent {
  const o = ix.admin[k];
  if (o && /^tt\d+$/.test(o.id) && !(o.ry && y && Math.abs(y - o.ry) > 1)) return { fid: o.id, src: "管理員" };
  const list = ix.by[k] || [];
  for (const label of SRC_ORDER) {
    const rows = list.filter((r) => r.src === label);
    if (!rows.length) continue;
    if (y) {
      // 片庫記的是首映年：重映片的上映年對不上很正常，所以片庫不比年份（它的片名鍵本來就已經跟台灣資料分開）
      const hit = label === "片庫" ? rows[0] : rows.filter((r) => !r.year || Math.abs(r.year - y) <= 1).sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y))[0];
      if (hit) return { fid: hit.fid, src: label };
      continue;
    }
    const ids = Array.from(new Set(rows.map((r) => r.fid)));
    const latest = rows.slice().sort((a, b) => b.year - a.year)[0];
    return ids.length > 1 ? { fid: latest.fid, src: label, multi: ids } : { fid: latest.fid, src: label };
  }
  return { fid: "k:" + k + (y ? "|" + y : ""), src: "" };
}
let filmIxMem: { at: number; job: Promise<{ ix: FilmIndex; movies: TwMovie[]; soon: UpcomingFilm[]; years: BoxOfficeItem[] }> } | null = null;
/** 讀齊各個來源、建好索引（記 5 分鐘）。片庫只含這台已經知道的片（要先 catalogKnow） */
function loadFilmIndex(): Promise<{ ix: FilmIndex; movies: TwMovie[]; soon: UpcomingFilm[]; years: BoxOfficeItem[] }> {
  if (filmIxMem && Date.now() - filmIxMem.at < 300e3) return filmIxMem.job;
  const job = (async () => {
    const [movies, box, yr, meta, up] = await Promise.all([loadMovies().catch(() => [] as TwMovie[]), loadBoxOfficeFull().catch(() => null), loadYearRatings().catch(() => null), loadMeta().catch(() => null), loadUpcoming().catch(() => [] as UpcomingFilm[]), loadOverAll().catch(() => null)]);
    const yearOf = (s?: string | null) => Number(String(s || "").slice(0, 4)) || 0;
    const now: IdSources["now"] = [], years: IdSources["years"] = [], yearItems: BoxOfficeItem[] = [];
    for (const m of movies) {
      const e = meta && ((meta.movies[normTitle(m.title)] || meta.movies[normTitle(baseTitle(m.title))]) as (MetaEntry & { im?: { id?: string } }) | undefined);
      const id = (e && e.im && e.im.id) || (String((e && e.r && e.r.imdb && e.r.imdb.url) || "").match(/tt\d+/) || [])[0] || "";
      if (id) now.push({ title: m.title, year: yearOf(m.release || (e && e.rd)), id });
    }
    const ys = (box && box.years) || {};
    for (const y of Object.keys(ys)) for (const x of ys[y]) {
      yearItems.push(x);
      const rec = yr ? yr.ratings[yearRatingKey(x.name, x.release)] : undefined;
      if (rec && rec.id) years.push({ title: x.name, year: yearOf(x.release), id: rec.id });
    }
    const st = catalogStore();
    const ix = buildFilmIndex({
      admin: identOverNow, now, years,
      soon: up.filter((f) => f.tt).map((f) => ({ title: f.title, year: yearOf(f.release), id: f.tt! })),
      official: Object.values(officialIdents).filter((r) => r.t && r.id).map((r) => ({ title: r.t!, year: yearOf(r.rel), id: r.id! })),
      catalog: Object.values(st.films).map((f) => ({ title: f.title, year: f.y, id: f.id, tmdb: f.tmdb })),
    });
    return { ix, movies, soon: up, years: yearItems };
  })();
  filmIxMem = { at: Date.now(), job };
  job.then((r) => { filmIxNow = r.ix; }, () => { filmIxMem = null; });
  return job;
}
// ── 寫入時帶的電影編號 ──
let filmIxNow: FilmIndex | null = null; // 最近一次建好的索引（不用等就能問）
const filmHints: Record<string, number> = {};
/** 電影頁打開時記一下「現在看的是哪一年上映的這部片」：同名的片（不同年）才分得出來 */
export function filmHint(title: string, release?: string | null): void {
  const y = Number(String(release || "").slice(0, 4)) || 0;
  if (y) filmHints[communityKey(title)] = y;
}
// ── 存放位置的例外表 ──
// 評分、短評、片單、特典、收藏平常都存在「片名鍵」底下。只有管理員核可過的例外才不一樣：
//   合併：同一部片有兩個片名 → 這個編號的資料一律存在其中一個片名鍵底下
//   分開：同名的兩部片 → 後來的那一部改存在另一個鍵底下
// 例外表（電影編號 → 存放的鍵）跟管理員的其他認定一起發佈（/v2/genre-over），平常是空的
let aliasNow: Record<string, string> = {};
let fwNow: Record<string, string> = {}; // 合併後的轉址：片名鍵 → 現在存放的鍵
const dataFid: Record<string, string> = {}; // 經過例外表換過的鍵 → 那部片的編號（寫入時帶的編號用）
function okAlias(a: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (a && typeof a === "object") for (const [fid, k] of Object.entries(a as Record<string, unknown>)) if (/^(tt\d{6,10}|tm\d{1,9})$/.test(fid) && typeof k === "string" && k && k.length <= 120) out[fid] = k;
  return out;
}
/** 這部片（片名鍵 k、上映年 y）的資料存在哪個鍵底下。先看編號有沒有例外（分得出是哪一部才算），再看這個片名鍵有沒有被合併到別的鍵；都沒有 → 就是片名鍵 */
export function dataKeyIn(ix: FilmIndex | null, alias: Record<string, string>, k: string, y: number, fw?: Record<string, string>): string {
  if (!k) return k;
  let any = false;
  for (const _ in alias) { any = true; break; }
  const fid = any && ix ? fidPick(ix, k, y) : "";
  return (fid && alias[fid]) || (fw && fw[k]) || k;
}
function okFw(a: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (a && typeof a === "object") for (const [k, t] of Object.entries(a as Record<string, unknown>)) if (k && k.length <= 120 && typeof t === "string" && t && t.length <= 120 && t !== k) out[k] = t;
  return out;
}
let aliasSeeded = false, overLoaded = false;
function aliasSeed(): void {
  if (aliasSeeded) return; // 第一次、還沒從網路讀到：先用手機上存的那一份
  aliasSeeded = true;
  if (!overLoaded) try { const d = JSON.parse(cacheGet("genre-over.json") || "null") || {}; aliasNow = okAlias(d.alias); fwNow = okFw(d.fw); } catch (_) {}
}
/** 收藏清單裡的鍵跟著管理員的合併／分開走（這台手機上存的可能還是舊的鍵）；換了之後同一部片只留一筆 */
export function favFix(s: Settings): void {
  aliasSeed();
  const list = s.favMovies || [];
  let hit = false;
  const next = list.map((f) => { const k = f.fest ? f.key : (f.fid && aliasNow[f.fid]) || fwNow[f.key] || f.key; if (k === f.key) return f; hit = true; return { ...f, key: k }; });
  if (!hit) return;
  const seen: Record<string, boolean> = {};
  s.favMovies = next.filter((f) => (seen[f.key] ? false : (seen[f.key] = true)));
}
/** 這部片的評分、短評、片單、特典、收藏存在哪個鍵底下（不等網路）。release = 上映日或年份；沒給就用電影頁記下的那一年 */
export function dataKey(title: string, release?: string | number | null): string {
  const k = communityKey(title);
  aliasSeed();
  const y = Number(String(release || "").slice(0, 4)) || filmHints[k] || 0;
  const to = dataKeyIn(filmIxNow, aliasNow, k, y, fwNow);
  if (to !== k && filmIxNow) dataFid[to] = fidPick(filmIxNow, k, y);
  return to;
}
/** 讀寫評分、短評、片單之前先等例外表（和認片用的索引）準備好。例外表是空的時候不用等索引 */
export async function dataReady(): Promise<void> {
  await Promise.race([loadOverAll().catch(() => null), delay(1500)]);
  for (const _ in aliasNow) { await Promise.race([loadFilmIndex().catch(() => null), delay(4000)]); break; }
}
const FID_OPS: Record<string, boolean> = { vote: true, note: true, "note-add": true, entry: true, "gift-add": true };
/** 寫入用：有把握才給編號。同名對到好幾個編號、又不知道是哪一年的 → 不給（寧缺勿錯，之後再補） */
export function fidPick(ix: FilmIndex, k: string, y: number): string {
  const r = filmIdKeyIn(ix, k, y);
  return r.multi && !y ? "" : r.fid;
}
/** 分享連結用：這部片現在認定的 IMDb 編號（不等網路；不知道就是空的） */
export const fidKnown = (title: string): string => { const f = fidNow(communityKey(title)); return /^tt\d+$/.test(f) ? f : ""; };
const fidNow = (k: string): string => (filmIxNow ? fidPick(filmIxNow, k, filmHints[k] || 0) : "");
/** 最多等 1.5 秒；等不到就不帶（不能因為這個讓評分、短評送不出去） */
async function fidForKey(k: string): Promise<string> {
  if (dataFid[k]) return dataFid[k];
  const got = await Promise.race([loadFilmIndex().then((r) => r.ix), delay(1500).then(() => null)]).catch(() => null);
  const ix = got || filmIxNow;
  return ix ? fidPick(ix, k, filmHints[k] || 0) : "";
}
/** 這個片名（和上映年）是哪一部片。台灣資料裡找不到時會問一次片庫 */
export async function filmIdOf(title: string, release?: string): Promise<FilmIdent> {
  let r = filmIdIn((await loadFilmIndex()).ix, title, release);
  if (!r.src && !catalogHit(title)) { await catalogKnow([title]).catch(() => undefined); if (catalogHit(title)) { filmIxMem = null; r = filmIdIn((await loadFilmIndex()).ix, title, release); } }
  return r;
}
/** 盤點用：這些片名各自是哪個編號、是哪一層認的；沒有編號的 id 是空的 */
export type AuditIdent = { id: string; src: string; multi?: string[]; years?: Record<string, number> /* 同名對到好幾個編號時：各編號最近一次的上映年 */ };
export async function auditIdents(titles: string[]): Promise<Record<string, AuditIdent>> {
  for (let i = 0; i < titles.length; i += 60) await catalogKnow(titles.slice(i, i + 60)).catch(() => undefined);
  filmIxMem = null;
  const { ix } = await loadFilmIndex();
  const out: Record<string, AuditIdent> = {};
  for (const t of titles) {
    const r = filmIdIn(ix, t);
    out[t] = { id: r.src ? r.fid : "", src: r.src, multi: r.multi };
    if (r.multi) { const years: Record<string, number> = {}; for (const x of ix.by[communityKey(t)] || []) if (x.src === r.src && x.year > (years[x.fid] || 0)) years[x.fid] = x.year; out[t].years = years; }
  }
  return out;
}
/** 管理員剛搬完一部片：這台先記下來（不等一小時後才重新讀） */
export function noteMove(kind: "merge" | "split", fid: string, from: string, to: string): void {
  const prev = genreOverMem ? genreOverMem.job : loadOverAll();
  const job = prev.then((o) => {
    const n: OverAll = { ...o, alias: { ...o.alias }, fw: { ...o.fw } };
    if (fid) n.alias[fid] = to;
    if (kind === "merge") { n.fw[from] = to; for (const k of Object.keys(n.fw)) if (n.fw[k] === from) n.fw[k] = to; }
    try { cacheSet("genre-over.json", JSON.stringify({ at: Date.now(), ...n })); } catch (_) {}
    aliasNow = n.alias; fwNow = n.fw;
    return n;
  });
  genreOverMem = { at: Date.now(), job };
  for (const k of [from, to]) delete communityMem[k];
}
/** 管理員核可過的合併（片名鍵 → 現在存放的鍵）和例外表（電影編號 → 存放的鍵） */
export async function auditMoves(): Promise<{ fw: Record<string, string>; alias: Record<string, string> }> {
  const all = await loadOverAll();
  return { fw: all.fw, alias: all.alias };
}
/** 盤點用：評分伺服器公開總表裡有評分的片名鍵 */
export async function auditRatedKeys(): Promise<string[]> {
  const r = await platform().fetchText(`${COMMUNITY_SUMMARY_URL}?t=${Math.floor(Date.now() / 600e3)}`, { accept: "application/json" });
  const d = r.status === 200 ? JSON.parse(r.body) : null;
  const m = d && typeof d === "object" ? (d.movies && typeof d.movies === "object" ? d.movies : d) : {};
  return Object.keys(m).filter((k) => k && k.length <= 120 && typeof m[k] === "object");
}
/** 場次、票房資料裡，認定是這個編號的片（用同一套認片規則，每一筆帶自己的上映年去問）。上映中的優先，其次即將上映，再來是歷年裡最近的一次上映。
 *  片庫的片靠它接回台灣的資料：同一部片不管片名怎麼寫（重映版、4K 修復版），都開同一頁 */
export type TwFilm = { kind: "now"; m: TwMovie } | { kind: "soon"; u: UpcomingFilm } | { kind: "year"; x: BoxOfficeItem };
export async function twFilmOfImdb(id: string): Promise<TwFilm | null> {
  if (!/^tt\d+$/.test(id)) return null;
  const { ix, movies, soon, years } = await loadFilmIndex();
  // 只看台灣資料的認定（片庫自己不算）
  const tw: FilmIndex = { admin: ix.admin, by: Object.fromEntries(Object.entries(ix.by).map(([k, v]) => [k, v.filter((r) => r.src !== "片庫")])) };
  const is = (title: string, release?: string) => { const r = filmIdIn(tw, title, release); return !!r.src && r.fid === id; };
  for (const m of movies) if (is(m.title, m.release)) return { kind: "now", m };
  for (const u of soon) if (is(u.title, u.release)) return { kind: "soon", u };
  let best: BoxOfficeItem | null = null;
  for (const x of years) if (is(x.name, x.release) && (!best || String(x.release || "") > String(best.release || ""))) best = x;
  return best ? { kind: "year", x: best } : null;
}
/** 點開 TMDB 的某一部：伺服器建檔（建過的沿用），回傳固定下來的那一份。dis = 片名跟場次／票房資料裡不同年的另一部片相同，片名要加年份分開 */
export async function catalogOpen(tmdb: number, dis = false): Promise<CatalogFilm> {
  const r = await socialCall("film-open", { id: tmdb, dis });
  if (r.status === 429) throw new Error("今天查詢的次數到上限了，請明天再試");
  if (r.status === 404) throw new Error("TMDB 上找不到這部片");
  if (r.status !== 200 || !r.data || !r.data.film) throw new Error("暫時讀不到這部片，請稍後再試");
  const f = catalogNote(r.data.film as CatalogFilm);
  catalogSave();
  for (const m of [posterOnly, posterLightMem, posterFinal, posterDone]) for (const key of Object.keys(m)) if (key.indexOf(f.title) >= 0) delete (m as Record<string, unknown>)[key];
  for (const key of Object.keys(ratingsMem)) if (key.indexOf(normTitle(f.title)) === 0) delete ratingsMem[key];
  return f;
}
/** 管理員核可過的類別和海報（全站一份：片的鍵 → 類別代號／TMDB 海報路徑）。記憶體 5 分鐘、手機 1 小時；讀不到就當作沒有 */
export interface IdentOver { id: string; name: string; year: number; ry?: number /* 認定的是哪一年在台灣上映的那一部（同名不同年的片靠它分開；0 = 沒記） */ } // 管理員確認的 IMDb 對應
type OverAll = { over: Record<string, number[]>; posters: Record<string, string>; idents: Record<string, IdentOver>; alias: Record<string, string>; fw: Record<string, string> };
let genreOverMem: { at: number; job: Promise<OverAll> } | null = null;
let identOverNow: Record<string, IdentOver> = {};
let posterOverNow: Record<string, string> = {}; // 最近一次讀到的海報覆蓋（給不能等的地方同步查）
function loadOverAll(): Promise<OverAll> {
  if (genreOverMem && Date.now() - genreOverMem.at < 300e3) return genreOverMem.job;
  const job = (async (): Promise<OverAll> => {
    let disk: ({ at: number } & Partial<OverAll>) | null = null;
    try { disk = JSON.parse(cacheGet("genre-over.json") || "null"); } catch (_) {}
    const shape = (d: Partial<OverAll> | null): OverAll => ({ over: (d && d.over) || {}, posters: (d && d.posters) || {}, idents: (d && d.idents) || {}, alias: okAlias(d && d.alias), fw: okFw(d && d.fw) });
    if (disk && Date.now() - disk.at < 3600e3) return shape(disk);
    try {
      const r = await platform().fetchText(`${COMMUNITY_API}/v2/genre-over`, { accept: "application/json" });
      if (r.status === 200) { const all = shape(JSON.parse(r.body)); cacheSet("genre-over.json", JSON.stringify({ at: Date.now(), ...all })); return all; }
    } catch (_) {}
    return shape(disk);
  })().then((all) => { posterOverNow = all.posters; identOverNow = all.idents; aliasNow = all.alias; fwNow = all.fw; overLoaded = true; return all; });
  genreOverMem = { at: Date.now(), job };
  return job;
}
export function loadGenreOver(): Promise<Record<string, number[]>> {
  return loadOverAll().then((a) => a.over);
}
const TMDB_PATH = /^\/[\w.-]+$/;
/** 管理員核可的海報（確認過是 TMDB 的哪一部）：有的話各處的海報都用它。第一次要上網讀，最多等 1.2 秒，免得拖慢所有海報 */
/** 管理員的認定是針對「某一年在台灣上映的那一部」：同名、上映年差超過一年的是另一部片（《驀然回首》2024 動畫／2026 真人版），不適用。
 *  認定時有記上映年（ry）、這次也知道上映年才比；任一邊不知道就照舊適用 */
export function overApplies(title: string, release?: string): boolean {
  const o = identOverNow[communityKey(title)];
  const y = release && /\d{4}/.test(release) ? Number(release.slice(0, 4)) : 0;
  return !(o && o.ry && y && Math.abs(y - o.ry) > 1);
}
export async function posterOver(title: string, release?: string): Promise<string> {
  const k = communityKey(title);
  const all = await Promise.race([loadOverAll().catch(() => null), delay(1200).then(() => null)]);
  if (!overApplies(title, release)) return "";
  const p = (all ? all.posters : posterOverNow)[k];
  if (!p) { const cf = catalogHit(title, release); if (cf && TMDB_PATH.test(cf.p)) return "https://image.tmdb.org/t/p/w342" + cf.p; } // 片庫建檔的那一部的海報（管理員沒另外指定時）
  return p === "-" ? "-" : p && TMDB_PATH.test(p) ? "https://image.tmdb.org/t/p/w342" + p : ""; // "-" = 管理員說自動找到的那張不是這部片，不要顯示海報
}
/** 管理員確認過「這部片是 IMDb 的哪一部」：有的話三大評分照這個編號抓，不用片名猜。第一次要上網讀，最多等 1.2 秒 */
async function identOver(title: string, release?: string): Promise<IdentOver | null> {
  const k = communityKey(title);
  const all = await Promise.race([loadOverAll().catch(() => null), delay(1200).then(() => null)]);
  if (!overApplies(title, release)) return null;
  const o = (all ? all.idents : identOverNow)[k];
  if (o && /^tt\d+$/.test(o.id)) return o;
  const cf = catalogHit(title, release); // 片庫建檔的那一部
  return cf && /^tt\d+$/.test(cf.id) ? { id: cf.id, name: cf.o || cf.title, year: cf.y } : null;
}
/** 管理員剛套用了一部片的類別（和海報）：這台先記下來（清單、篩選、海報馬上跟著變），也清掉這部片記著的統計。
 *  poster：undefined = 海報不動；字串 = 換成這張（TMDB 路徑），空字串 = 拿掉覆蓋 */
export function noteGenreOver(title: string, codes: number[] | null, poster?: string, ident?: IdentOver | null): void {
  const k = communityKey(title);
  const prev = genreOverMem ? genreOverMem.job : Promise.resolve({ over: {}, posters: {}, idents: {}, alias: {}, fw: {} } as OverAll);
  const job = prev.then((o) => {
    const n: OverAll = { over: { ...o.over }, posters: { ...o.posters }, idents: { ...o.idents }, alias: o.alias, fw: o.fw };
    if (ident !== undefined) { if (ident) n.idents[k] = ident; else delete n.idents[k]; }
    if (codes) { if (codes.length) n.over[k] = codes; else delete n.over[k]; }
    if (poster !== undefined) { if (poster) n.posters[k] = poster; else delete n.posters[k]; }
    try { cacheSet("genre-over.json", JSON.stringify({ at: Date.now(), ...n })); } catch (_) {}
    posterOverNow = n.posters; identOverNow = n.idents;
    return n;
  });
  genreOverMem = { at: Date.now(), job };
  if (poster !== undefined) { posterOverNow = { ...posterOverNow }; if (poster) posterOverNow[k] = poster; else delete posterOverNow[k]; for (const m of [posterOnly, posterLightMem, posterFinal, posterDone]) for (const key of Object.keys(m)) delete (m as Record<string, unknown>)[key]; } // 海報換了：記著的查詢結果全部重來
  if (ident !== undefined) { identOverNow = { ...identOverNow }; if (ident) identOverNow[k] = ident; else delete identOverNow[k]; for (const key of Object.keys(ratingsMem)) delete ratingsMem[key]; for (const m of [posterOnly, posterLightMem, posterFinal, posterDone]) for (const key of Object.keys(m)) delete (m as Record<string, unknown>)[key]; } // 評分對應換了：記著的評分（和靠評分找的海報）重來
  delete communityMem[k];
}
/** 回報這部片的類別（勾選正確的類別組；審核制，送出後等管理員核可才生效）。回傳伺服器記下的這台的回報 */
export async function reportGenres(title: string, codes: number[], src = "", pick?: { id: number; p: string }): Promise<number[]> {
  const k = communityKey(title);
  const r = await platform().fetchText(`${COMMUNITY_API}/v2/genre-report`, { accept: "application/json", "content-type": "application/json" }, { method: "POST", body: JSON.stringify({ m: k, d: deviceId(), g: codes, src, title: baseTitle(title).slice(0, 80), tid: pick ? pick.id : 0, tp: pick ? pick.p : "" }) });
  if (r.status === 429) throw new Error("操作太頻繁，請稍後再試");
  if (r.status !== 200) throw new Error("回報沒有送出，請稍後再試");
  return (JSON.parse(r.body).mine || []) as number[];
}
/** 投票：score 1～5；0 = 取消。回傳更新後的統計 */
export async function communityVote(title: string, score: number): Promise<Community> {
  await dataReady();
  const k = dataKey(title);
  const anonFid = signedIn() ? "" : await fidForKey(k).catch(() => "");
  const r = signedIn()
    ? await socialCall("vote", { m: k, title: baseTitle(title), s: score }).then((x) => ({ status: x.status, body: JSON.stringify(x.data) }))
    : await platform().fetchText(
        `${COMMUNITY_API}/v2/vote`,
        { accept: "application/json", "content-type": "application/json" },
        { method: "POST", body: JSON.stringify({ m: k, d: deviceId(), s: score, ...(/^(tt|tm)\d+$/.test(anonFid) ? { fid: anonFid } : {}) }) } // 沒登入的評分也帶電影編號（認得出來才帶）
      );
  if (r.status === 429) throw new Error("投票太頻繁，請稍後再試");
  if (r.status !== 200) throw new Error("評分沒有送出，請稍後再試");
  const c = JSON.parse(r.body) as Community;
  communityMem[k] = { ...c, at: Date.now() };
  if (!score) delete notesMem[k];
  saveMyVote(k, c, true, baseTitle(title));
  return c;
}

/** 送出心得標籤（整組換掉；空的 = 全部拿掉）。要先評過分。回傳更新後的統計 */
export async function communityTags(title: string, tags: string[]): Promise<Community> {
  await dataReady();
  const k = dataKey(title);
  const r = signedIn()
    ? await socialCall("tags", { m: k, t: tags.slice(0, REVIEW_TAGS_MAX) }).then((x) => ({ status: x.status, body: JSON.stringify(x.data) }))
    : await platform().fetchText(
        `${COMMUNITY_API}/v2/tags`,
        { accept: "application/json", "content-type": "application/json" },
        { method: "POST", body: JSON.stringify({ m: k, d: deviceId(), t: tags.slice(0, REVIEW_TAGS_MAX) }) }
      );
  if (r.status === 429) throw new Error("操作太頻繁，請稍後再試");
  if (r.status === 409) throw new Error("要先評分才能選心得標籤");
  if (r.status !== 200) throw new Error("心得標籤沒有送出，請稍後再試");
  const c = JSON.parse(r.body) as Community;
  communityMem[k] = { ...c, at: Date.now() };
  saveMyVote(k, c, true);
  return c;
}

// ── 短評：評完分可以寫一句話（最多 60 字）。防雷：輸入框提醒不提劇情、作者可以自己標「可能有雷」（預設摺疊）、
//    送出前偵測常見的劇透字眼提醒一次、其他人可以檢舉（2 人檢舉劇透自動摺疊，3 人檢舉自動隱藏）。
export interface ReviewNote { id: number; x: string; sp: number; s: number; at: number; p?: number; my?: number; r?: number; del?: number; mine?: number; hidden?: number; by?: { name: string; color: string; emoji?: string; f?: number } }
/** 短評最多幾個字：有登入帳號的人可以寫長一點 */
export const noteMax = (): number => (signedIn() ? 140 : NOTE_MAX);
/** 網頁版一律經過自己的伺服器讀短評（才有作者的暱稱）；Scriptable／Scripting 版直接讀評分伺服器（都是匿名） */
let notesViaSite = false;
export function setNotesViaSite(on: boolean): void { notesViaSite = on; }
export interface ReviewNotes { notes: ReviewNote[]; reported: number[]; max?: number }
/** 被噓到這個分數以下的短評預設摺疊 */
export const NOTE_FOLD_AT = -5;
/** 「熱門」排序用的分數：推得多的往前，但新的也有機會（一則大約每 12 小時要多 10 倍的推才能維持在同樣的位置） */
export const noteHot = (n: ReviewNote): number => { const p = n.p || 0; return Math.sign(p) * Math.log10(Math.max(Math.abs(p), 1)) + n.at / 1000 / 45000; };
export const NOTE_MAX = 60;
export const NOTE_PLACEHOLDER = "不提劇情，說說看完的感覺";
export const NOTE_RULES = "請不要劇透、人身攻擊或貼廣告、連結。被多人檢舉的短評會自動摺疊或隱藏。";
export const REPORT_REASONS: { id: string; label: string; note: string }[] = [
  { id: "spoiler", label: "有劇透", note: "講到結局、反轉、誰死了這類看了會破哏的內容" },
  { id: "abuse", label: "不當內容", note: "人身攻擊、歧視、色情或其他讓人不舒服的內容" },
  { id: "spam", label: "廣告或無關內容", note: "廣告、洗版，或跟這部片無關" },
];
const SPOILER_RE = /結局|兇手|凶手|真相|死了|死掉|沒死|復活|反轉|爆雷|劇透|幕後黑手|最後.{0,8}(死|活|在一起|分手|贏|輸|是|變成|發現)|原來.{0,8}(是|就是)|其實.{0,8}(是|就是)|彩蛋.{0,6}(是|出現|登場)/;
/** 這句短評看起來像不像有雷（只是提醒用，不擋） */
export const noteLooksSpoiler = (text: string): boolean => SPOILER_RE.test(String(text || ""));
/** 短評的日期：今天、昨天、N 天前，再早就寫月／日（跨年加年份） */
export function noteDate(at: number): string {
  const day = (t: number) => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);
  const d = day(at), today = todayTPE();
  const diff = Math.round((Date.parse(today) - Date.parse(d)) / 86400e3);
  if (diff <= 0) return "今天";
  if (diff === 1) return "昨天";
  if (diff < 7) return `${diff} 天前`;
  return d.slice(0, 4) === today.slice(0, 4) ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : d.replace(/-/g, "/");
}
const notesMem: Record<string, { at: number; data: ReviewNotes }> = {};
function keepNotes(k: string, data: ReviewNotes): ReviewNotes {
  notesMem[k] = { at: Date.now(), data };
  const n = data.notes.filter((x) => !x.hidden && !x.del).length;
  if (communityMem[k]) communityMem[k] = { ...communityMem[k], notes: n };
  const all = readMyVotes();
  if (all[k]) { all[k].nn = n; all[k].nat = Date.now(); cacheSet("my-votes10b.json", JSON.stringify(all)); }
  return data;
}
/** 已經讀過的短評（畫面重畫時用） */
export const notesCached = (title: string): ReviewNotes | null => notesMem[dataKey(title)]?.data || null;
/** 讀一部片的短評（一分鐘內讀過就直接用） */
export async function loadNotes(title: string): Promise<ReviewNotes> {
  await dataReady();
  const k = dataKey(title);
  const hit = notesMem[k];
  if (hit && Date.now() - hit.at < 60e3) return hit.data;
  const r = notesViaSite || signedIn()
    ? await socialCall("notes", { m: k }).then((x) => ({ status: x.status, body: JSON.stringify(x.data) }))
    : await platform().fetchText(`${COMMUNITY_API}/v2/notes?m=${encodeURIComponent(k)}&d=${encodeURIComponent(deviceId())}`, { accept: "application/json" });
  if (r.status !== 200) throw new Error("短評暫時讀不到");
  return keepNotes(k, JSON.parse(r.body) as ReviewNotes);
}
async function notePost(path: string, title: string, body: Record<string, unknown>, fail: string): Promise<ReviewNotes> {
  await dataReady();
  const k = dataKey(title);
  // 登入的人用帳號身分送；檢舉在網頁版也走自己的伺服器（回來的清單才有暱稱）
  const viaSite = signedIn() || (notesViaSite && (path === "report" || path === "note-vote" || path === "note-reply"));
  const r = viaSite
    ? await socialCall(path, { m: k, title: baseTitle(title), ...body }).then((x) => ({ status: x.status, body: JSON.stringify(x.data) }))
    : await platform().fetchText(`${COMMUNITY_API}/v2/${path}`, { accept: "application/json", "content-type": "application/json" }, { method: "POST", body: JSON.stringify({ m: k, d: deviceId(), ...body }) });
  if (r.status === 429) throw new Error("操作太頻繁，請稍後再試");
  if (r.status === 409) throw new Error("要先評分才能寫短評");
  if (r.status === 422) throw new Error(/too long/.test(r.body) ? `短評最多 ${noteMax()} 個字` : /too many notes/.test(r.body) ? "同一部片最多發 5 則短評，先刪掉一則再發" : /too many replies/.test(r.body) ? "這部片你回覆得太多了，先刪掉幾則再回" : /parent gone/.test(r.body) ? "你要回覆的那一則已經不在了" : /duplicate/.test(r.body) ? "這句你已經發過了" : "短評不能放連結或聯絡方式");
  if (r.status !== 200) throw new Error(fail);
  return keepNotes(k, JSON.parse(r.body) as ReviewNotes);
}
/** 送出（或修改）自己的短評；text 空的 = 刪掉 */
export const saveNote = (title: string, text: string, spoiler: boolean): Promise<ReviewNotes> => notePost("note", title, { x: String(text || "").trim(), sp: spoiler ? 1 : 0 }, "短評沒有送出，請稍後再試");
/** 新增一則短評（同一部片最多 5 則） */
export const addNote = (title: string, text: string, spoiler: boolean, replyTo = 0): Promise<ReviewNotes> => notePost(replyTo && (notesViaSite || signedIn()) ? "note-reply" : "note-add", title, { x: String(text || "").trim(), sp: spoiler ? 1 : 0, ...(replyTo ? { r: replyTo } : {}) }, "沒有送出，請稍後再試");
/** 刪掉自己的某一則短評 */
/** 自己的短評事後補標或取消「有雷」 */
export const spoilNote = (title: string, id: number, sp: boolean): Promise<ReviewNotes> => notePost("note-spoil", title, { id, sp: sp ? 1 : 0 }, "沒有改成功，請稍後再試");
export const deleteNote = (title: string, id: number): Promise<ReviewNotes> => notePost("note-del", title, { id }, "沒有刪掉，請稍後再試");
/** 推（1）、噓（-1）或收回（0）一則短評 */
export const voteNote = (title: string, id: number, v: number): Promise<ReviewNotes> => notePost("note-vote", title, { id, v }, "沒有送出，請稍後再試");
/** 檢舉一則短評（why：REPORT_REASONS 的 id） */
export const reportNote = (title: string, id: number, why: string): Promise<ReviewNotes> => notePost("report", title, { id, why }, "檢舉沒有送出，請稍後再試");

// ── 意見回饋：設定裡寫給站長（分類＋內容），站長在管理員專區回覆、標處理狀態；回覆顯示在同一頁。
//    用裝置的匿名代號認人（跟評分同一組），不用登入、不用留聯絡方式。存在網頁版的伺服器，只有管理員看得到內容。
export interface Feedback { id: string; cat: string; text: string; at: number; status: string; reply: string; rat: number; ver?: string; plat?: string }
export const FEEDBACK_CATS: { id: string; label: string; hint: string }[] = [
  { id: "bug", label: "問題回報", hint: "哪一頁、做了什麼、看到什麼（例如：某間影城的場次打不開）" },
  { id: "data", label: "資料有誤", hint: "哪部片或哪間影城、哪裡不對（例如：場次時間、片名、片長、評分）" },
  { id: "idea", label: "功能建議", hint: "希望多什麼功能，或哪裡可以更好用" },
  { id: "other", label: "其他", hint: "想說的都可以寫" },
];
export const FEEDBACK_STATUS: Record<string, string> = { new: "已收到", doing: "處理中", done: "已處理", wont: "暫不處理" };
export const FEEDBACK_MAX = 500;
export const feedbackCat = (id: string): string => FEEDBACK_CATS.find((c) => c.id === id)?.label || "其他";
let feedbackMem: { at: number; list: Feedback[] } | null = null;
async function feedbackPost(path: string, body: Record<string, unknown>): Promise<Feedback[]> {
  const r = await platform().fetchText(`${siteApi()}/api/feedback/${path}`, { accept: "application/json", "content-type": "application/json" }, { method: "POST", body: JSON.stringify({ d: deviceId(), ...(signedIn() ? { token: accountToken!() } : {}), ...body }) });
  if (r.status === 429) throw new Error("今天送出的回饋已經到上限，明天再試");
  if (r.status !== 200) throw new Error(path === "send" ? "回饋沒有送出，請稍後再試" : "回饋暫時讀不到");
  const list = (JSON.parse(r.body).list || []) as Feedback[];
  feedbackMem = { at: Date.now(), list };
  if (list.length) cacheSet("feedback-mine.txt", "1");
  return list;
}
/** 送出一則回饋；回傳這台裝置送過的全部（新的在前） */
export const sendFeedback = (cat: string, text: string, plat: string, ver: string): Promise<Feedback[]> => feedbackPost("send", { cat, text, plat, ver });
/** 這台裝置送過的回饋和回覆（十分鐘內讀過就直接用；force = 一定重讀） */
export async function loadMyFeedback(force = false): Promise<Feedback[]> {
  if (!force && feedbackMem && Date.now() - feedbackMem.at < 600e3) return feedbackMem.list;
  return feedbackPost("mine", {});
}
/** 送過回饋的人才需要去問有沒有新回覆（沒送過的不打伺服器） */
export const feedbackSent = (): boolean => cacheGet("feedback-mine.txt") === "1" || signedIn(); // 登入的人可能在別台送過
/** 有幾則還沒看過的回覆（回覆時間比上次打開回饋頁晚） */
export function feedbackUnread(list: Feedback[]): number {
  const seen = Number(cacheGet("feedback-seen.txt")) || 0;
  return list.filter((f) => f.reply && f.rat > seen).length;
}
export const feedbackMarkSeen = (): void => cacheSet("feedback-seen.txt", String(Date.now()));

// ───────────────────────── 全台票房排行 ─────────────────────────
// 來源：國家電影及視聽文化中心「全國電影票房統計」開放資料（政府資料開放授權條款第 1 版）。
// 官方只給累計票房，所以由 GitHub Actions 每週存快照算出週票房（tools/boxoffice.mjs），App 只讀算好的小檔。

export const BOXOFFICE_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/main/dist/boxoffice.json";
export interface BoxOfficeItem {
  rank: number;
  name: string;
  country: string;
  release: string; // 上映日 YYYY-MM-DD
  theaters: number; // 上映戲院數
  week: number | null; // 這週票房（元）；mode 是 total 時沒有
  since?: boolean; // week 不是單週：官方上週還沒列入這部片，數字是上映至今的累計
  showing?: boolean; // 年度排行用：這週還有賣出票（還在上映）
  total: number; // 累計票房（元）
  tickets?: number; // 累計票數（張）
  issue?: string; // 發行商（多家用頓號接）
}
export interface BoxOffice {
  mode: "week" | "total"; // week = 週票房排行；total = 還沒有上週資料，先列近 8 週上映片的累計
  start: string;
  end: string;
  source: string;
  sourceUrl: string;
  list: BoxOfficeItem[];
  year?: BoxOfficeItem[]; // 年度總排行：今年上映的片依累計票房排，已經下檔的也在裡面（week 一律是 null）
  years?: Record<string, BoxOfficeItem[]>; // 各年的年度排行：年份 → 排行
  weeks?: { start: string; end: string }[]; // 有哪幾週的週票房可以看（新的在前；第一筆就是這一週）
  weekLists?: Record<string, BoxOfficeItem[]>; // 過去各週的排行：那一週的結束日 → 排行（選了才下載）
}
let boxMem: Promise<BoxOffice> | null = null;
let boxData: BoxOffice | null = null; // 這次執行讀到的排行（releaseOf 同步查用）
/** 讀票房排行（手機上記 6 小時；官方一週才更新一次）。排行改成排到底後換了快取檔名，舊的前 20 名不再用 */
export function loadBoxOffice(): Promise<BoxOffice> {
  return (boxMem ||= (async () => {
    try {
      const c = JSON.parse(cacheGet("boxoffice5.json") || "null");
      if (c && c.data && Date.now() - c.at < 6 * 3600e3) return c.data as BoxOffice;
    } catch (_) {}
    const r = await platform().fetchText(BOXOFFICE_URL + "?t=" + Math.floor(Date.now() / 3600e3), { accept: "application/json" });
    if (r.status !== 200) throw new Error("票房排行暫時讀不到");
    const data = JSON.parse(r.body) as BoxOffice;
    if (!data || !Array.isArray(data.list)) throw new Error("票房排行格式不對");
    cacheSet("boxoffice5.json", JSON.stringify({ at: Date.now(), data }));
    return data;
  })().then((d) => (boxData = d)).catch((e) => {
    boxMem = null;
    throw e;
  }));
}
/** 各年的年度排行（官方資料從 2016 年起），另外一個檔：切到「年度」才下載 */
export const BOXOFFICE_YEARS_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/main/dist/boxoffice-years.json";
let boxYearsMem: Promise<BoxOffice> | null = null;
/** 票房排行＋所有年份的年度排行（手機上記 6 小時）。年份檔讀不到時，照樣回傳只有今年的那份 */
export function loadBoxOfficeFull(): Promise<BoxOffice> {
  return (boxYearsMem ||= (async () => {
    const b = await loadBoxOffice();
    let years: Record<string, BoxOfficeItem[]> | null = null;
    let countries: string[] = []; // 年份檔裡國別只存編號（c），名稱在這裡
    let issuers: string[] = []; // 發行商也是編號（d）；累計票數在 k
    try {
      const c = JSON.parse(cacheGet("boxoffice-years3.json") || "null"); // 檔名換過：新版每一筆多了發行商與票數
      if (c && c.years && c.end === b.end && Date.now() - c.at < 6 * 3600e3) { years = c.years; countries = c.countries || []; issuers = c.issuers || []; }
    } catch (_) {}
    if (!years) {
      const r = await platform().fetchText(BOXOFFICE_YEARS_URL + "?t=" + Math.floor(Date.now() / 3600e3), { accept: "application/json" });
      if (r.status !== 200) throw new Error("年度排行暫時讀不到");
      const d = JSON.parse(r.body);
      if (!d || typeof d.years !== "object") throw new Error("年度排行格式不對");
      years = d.years as Record<string, BoxOfficeItem[]>;
      countries = Array.isArray(d.countries) ? d.countries : [];
      issuers = Array.isArray(d.issuers) ? d.issuers : [];
      try { cacheSet("boxoffice-years3.json", JSON.stringify({ at: Date.now(), end: d.end, years, countries, issuers })); } catch (_) {}
    }
    // 年份檔為了省空間沒有 week、country 欄位：補上預設值
    const full: Record<string, BoxOfficeItem[]> = {};
    for (const y of Object.keys(years)) full[y] = years[y].map((x) => { const r = x as BoxOfficeItem & { c?: number; d?: number; k?: number }; return { ...x, week: null, country: x.country || countries[r.c ?? -1] || "", issue: x.issue || issuers[r.d ?? -1] || "", tickets: x.tickets || r.k || 0 }; });
    return (boxFullLatest = { ...b, years: { ...(b.years || {}), ...full } }); // 記下來：找重映片的首輪時用
  })().catch(async (e) => {
    boxYearsMem = null; // 下次再試
    return loadBoxOffice(); // 至少有今年的
  }));
}
/** 過去各週的週票房排行，另外一個檔：選了過去的週次才下載 */
export const BOXOFFICE_WEEKS_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/main/dist/boxoffice-weeks.json";
let boxWeeksMem: Promise<BoxOffice> | null = null;
/** 票房排行＋過去各週的排行（手機上記 6 小時）。讀不到時回傳只有這一週的那份 */
export function loadBoxOfficeWeeks(): Promise<BoxOffice> {
  return (boxWeeksMem ||= (async () => {
    const b = await loadBoxOffice();
    let weeks: { start: string; end: string; list: BoxOfficeItem[] }[] | null = null;
    try {
      const c = JSON.parse(cacheGet("boxoffice-weeks.json") || "null");
      if (c && c.weeks && c.end === b.end && Date.now() - c.at < 6 * 3600e3) weeks = c.weeks;
    } catch (_) {}
    if (!weeks) {
      const r = await platform().fetchText(BOXOFFICE_WEEKS_URL + "?t=" + Math.floor(Date.now() / 3600e3), { accept: "application/json" });
      if (r.status !== 200) throw new Error("過去的週票房暫時讀不到");
      const d = JSON.parse(r.body);
      if (!d || !Array.isArray(d.weeks)) throw new Error("過去的週票房格式不對");
      weeks = d.weeks as { start: string; end: string; list: BoxOfficeItem[] }[];
      cacheSet("boxoffice-weeks.json", JSON.stringify({ at: Date.now(), end: b.end, weeks }));
    }
    const weekLists: Record<string, BoxOfficeItem[]> = {};
    for (const w of weeks) weekLists[w.end] = w.list.map((x) => ({ ...x, country: x.country || "" }));
    return { ...b, weekLists };
  })().catch(async () => {
    boxWeeksMem = null; // 下次再試
    return loadBoxOffice();
  }));
}
/** 週票房可以選的週次（新的在前）。label 是日期區間，note 是「最新／上週／3 週前」 */
export function boxWeekOptions(b: BoxOffice): { id: string; label: string; note: string }[] {
  if (b.mode !== "week") return [];
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const all = (b.weeks && b.weeks.length ? b.weeks : [{ start: b.start, end: b.end }]).slice().sort((x, y) => y.end.localeCompare(x.end));
  return all.map((w) => {
    const ago = Math.round((Date.parse(b.end) - Date.parse(w.end)) / (7 * 86400e3));
    return { id: w.end, label: `${md(w.start)}–${md(w.end)}`, note: ago <= 0 ? "最新" : ago === 1 ? "上週" : `${ago} 週前` };
  });
}
/** 實際採用的週次：選的那一週有效就用，否則是最新的一週。past = 不是最新的一週 */
export function boxWeekPicked(b: BoxOffice, week?: string): { id: string; past: boolean } {
  const opts = boxWeekOptions(b);
  const id = week && opts.some((o) => o.id === week) ? week : b.end;
  return { id, past: id !== b.end };
}
/** 金額：1.53 億、1,534 萬 */
export function money(n: number): string {
  if (n >= 1e8) return (n / 1e8).toFixed(2).replace(/\.?0+$/, "") + " 億";
  if (n >= 1e4) return String(Math.round(n / 1e4)).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " 萬";
  return String(Math.round(n)) + " 元";
}
/** 票房上的片名對到場次通的電影（對得到就能點進去看場次） */
export function matchBoxOffice<T extends { title: string }>(name: string, movies: T[]): T | undefined {
  const k = communityKey(name);
  return movies.find((m) => communityKey(m.title) === k);
}
/** 排行下方的說明：有「上映至今」的片時多解釋一句 */
export function boxOfficeNote(b: BoxOffice): string {
  return b.list.some((x) => x.since)
    ? "標「上映至今」的是官方這週才第一次列入的新片：沒有上週的數字可以相減，排名用的是上映以來的累計，會比單週多。"
    : "";
}
/** 同上，但先把片單整理成對照表：排行有好幾千列時，不用每一列都把整份片單比一遍 */
export function boxMatcher<T extends { title: string }>(movies: T[]): (name: string) => T | undefined {
  const map: Record<string, T> = {};
  for (const m of movies) map[communityKey(m.title)] ||= m;
  return (name) => map[communityKey(name)];
}
/** 排行的期間說明：「10/26–11/1 週票房」或「截至 11/1 累計」 */
export function boxOfficeLabel(b: BoxOffice): string {
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return b.mode === "week" ? `${md(b.start)}–${md(b.end)} 全台週票房` : `近期上映電影累計票房（截至 ${md(b.end)}）`;
}

// ───────────────────────── 版本檢查 ─────────────────────────

const VERSION_URL = "https://raw.githubusercontent.com/morgan91204/scriptable-movie-schedule/main/dist/version.json";
/** Scripting 一鍵重新匯入（會覆蓋成 GitHub 上的最新版，設定不受影響） */
export const SCRIPTING_IMPORT_URL =
  "https://www.scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Fmorgan91204%2Fscriptable-movie-schedule%2Ftree%2Fmain%2Fscripting%22%5D";
const verNum = (v: string) => Number(String(v || "").replace(/\D/g, "")) || 0; // 2026.11.05-2139 與 2026.11.05.2139 都變成 202611052139

/** 查 GitHub 上的最新版本；查不到回傳 null */
export async function checkLatest(current: string): Promise<{ latest: string; isLatest: boolean } | null> {
  try {
    const r = await platform().fetchText(VERSION_URL + "?t=" + Date.now(), { accept: "application/json" });
    if (r.status < 200 || r.status >= 300) return null;
    const latest = String(JSON.parse(r.body).version || "");
    if (!latest) return null;
    return { latest, isLatest: verNum(current) >= verNum(latest) };
  } catch (_) {
    return null;
  }
}

// ───────────────────────── 訂票 ─────────────────────────

/** 各連鎖的官方 App（App Store 台灣區 ID）。順序有意義：美麗新要在美麗華前面 */
// schemes：可能的 App 網址開頭（官方沒有公開；從 App Store 的 bundle id 推測，bundle id 本身也常被拿來當 scheme）；Scripting 版會逐一試開，有裝就直接進 App
// bundle id（2026-11 由 itunes.apple.com/lookup 查得）：威秀 com.vieshow.vscinemas、秀泰 tw.com.maimai.showtimes、國賓 tw.com.langshin.AmbassadorLookMovie、
// 新光 com.bonjays.skcinema.test、美麗新 tw.com.miramarcinemas.MiramarCinemasBookingOnline、美麗華 com.movie.Mirmar、喜樂時代 com.century-asia.app、樂聲 com.studiow.luxcinema、百老匯 com.broadwaycinemas.app
export const CINEMA_APPS: { re: RegExp; name: string; id: string; schemes: string[] }[] = [
  { re: /威秀|MUVIE|^vscinemas/i, name: "威秀影城", id: "6761522320", schemes: ["vscinemas", "vieshow", "vieshowcinemas", "com.vieshow.vscinemas"] },
  { re: /秀泰|^showtimes/i, name: "秀泰影城", id: "1152850053", schemes: ["showtimes", "showtimescinema", "maimaishowtimes", "tw.com.maimai.showtimes"] },
  { re: /國賓|^ambassador/i, name: "國賓看電影", id: "435465064", schemes: ["ambassador", "ambassadorlookmovie", "ambassadortheatres", "ambassadorcinemas", "ambassadorapp", "lookmovie", "langshin", "tw.com.langshin.AmbassadorLookMovie", "tw.com.langshin.ambassadorlookmovie"] },
  { re: /新光影城|^skcinemas/i, name: "新光影城", id: "6747376383", schemes: ["skcinemas", "skcinema", "com.bonjays.skcinema.test", "com.bonjays.skcinema"] },
  { re: /美麗新/, name: "美麗新影城", id: "581548701", schemes: ["miramarcinemas", "miramarcinemasbookingonline", "tw.com.miramarcinemas.MiramarCinemasBookingOnline"] },
  { re: /美麗華|^miramar/i, name: "美麗華影城", id: "1446574681", schemes: ["miramar", "mirmar", "miramarcinema", "com.movie.Mirmar"] },
  { re: /喜樂時代|^centuryasia/i, name: "喜樂時代影城", id: "6751645458", schemes: ["centuryasia", "century-asia", "com.century-asia.app"] },
  { re: /樂聲|^lux$/i, name: "樂聲影城", id: "833368283", schemes: ["luxcinema", "lux", "com.studiow.luxcinema"] },
  { re: /百老匯/, name: "龍祥百老匯影城", id: "6446755867", schemes: ["broadwaycinemas", "broadway", "com.broadwaycinemas.app"] },
];

/** 這間影城的官方 App（沒有就回傳 null） */
export function cinemaApp(c: Cinema): { name: string; id: string; url: string; schemes: string[] } | null {
  const a = CINEMA_APPS.find((x) => x.re.test(c.name) || x.re.test(c.id));
  // itms-apps:// 直接打開 App Store 的 App 頁：已安裝會顯示「打開」，沒安裝可以直接下載
  return a ? { name: a.name, id: a.id, url: `itms-apps://apps.apple.com/tw/app/id${a.id}`, schemes: a.schemes } : null;
}

/** 訂票網頁：場次頁給的官方訂票連結 → 影城官網 → 時刻表 */
export async function bookingUrl(p: { cinema: Cinema; booking?: string }): Promise<string> {
  if (p.booking) return p.booking;
  try {
    return (await datesOf(p.cinema)).site || p.cinema.url;
  } catch (_) {
    return p.cinema.url;
  }
}

// ───────────────────────── 分享 ─────────────────────────

export function shareText(p: { movie: { title: string }; version: { label: string }; cinema: Cinema; address?: string }, start: Date, end?: Date, seat?: string, app: MapsApp = "apple"): string {
  const maps = mapsUrl(p.cinema.name, p.address, app, true);
  return [
    `🎬 ${p.movie.title}`,
    `🕒 ${fmt(start)}${end ? ` – ${fmt(end).slice(-5)}` : ""}`,
    `📍 ${p.cinema.name}（${p.version.label}）`,
    seat ? `💺 ${seat}` : "",
    p.address ? `🏠 ${p.address}` : "",
    `🗺 ${maps}`,
  ].filter(Boolean).join("\n");
}
