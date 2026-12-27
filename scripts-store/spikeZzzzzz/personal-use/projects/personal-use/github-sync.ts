import {
  exportLocalLibrarySnapshot,
  mergeRemoteLibrarySnapshot,
} from "./local-library";

const TOKEN_KEY = "sehviewer.github.token.v1";
const DATA_KEY = "sehviewer.github.data-key.v1";
const PASS_KEY = "sehviewer.github.passphrase.v1";
const META_KEY = "sehviewer.github.sync.meta.v1";
const FILE_PATH = "sehviewer/data-v2.enc";
const LEGACY_FILE_PATH = "sehviewer/data-v1.enc";
const DEFAULT_OWNER = "spikeZzzzzz";
const DEFAULT_REPO = "personal-use-data";
const API_ROOT = "https://api.github.com";
const API_VERSION = "2022-11-28";
const USER_AGENT = "PersonalUseReader/2.3.2";
const AUTO_UPLOAD_DELAY = 60 * 1000;
const SHELF_FILE = () => `${FileManager.documentsDirectory}/sehShelf2/library.json`;

export interface GitHubSyncMeta {
  owner: string;
  repository: string;
  branch: string;
  fileSha?: string;
  lastUploadAt?: number;
  lastDownloadAt?: number;
  lastRemoteDeleteAt?: number;
  lastLocalChangeAt?: number;
  lastError?: string;
}

export interface GitHubSyncStatus {
  connected: boolean;
  busy: boolean;
  message: string;
  meta: GitHubSyncMeta | null;
}

export class GitHubSyncError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "GitHubSyncError";
  }
}

let autoUploadTimer: ReturnType<typeof setTimeout> | null = null;
let busy = false;
let statusListener: (() => void) | null = null;

function readMeta(): GitHubSyncMeta | null {
  try {
    const raw = Storage.get(META_KEY) as string;
    return raw ? JSON.parse(raw) as GitHubSyncMeta : null;
  } catch {
    return null;
  }
}

function writeMeta(meta: GitHubSyncMeta | null): void {
  try {
    if (meta) Storage.set(META_KEY, JSON.stringify(meta));
    else Storage.remove(META_KEY);
  } catch {}
  statusListener?.();
}

export function subscribeGitHubSync(listener: () => void): () => void {
  statusListener = listener;
  return () => { if (statusListener === listener) statusListener = null; };
}

export function getGitHubSyncStatus(): GitHubSyncStatus {
  const meta = readMeta();
  return {
    connected: !!getGitHubToken() && !!meta?.owner && !!meta.repository,
    busy,
    message: meta?.lastError || (meta?.lastRemoteDeleteAt
      ? `远端加密数据已删除：${new Date(meta.lastRemoteDeleteAt).toLocaleString()}`
      : meta?.lastUploadAt ? `上次上传：${new Date(meta.lastUploadAt).toLocaleString()}` : "尚未同步"),
    meta,
  };
}

export function getGitHubToken(): string {
  try {
    const secure = Keychain.get(TOKEN_KEY);
    if (secure) return secure;
  } catch {}
  try {
    const raw = Storage.get("ehviewer_config") as string;
    const legacy = raw ? (JSON.parse(raw).githubToken || "") : "";
    if (legacy) {
      const saved = Keychain.set(TOKEN_KEY, legacy, { accessibility: "unlocked_this_device", synchronizable: false });
      if (saved && Keychain.get(TOKEN_KEY) === legacy) {
        const config = JSON.parse(raw);
        delete config.githubToken;
        Storage.set("ehviewer_config", JSON.stringify(config));
      }
      return legacy;
    }
  } catch {}
  return "";
}

export function saveGitHubToken(token: string): boolean {
  const value = token.trim();
  if (!value) return false;
  try {
    return Keychain.set(TOKEN_KEY, value, { accessibility: "unlocked_this_device", synchronizable: false });
  } catch {
    return false;
  }
}

export function destroyGitHubToken(): boolean {
  try { return Keychain.remove(TOKEN_KEY); } catch { return false; }
}

export function getSyncPassphrase(): string {
  try { return Keychain.get(PASS_KEY) || ""; } catch { return ""; }
}

export function saveSyncPassphrase(passphrase: string): boolean {
  const value = passphrase.trim();
  if (!value) return true;
  try {
    return Keychain.set(PASS_KEY, value, { accessibility: "unlocked_this_device", synchronizable: false });
  } catch { return false; }
}

export function clearSyncPassphrase(): boolean {
  try { return Keychain.remove(PASS_KEY); } catch { return false; }
}

function bytesToBase64(data: Data): string {
  return data.toBase64String();
}

function base64ToData(value: string): Data {
  const data = Data.fromBase64String(value.replace(/\s/g, ""));
  if (!data) throw new GitHubSyncError("远程数据编码无效");
  return data;
}

function encryptionKey(): Data {
  try {
    const existing = Keychain.getData(DATA_KEY, { synchronizable: false });
    if (existing) return existing;
    const generated = Crypto.generateSymmetricKey(256);
    if (!Keychain.setData(DATA_KEY, generated, { accessibility: "unlocked_this_device", synchronizable: false })) throw new GitHubSyncError("无法保存本地加密密钥");
    return generated;
  } catch (e) {
    if (e instanceof GitHubSyncError) throw e;
    throw new GitHubSyncError("无法生成本地加密密钥");
  }
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function bytesToB64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? B64[n & 63] : "=");
  }
  return out;
}
function utf8Bytes(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 128) out.push(c);
    else if (c < 2048) out.push(192 | (c >> 6), 128 | (c & 63));
    else if (c >= 55296 && c < 56320 && i + 1 < str.length) {
      const n = 65536 + (((c & 1023) << 10) | (str.charCodeAt(++i) & 1023));
      out.push(240 | (n >> 18), 128 | ((n >> 12) & 63), 128 | ((n >> 6) & 63), 128 | (n & 63));
    } else out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
  }
  return new Uint8Array(out);
}
const SHA_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256Bytes(msg: Uint8Array): Uint8Array {
  const r = (n: number, b: number) => (n >>> b) | (n << (32 - b));
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bitLen = msg.length * 8, padLen = ((msg.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen); buf.set(msg); buf[msg.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(padLen - 8, Math.floor(bitLen / 4294967296), false); dv.setUint32(padLen - 4, bitLen >>> 0, false);
  const w = new Int32Array(64);
  for (let i = 0; i < padLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = dv.getInt32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = r(w[j-15],7)^r(w[j-15],18)^(w[j-15]>>>3), s1 = r(w[j-2],17)^r(w[j-2],19)^(w[j-2]>>>10);
      w[j] = (w[j-16]+s0+w[j-7]+s1)|0;
    }
    let [a,b,c,d,e,f,g,h] = H;
    for (let j = 0; j < 64; j++) {
      const S1 = r(e,6)^r(e,11)^r(e,25), ch = (e&f)^((~e)&g), t1 = (h+S1+ch+SHA_K[j]+w[j])|0;
      const S0 = r(a,2)^r(a,13)^r(a,22), maj = (a&b)^(a&c)^(b&c), t2 = (S0+maj)|0;
      h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
    }
    H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0;
    H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
  }
  const out = new Uint8Array(32), odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i] >>> 0, false);
  return out;
}
function derivePassphraseKey(passphrase: string, salt: string, rounds = 2000): Data {
  const seed = utf8Bytes(passphrase + ":" + salt);
  let digest = sha256Bytes(seed);
  for (let i = 1; i < rounds; i++) {
    const next = new Uint8Array(digest.length + seed.length);
    next.set(digest); next.set(seed, digest.length);
    digest = sha256Bytes(next);
  }
  return base64ToData(bytesToB64(digest));
}
function readShelfSnapshot(): any {
  try {
    const fp = SHELF_FILE();
    if (!FileManager.existsSync(fp)) return null;
    const raw = FileManager.readAsStringSync(fp);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function mergeShelfSnapshot(remote: any): void {
  if (!remote || typeof remote !== "object") return;
  try {
    const fp = SHELF_FILE(), dir = fp.slice(0, fp.lastIndexOf("/"));
    if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true);
    const local = readShelfSnapshot() || {};
    const merged: any = { ...remote, ...local };
    const idOf = (x: any) => String(!!x?.site) + ":" + String(x?.gid);
    for (const k of ["history", "favs"]) {
      const seen = new Set<string>(), out: any[] = [];
      for (const item of [...(Array.isArray(local[k]) ? local[k] : []), ...(Array.isArray(remote[k]) ? remote[k] : [])]) {
        const id = idOf(item); if (!seen.has(id)) { seen.add(id); out.push(item); }
      }
      if (out.length) merged[k] = out;
    }
    merged.progress = { ...(remote.progress || {}), ...(local.progress || {}) };
    const text = JSON.stringify(merged);
    FileManager.writeAsStringSync(fp + ".tmp", text);
    JSON.parse(FileManager.readAsStringSync(fp + ".tmp"));
    FileManager.writeAsStringSync(fp, text);
    try { if (FileManager.existsSync(fp + ".tmp")) FileManager.removeSync(fp + ".tmp"); } catch {}
  } catch {}
}
function safeSettingsSnapshot(): Record<string, any> | null {
  try {
    const raw = Storage.get("ehviewer_config") as string;
    if (!raw) return null;
    const cfg = JSON.parse(raw);
    delete cfg.cookie; delete cfg.githubToken;
    return cfg;
  } catch { return null; }
}
function encryptSnapshot(snapshot: unknown): string {
  const plain = Data.fromRawString(JSON.stringify(snapshot));
  if (!plain) throw new GitHubSyncError("无法编码本地资料库");
  const pass = getSyncPassphrase();
  if (pass) {
    const salt = bytesToBase64(Crypto.generateSymmetricKey(128));
    const encrypted = Crypto.encryptAESGCM(plain, derivePassphraseKey(pass, salt));
    if (!encrypted) throw new GitHubSyncError("本地加密失败");
    return JSON.stringify({ version: 2, algorithm: "AES-256-GCM", kdf: "sha256-2000", salt, createdAt: Date.now(), content: bytesToBase64(encrypted) });
  }
  const encrypted = Crypto.encryptAESGCM(plain, encryptionKey());
  if (!encrypted) throw new GitHubSyncError("本地加密失败");
  return JSON.stringify({ version: 1, algorithm: "AES-256-GCM", createdAt: Date.now(), content: bytesToBase64(encrypted) });
}
function decryptSnapshot(text: string): any {
  let envelope: any;
  try { envelope = JSON.parse(text); } catch { throw new GitHubSyncError("远程同步文件不是有效 JSON"); }
  if (envelope?.algorithm !== "AES-256-GCM" || typeof envelope.content !== "string") throw new GitHubSyncError("不支持的同步文件格式");
  let key: Data;
  if (envelope.version === 2) {
    const pass = getSyncPassphrase();
    if (!pass || typeof envelope.salt !== "string") throw new GitHubSyncError("请先填写与上传时相同的同步口令");
    key = derivePassphraseKey(pass, envelope.salt);
  } else if (envelope.version === 1) key = encryptionKey();
  else throw new GitHubSyncError("不支持的同步文件版本");
  const plain = Crypto.decryptAESGCM(base64ToData(envelope.content), key);
  if (!plain) throw new GitHubSyncError(envelope.version === 2 ? "同步口令错误或数据已损坏" : "无法解密旧版资料：本机密钥不匹配或数据已损坏");
  try { return JSON.parse(plain.toDecodedString()); } catch { throw new GitHubSyncError("解密后的资料格式无效"); }
}

async function request<T>(token: string, path: string, init: any = {}): Promise<{ status: number; value: T | null; response: any }> {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  let value: any = null;
  if (text) { try { value = JSON.parse(text); } catch { value = text; } }
  if (!response.ok) {
    const message = value && typeof value === "object" && value.message ? value.message : `GitHub 请求失败（HTTP ${response.status}）`;
    throw new GitHubSyncError(message, response.status);
  }
  return { status: response.status, value: value as T, response };
}

function encodePath(path: string): string { return path.split("/").map(encodeURIComponent).join("/"); }
function repositoryName(login: string): string { return `sehviewer-private-sync-${login.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 30)}`; }

export async function connectGitHub(token: string, passphrase = ""): Promise<GitHubSyncMeta> {
  if (!saveGitHubToken(token)) throw new GitHubSyncError("Token 无法保存到本机安全存储");
  if (passphrase.trim() && !saveSyncPassphrase(passphrase)) throw new GitHubSyncError("同步口令无法保存到本机钥匙串");
  try {
    const existing = await request<any>(token, `/repos/${DEFAULT_OWNER}/${DEFAULT_REPO}`);
    if (existing.value?.private !== true) throw new GitHubSyncError("拒绝同步：目标仓库不是私有仓库");
    const meta: GitHubSyncMeta = { owner: DEFAULT_OWNER, repository: DEFAULT_REPO, branch: existing.value.default_branch || "main" };
    writeMeta({ ...meta, lastError: undefined });
    return meta;
  } catch (e) {
    destroyGitHubToken();
    throw e;
  }
}

export async function uploadGitHubData(): Promise<void> {
  const token = getGitHubToken();
  const meta = readMeta();
  if (!token || !meta) throw new GitHubSyncError("请先连接 GitHub");
  if (busy) return;
  busy = true; statusListener?.();
  try {
    const repoInfo = await request<any>(token, `/repos/${encodeURIComponent(meta.owner)}/${encodeURIComponent(meta.repository)}`);
    if (repoInfo.value?.private !== true) throw new GitHubSyncError("安全拦截：目标仓库已不再是私有仓库，已停止上传");
    const gfRaw = (() => { try { const r = Storage.get("sehviewer_global_filters_v1") as string; return r ? JSON.parse(r) : null; } catch { return null; } })();
    const snapshot = { schema: 2, recordedAt: Date.now(), library: exportLocalLibrarySnapshot(), shelf: readShelfSnapshot(), settings: safeSettingsSnapshot(), globalFilters: gfRaw };
    const body = encryptSnapshot(snapshot);
    const path = `/repos/${encodeURIComponent(meta.owner)}/${encodeURIComponent(meta.repository)}/contents/${encodePath(FILE_PATH)}`;
    let sha: string | undefined;
    try { sha = (await request<any>(token, `${path}?ref=${encodeURIComponent(meta.branch)}`)).value?.sha; } catch (e: any) { if (e.status !== 404) throw e; }
    const payload: any = { message: "Update encrypted reader sync data", content: bytesToBase64(Data.fromRawString(body)!), branch: meta.branch };
    if (sha) payload.sha = sha;
    const result = await request<any>(token, path, { method: "PUT", body: JSON.stringify(payload) });
    writeMeta({ ...meta, fileSha: result.value?.content?.sha || sha, lastUploadAt: Date.now(), lastRemoteDeleteAt: undefined, lastLocalChangeAt: undefined, lastError: undefined });
  } catch (e: any) {
    writeMeta({ ...meta, lastError: e.message || "上传失败" });
    throw e;
  } finally { busy = false; statusListener?.(); }
}

export async function downloadAndMergeGitHubData(): Promise<void> {
  const token = getGitHubToken();
  const meta = readMeta();
  if (!token || !meta) throw new GitHubSyncError("请先连接 GitHub");
  if (busy) return;
  busy = true; statusListener?.();
  try {
    const base = `/repos/${encodeURIComponent(meta.owner)}/${encodeURIComponent(meta.repository)}/contents/`;
    let result: any;
    try { result = await request<any>(token, `${base}${encodePath(FILE_PATH)}?ref=${encodeURIComponent(meta.branch)}`); }
    catch (e: any) { if (e.status !== 404) throw e; result = await request<any>(token, `${base}${encodePath(LEGACY_FILE_PATH)}?ref=${encodeURIComponent(meta.branch)}`); }
    const content = result.value?.content;
    if (typeof content !== "string") throw new GitHubSyncError("同步文件内容为空");
    const decoded = decryptSnapshot(base64ToData(content).toDecodedString());
    if (!decoded?.library) throw new GitHubSyncError("远程同步资料缺少本地资料库");
    mergeRemoteLibrarySnapshot(decoded.library);
    if (decoded.shelf) mergeShelfSnapshot(decoded.shelf);
    if (decoded.globalFilters && Array.isArray(decoded.globalFilters.categories) && Array.isArray(decoded.globalFilters.rules)) {
      try { if (!Storage.get("sehviewer_global_filters_v1")) Storage.set("sehviewer_global_filters_v1", JSON.stringify(decoded.globalFilters)); } catch {}
    }
    writeMeta({ ...meta, fileSha: result.value.sha, lastDownloadAt: Date.now(), lastRemoteDeleteAt: undefined, lastError: undefined });
  } catch (e: any) {
    writeMeta({ ...meta, lastError: e.message || "读取失败" });
    throw e;
  } finally { busy = false; statusListener?.(); }
}

export async function deleteRemoteGitHubData(): Promise<void> {
  const token = getGitHubToken();
  const meta = readMeta();
  if (!token || !meta) throw new GitHubSyncError("请先连接 GitHub");
  if (busy) throw new GitHubSyncError("GitHub 同步操作正在进行，请稍后再试");
  busy = true; statusListener?.();
  try {
    const path = `/repos/${encodeURIComponent(meta.owner)}/${encodeURIComponent(meta.repository)}/contents/${encodePath(FILE_PATH)}`;
    let sha = "";
    try {
      const current = await request<any>(token, `${path}?ref=${encodeURIComponent(meta.branch)}`);
      sha = current.value?.sha || "";
      if (!sha) throw new GitHubSyncError("无法获取远端加密数据文件信息");
    } catch (e: any) {
      if (e?.status !== 404) throw e;
    }
    if (sha) {
      try {
        await request<any>(token, path, {
          method: "DELETE",
          body: JSON.stringify({ message: "Delete encrypted application data", sha, branch: meta.branch }),
        });
      } catch (e: any) {
        if (e?.status !== 404) throw e;
      }
    }
    if (autoUploadTimer) {
      clearTimeout(autoUploadTimer);
      autoUploadTimer = null;
    }
    writeMeta({
      ...meta,
      fileSha: undefined,
      lastUploadAt: undefined,
      lastRemoteDeleteAt: Date.now(),
      lastLocalChangeAt: undefined,
      lastError: undefined,
    });
  } catch (e: any) {
    writeMeta({ ...meta, lastError: e.message || "删除 GitHub 数据失败" });
    throw e;
  } finally { busy = false; statusListener?.(); }
}

export function scheduleGitHubUpload(): void {
  const meta = readMeta();
  if (!getGitHubToken() || !meta) return;
  const next = { ...meta, lastLocalChangeAt: Date.now(), lastError: undefined };
  writeMeta(next);
  if (autoUploadTimer) clearTimeout(autoUploadTimer);
  autoUploadTimer = setTimeout(() => { uploadGitHubData().catch(() => {}); }, AUTO_UPLOAD_DELAY);
}

export function githubSyncFilePath(): string { return FILE_PATH; }
export function getGitHubSyncDebugInfo(): string {
  const status = getGitHubSyncStatus();
  const meta = status.meta;
  return [
    `Token: ${getGitHubToken() ? "present" : "missing"}`,
    `Connected: ${status.connected}`,
    `Busy: ${status.busy}`,
    `Owner: ${meta?.owner || "-"}`,
    `Repository: ${meta?.repository || "-"}`,
    `Branch: ${meta?.branch || "-"}`,
    `File: ${FILE_PATH}`,
    `Dirty since: ${meta?.lastLocalChangeAt ? new Date(meta.lastLocalChangeAt).toISOString() : "-"}`,
    `Last upload: ${meta?.lastUploadAt ? new Date(meta.lastUploadAt).toISOString() : "-"}`,
    `Last download: ${meta?.lastDownloadAt ? new Date(meta.lastDownloadAt).toISOString() : "-"}`,
    `Last remote delete: ${meta?.lastRemoteDeleteAt ? new Date(meta.lastRemoteDeleteAt).toISOString() : "-"}`,
    `Last error: ${meta?.lastError || "-"}`,
    `Encryption: ${getSyncPassphrase() ? "AES-256-GCM / portable passphrase (v2)" : "AES-256-GCM / local Keychain key (v1)"}`,
  ].join("\n");
}

