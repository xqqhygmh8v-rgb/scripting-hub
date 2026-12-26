// 平台介面：資料層（core.ts）只透過這裡碰網路、解析器執行環境與儲存，
// 讓同一份資料層可以同時給 Scriptable 版（src/main.tsx）和 Scripting 版（scripting/）使用。

export interface Platform {
  /** 下載網頁文字（opts 可以改成 POST 並帶 body，給片刻評分投票用） */
  fetchText(url: string, headers: Record<string, string>, opts?: { method?: string; body?: string }): Promise<{ status: number; body: string }>;
  /** 在隱藏的 WebView 執行一段 JavaScript 函式本體（內含 return），回傳字串 */
  runInWebView(body: string): Promise<string>;
  /** 使用者設定（會跟著 iCloud／App 同步） */
  loadSettingsJSON(): Promise<string | null>;
  saveSettingsJSON(json: string): void;
  /** 本機快取 */
  cacheGet(name: string): string | null;
  cacheSet(name: string, value: string): void;
  /** 圖片快取：已抓到手機上的圖，回傳畫面可以直接用的來源（Scriptable 是 data: 網址、Scripting 是檔案路徑），沒有就回傳 null */
  cachedImage(url: string): string | null;
  /** 把圖片抓到手機快取（已有就直接回傳），失敗回傳 null */
  cacheImage(url: string): Promise<string | null>;
  /** 這段內容的版本編號，跟 data 分支 versions.json 同一種算法（git 的內容編號前 16 碼：sha1("blob <位元組數>\0" + 內容)）。
   *  只有網頁版提供；沒有這個函式的平台不啟用版本清單（core.ts 的 dataSame／dataGet），行為和請求跟以前完全一樣 */
  dataVersion?(text: string): Promise<string>;
}

let current: Platform | null = null;

export function setPlatform(p: Platform): void {
  current = p;
}

export function platform(): Platform {
  if (!current) throw new Error("platform 尚未設定");
  return current;
}
