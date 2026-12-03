// Discord Prism — framework-independent, read-only Discord client.
import { t, LangPref } from './i18n'
export const API = 'https://discord.com/api/v10'
export const TOKEN_URL = 'https://discord.com/api/oauth2/token'
export const SCOPES = 'identify connections'
export const INTERVAL = 30 * 60 * 1000
export interface Config { clientId: string; showPrivate: boolean; selected?: string[] | null; lang?: LangPref }
export interface Session {
  accessToken: string; refreshToken: string; expiresAt: number; clientId: string
}
export interface Profile {
  id: string; username: string; global_name?: string | null;
  discriminator?: string; avatar?: string | null; banner?: string | null;
  accent_color?: number | null; public_flags?: number; mfa_enabled?: boolean;
  primary_guild?: { identity_enabled?: boolean; tag?: string | null }
}
export interface Connection {
  id: string; name: string; type: string; verified: boolean;
  visibility: number; revoked?: boolean; since?: number
}
export interface Snapshot {
  user: Profile; connections: Connection[]; updatedAt: number; nextFetchAt: number
}
export interface Model { snapshot: Snapshot | null; notice: string; signedIn: boolean }
export interface ResponseLike {
  ok: boolean; status: number; headers: { get(name: string): string | null };
  json(): Promise<any>
}
export interface IO {
  get(key: string): string | null; set(key: string, value: string): void;
  remove(key: string): void; now(): number;
  request(url: string, options: {method?: string; headers?: Record<string,string>; body?: string}): Promise<ResponseLike>
}
export class SafeError extends Error {
  constructor(public kind: string, public retryMs = 0) { super(kind) }
}
export const KEYS = {session: 'discord-prism.session.v1', cache: 'discord-prism.cache.v1'}
export function form(data: Record<string, string>): string {
  return Object.entries(data).map(([k,v]) => encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&')
}
export function validClientId(id: string): boolean { return /^\d{16,22}$/.test(id) }
export function parse<T>(text: string | null): T | null {
  try { return text ? JSON.parse(text) : null } catch { return null }
}
export function avatarURL(user: Profile): string | null {
  return user.avatar && /^[a-zA-Z0-9_]+$/.test(user.avatar)
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256` : null
}
export function registeredAt(userId: string): Date | null {
  try {
    const d = new Date(Number(BigInt(userId) >> 22n) + 1420070400000)
    return Number.isFinite(d.getTime()) ? d : null
  } catch { return null }
}
export function clock(timestamp: number): string {
  const d = new Date(timestamp)
  if (!Number.isFinite(d.getTime())) return '—'
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}
export function joined(userId: string): string {
  const d = registeredAt(userId)
  return d ? `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}` : '—'
}
// Whole calendar months, independent of timezone. Avoids implying an exact signup date.
export function ageFrom(timestamp: number, now = Date.now()): string {
  const start = new Date(timestamp), end = new Date(now)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start.getTime() > end.getTime()) return '—'
  let months = (end.getFullYear()-start.getFullYear())*12 + (end.getMonth()-start.getMonth())
  if (end.getDate() < start.getDate()) months--
  if (months <= 0) return t('ageLessMonth')
  const years = Math.floor(months/12), rest = months%12
  if (years === 0) return t('ageMonths', {n:rest})
  return rest ? t('ageYearsMonths', {y:years, m:rest}) : t('ageYears', {n:years})
}
export function accountAge(userId: string, now = Date.now()): string {
  const start = registeredAt(userId)
  return start ? ageFrom(start.getTime(), now) : '—'
}
// Only values the platform itself exposes are returned. An empty string means "not public".
export function connectionAge(connection: Connection, now = Date.now()): string {
  if (connection.since && Number.isFinite(connection.since)) return ageFrom(connection.since, now)
  if (connection.type === 'twitter' && /^\d{10,25}$/.test(connection.id)) {
    try {
      const created = Number(BigInt(connection.id) >> 22n) + 1288834974657
      if (created > Date.UTC(2006,0,1) && created < now) return ageFrom(created, now)
    } catch {}
  }
  return ''
}
export function connectionKey(connection: Connection): string { return `${connection.type}:${connection.id}` }
export function chooseConnections(items: Connection[], selected?: string[] | null): Connection[] {
  if (selected == null) return items
  const byKey = new Map(items.map(c => [connectionKey(c), c]))
  return selected.map(k => byKey.get(k)).filter((c): c is Connection => !!c)
}
// Steam's public XML exposes memberSince as an English date ("July 17, 2008"),
// not a Unix timestamp. Some mirrors still use seconds, so accept both.
export function parseSteamSince(xml: string, now = Date.now()): number | null {
  const match = xml.match(/<memberSince>\s*([^<]+?)\s*<\/memberSince>/)
  if (!match) return null
  const raw = match[1].trim()
  let timestamp = NaN
  if (/^\d{9,11}$/.test(raw)) timestamp = Number(raw) * 1000
  else {
    const months: Record<string, number> = {January:0,February:1,March:2,April:3,May:4,June:5,
      July:6,August:7,September:8,October:9,November:10,December:11}
    const parts = raw.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/)
    if (parts && months[parts[1]] !== undefined) timestamp = Date.UTC(Number(parts[3]), months[parts[1]], Number(parts[2]))
    else {
      const parsed = Date.parse(raw)
      if (Number.isFinite(parsed)) timestamp = parsed
    }
  }
  return Number.isFinite(timestamp) && timestamp > Date.UTC(2003,0,1) && timestamp < now ? timestamp : null
}
export function displayName(u: Profile): string { return u.global_name || u.username }
export function handle(u: Profile): string {
  return u.discriminator && u.discriminator !== '0' ? `${u.username}#${u.discriminator}` : `@${u.username}`
}
export function visibleConnections(items: Connection[], showPrivate: boolean): Connection[] {
  return items.filter(c => !c.revoked && (showPrivate || c.visibility === 1))
    .sort((a,b) => Number(b.verified)-Number(a.verified) || a.type.localeCompare(b.type))
}
export const SERVICES: Record<string, [string,string,string]> = {
  steam:['Steam','gamecontroller.fill','#67D8FF'], github:['GitHub','chevron.left.forwardslash.chevron.right','#D1C9FF'],
  spotify:['Spotify','music.note','#50E3A4'], xbox:['Xbox','x.circle.fill','#80E275'],
  playstation:['PlayStation','gamecontroller.fill','#79ACFF'], twitch:['Twitch','play.rectangle.fill','#B591FF'],
  youtube:['YouTube','play.rectangle.fill','#FF7A93'], twitter:['X','at','#DBE6FF'],
  reddit:['Reddit','bubble.left.and.bubble.right.fill','#FFAE7B'], epicgames:['Epic Games','gamecontroller.fill','#D6DBF7'],
  bluesky:['Bluesky','cloud.fill','#6AC9FF'], domain:['Domain','globe','#7DE6DD'],
  tiktok:['TikTok','music.note','#91EAF0'], facebook:['Facebook','person.crop.square','#89BCFF'],
  instagram:['Instagram','camera.fill','#FF9FD5'], paypal:['PayPal','creditcard.fill','#90C7FF']
}
export function service(type: string): [string,string,string] {
  return SERVICES[type] || [type,'link','#B6C5ED']
}
export function safeMessage(error: unknown): string {
  if (error instanceof SafeError) {
    const messages: Record<string,string> = {
      auth:t('errorAuth'), expired:t('errorExpired'),
      rate:t('errorRate'), denied:t('errorDenied'),
      storage:t('errorStorage'), config:t('errorConfig'),
      response:t('errorResponse'), network:t('errorNetwork')
    }
    return messages[error.kind] || messages.network
  }
  return t('errorGeneric')
}
export class DiscordClient {
  private inFlight: Promise<Model> | null = null
  constructor(private io: IO, public config: Config) {}
  session(): Session | null { return parse<Session>(this.io.get(KEYS.session)) }
  cache(): Snapshot | null {
    const c = parse<Snapshot>(this.io.get(KEYS.cache))
    if (!c?.user?.id || !Array.isArray(c.connections)) return null
    c.connections = visibleConnections(c.connections, this.config.showPrivate)
    return c
  }
  saveSession(session: Session): void {
    if (!session.accessToken || !session.refreshToken || !Number.isFinite(session.expiresAt)) throw new SafeError('auth')
    this.io.set(KEYS.session, JSON.stringify(session))
  }
  // Remove session first: a partial clear must never display the old account as signed in.
  logout(): void { this.io.remove(KEYS.session); this.io.remove(KEYS.cache) }
  trimPrivate(): void {
    const c = this.cache()
    if (c) this.io.set(KEYS.cache, JSON.stringify(c))
  }
  load(foreground = false, force = false): Promise<Model> {
    if (this.inFlight) return this.inFlight
    this.inFlight = this.loadOnce(foreground, force).finally(() => { this.inFlight = null })
    return this.inFlight
  }
  private async refresh(session: Session): Promise<Session> {
    const response = await this.io.request(TOKEN_URL, {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:form({client_id:session.clientId, grant_type:'refresh_token', refresh_token:session.refreshToken})
    })
    if (!response.ok) throw await this.httpError(response, true)
    const data = await response.json()
    if (typeof data.access_token !== 'string' || !(data.expires_in > 0) || String(data.token_type).toLowerCase() !== 'bearer') throw new SafeError('response')
    if (typeof data.scope === 'string' && !SCOPES.split(' ').every(s=>data.scope.split(' ').includes(s))) throw new SafeError('denied')
    const updated: Session = {...session, accessToken:data.access_token,
      refreshToken:data.refresh_token || session.refreshToken,
      expiresAt:this.io.now()+Number(data.expires_in)*1000}
    this.saveSession(updated)
    return updated
  }
  private async httpError(response: ResponseLike, token = false): Promise<SafeError> {
    if (response.status === 429) {
      let retry = Number(response.headers.get('Retry-After')) * 1000
      try { const data = await response.json(); if (data.retry_after > 0) retry = Number(data.retry_after)*1000 } catch {}
      return new SafeError('rate', Math.min(24*60*60*1000, Math.max(60000, retry || 60000)))
    }
    if (response.status === 401 || (token && response.status === 400)) return new SafeError('auth')
    if (response.status === 403) return new SafeError('denied')
    return new SafeError('network')
  }
  private async get(path: string, token: string): Promise<any> {
    const r = await this.io.request(API+path, {headers:{Authorization:`Bearer ${token}`}})
    if (!r.ok) throw await this.httpError(r)
    return r.json()
  }
  private async loadOnce(foreground: boolean, force: boolean): Promise<Model> {
    let session = this.session()
    if (!session || session.clientId !== this.config.clientId) return {snapshot:null, notice:t('widgetLoginNotice'), signedIn:false}
    let snapshot = this.cache()
    const now = this.io.now()
    try {
      if (session.expiresAt <= now+120000) {
        // Widget extensions never rotate refresh tokens. Open the script to renew.
        if (!foreground) return {snapshot, notice:t('expiredNotice'), signedIn:true}
        session = await this.refresh(session)
      }
      if (!force && snapshot && snapshot.nextFetchAt > now) return {snapshot, notice:'', signedIn:true}
      const user = await this.get('/users/@me', session.accessToken)
      if (!user || typeof user.id !== 'string' || !/^\d+$/.test(user.id) || typeof user.username !== 'string') throw new SafeError('response')
      const connections = await this.get('/users/@me/connections', session.accessToken)
      if (!Array.isArray(connections)) throw new SafeError('response')
      const clean = connections.filter(c => c && typeof c.id === 'string' && typeof c.name === 'string' && typeof c.type === 'string')
      const knownSince = new Map((snapshot?.connections || []).filter(c => c.since).map(c => [`${c.type}:${c.id}`, c.since]))
      // Store only fields the UI uses. Never persist email, integrations, or unrelated API fields.
      const profile: Profile = {id:user.id, username:user.username, global_name:user.global_name,
        discriminator:user.discriminator, avatar:user.avatar, banner:user.banner,
        accent_color:user.accent_color, public_flags:user.public_flags, mfa_enabled:user.mfa_enabled,
        primary_guild:user.primary_guild ? {identity_enabled:user.primary_guild.identity_enabled, tag:user.primary_guild.tag} : undefined}
      snapshot = {user:profile, connections:visibleConnections(clean.map(c => {
        const since = knownSince.get(`${c.type}:${c.id}`)
        return {id:c.id,name:c.name,type:c.type,verified:c.verified === true,visibility:c.visibility,
          revoked:c.revoked === true, ...(since ? {since} : {})}
      }), this.config.showPrivate),
        updatedAt:this.io.now(), nextFetchAt:this.io.now()+INTERVAL}
      this.io.set(KEYS.cache, JSON.stringify(snapshot))
      return {snapshot, notice:'', signedIn:true}
    } catch (error) {
      if (error instanceof SafeError && error.kind === 'auth') {
        // Preserve the refresh token so a foreground renewal can recover. Don't retry a known-invalid access token.
        this.saveSession({...session, expiresAt:0})
      }
      if (snapshot && error instanceof SafeError && error.kind === 'rate') {
        snapshot.nextFetchAt = this.io.now() + error.retryMs
        this.io.set(KEYS.cache, JSON.stringify(snapshot))
      }
      return {snapshot, notice:safeMessage(error), signedIn:true}
    }
  }
}
