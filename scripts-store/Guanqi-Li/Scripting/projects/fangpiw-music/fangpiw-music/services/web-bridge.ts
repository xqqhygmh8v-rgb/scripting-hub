// Service: talks to fangpiw.com through a hidden WebView.
// It only knows how to run page scripts and return plain data;
// when to search / play / retry is the app layer's decision.

import { runtime, type WebController } from "../platform/runtime"
import type { Song } from "../domain/types"

const BASE = "https://www.fangpiw.com"
const BRIDGE_INSTALL_JS =
  "window.__bridge = (id, value) => {" +
  " window.webkit.messageHandlers.bridge" +
  ".postMessage({ id, value }); }; return true"

export class FangpiwWebBridge {
  controller: WebController | null = null
  private seq = 0
  private pending = new Map<string, (value: unknown) => void>()

  get isSupported(): boolean {
    return !!runtime.WebViewController
  }

  async start(): Promise<void> {
    if (!runtime.WebViewController) throw new Error("当前环境不支持网页")
    this.controller = new runtime.WebViewController()
    await this.controller.addScriptMessageHandler("bridge", raw => {
      const msg = raw as { id?: string; value?: unknown }
      if (msg.id && this.pending.has(msg.id)) {
        this.pending.get(msg.id)!(msg.value)
        this.pending.delete(msg.id)
      }
      return true
    })
    await this.controller.loadURL(BASE + "/")
    await new Promise(r => setTimeout(r, 3500))
    await this.controller.evaluateJavaScript(
      BRIDGE_INSTALL_JS.replace("return true", "return document.title"))
  }

  /** Re-install the bridge after the user finishes a verification page. */
  async reinstallBridge(): Promise<void> {
    await this.controller?.evaluateJavaScript(BRIDGE_INSTALL_JS)
  }

  private callPage(js: string): Promise<unknown> {
    if (!this.controller) return Promise.reject(new Error("网页未就绪"))
    const id = "c" + (++this.seq)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id); reject(new Error("超时"))
      }, 30000)
      this.pending.set(id, value => { clearTimeout(timer); resolve(value) })
      void this.controller!.evaluateJavaScript(
        "(async () => { try { const r = await (" + js + ");" +
        " window.__bridge(" + JSON.stringify(id) + ", r); }" +
        " catch (e) { window.__bridge(" + JSON.stringify(id) +
        ", { error: String(e) }); } })(); return true")
        .catch(error => {
          clearTimeout(timer); this.pending.delete(id); reject(error)
        })
    })
  }

  async searchSongs(keyword: string): Promise<Song[]> {
    const result = await this.callPage(`(async () => {
    const res = await fetch("/s/" + encodeURIComponent(${JSON.stringify(keyword)}));
    const html = await res.text();
    if (html.includes("Just a moment")) return { error: "verify" };
    const doc = new DOMParser().parseFromString(html, "text/html");
    const seen = new Set(); const songs = [];
    doc.querySelectorAll('a[href*="/music/"]').forEach(a => {
      const m = a.getAttribute("href").match(/\\/music\\/(\\d+)/);
      if (!m || seen.has(m[1])) return;
      const row = a.closest("li") || a.parentElement;
      const text = (row ? row.textContent : a.textContent)
        .replace(/\\s+/g, " ").trim();
      const name = a.textContent.replace(/\\s+/g, " ").trim();
      if (!name) return;
      seen.add(m[1]);
      let artist = "";
      const singer = row ? row.querySelector('a[href*="/singer/"]') : null;
      if (singer) artist = singer.textContent.trim();
      let title = name;
      const parts = name.split(" - ");
      if (parts.length > 1) {
        title = parts[0].trim();
        if (!artist) artist = parts.slice(1).join(" - ").trim();
      }
      const img = row ? row.querySelector("img") : null;
      const cover = img ? (img.getAttribute("data-src") || img.src) : "";
      songs.push({ id: m[1], name: title, artist, cover });
    });
    return { songs };
  })()`) as { songs?: Song[]; error?: string }
    if (result.error === "verify") throw new Error("verify")
    if (result.error) throw new Error(result.error)
    return result.songs ?? []
  }

  async resolvePlayUrl(song: Song): Promise<{ url: string; cover?: string }> {
    if (!this.controller) throw new Error("网页未就绪")
    await this.controller.loadURL(BASE + "/music/" + song.id)
    await new Promise(r => setTimeout(r, 2500))
    await this.reinstallBridge()
    const result = await this.callPage(`(async () => {
    if (document.body.innerText.includes("Just a moment"))
      return { error: "verify" };
    const app = window.appData || {};
    const playId = app.play_id || app.playId || app.id ||
      (document.body.innerHTML.match(/play_id["']?\\s*[:=]\\s*["']?(\\d+)/) || [])[1];
    if (!playId) return { error: "no play_id " + JSON.stringify(app).slice(0, 120) };
    const body = new URLSearchParams({ id: String(playId), purpose: "play" });
    const res = await fetch("/member/common-play-url", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: body.toString(),
    });
    const data = await res.json();
    const url = data?.data?.url || data?.url;
    const img = document.querySelector('img[alt*="封面"]') ||
      [...document.querySelectorAll("img")].find(i =>
        (i.getAttribute("data-src") || i.src || "").includes("cover"));
    const cover = img ? (img.getAttribute("data-src") || img.src) : "";
    return url ? { url, cover } : { error: data?.msg || "no url" };
  })()`) as { url?: string; cover?: string; error?: string }
    if (!result.url) throw new Error(result.error || "no url")
    return { url: result.url, cover: result.cover || undefined }
  }
}
