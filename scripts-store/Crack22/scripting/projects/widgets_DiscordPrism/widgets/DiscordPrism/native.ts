// Scripting adapter. Credentials and profile cache live only in this script's Keychain.
import { Script, Widget } from 'scripting'
import { Config, Connection, DiscordClient, IO, KEYS, Model, SafeError, Session, Snapshot, avatarURL, parse, parseSteamSince, validClientId } from './core'
let iconCache: Record<string, UIImage> | null = null
const ICON_TYPES = ['steam','github','spotify','xbox','playstation','twitch','youtube','x','reddit','epicgames','bluesky','tiktok','facebook','instagram','paypal','amazonmusic','bungie','crunchyroll','ebay','mastodon','roblox','skype']
export function loadIcons(): Record<string, UIImage> {
  if (iconCache) return iconCache
  const result: Record<string, UIImage> = {}
  for (const type of ICON_TYPES) {
    try {
      const image = UIImage.fromFile(`${Script.directory}/assets/icons/${type}.png`)
      if (image) result[type] = image
    } catch {}
  }
  iconCache = result
  return result
}
export function brandIcon(icons: Record<string, UIImage>, type: string): UIImage | null {
  return icons[type === 'twitter' ? 'x' : type] || null
}
const CONFIG_KEY = 'discord-prism.config.v1'
const AVATAR_KEY = 'discord-prism.avatar.v1'
const AVATAR_ID_KEY = 'discord-prism.avatar-id.v1'
const secureOptions = {synchronizable:false, accessibility:'first_unlock_this_device' as const}
export function config(): Config {
  const c = Storage.get<Config>(CONFIG_KEY)
  return {clientId:c?.clientId || '', showPrivate:c?.showPrivate === true, selected:Array.isArray(c?.selected) ? c.selected : null, lang:c?.lang || 'auto'}
}
export function saveConfig(c: Config): void { Storage.set(CONFIG_KEY, c) }
const io: IO = {
  get: key => Keychain.get(key),
  set: (key,value) => { if (!Keychain.set(key,value,secureOptions)) throw new SafeError('storage') },
  remove: key => { if (!Keychain.remove(key)) throw new SafeError('storage') },
  now: () => Date.now(),
  request: (url,options) => fetch(url,{...options, timeout:10, handleRedirect:async()=>null})
}
export function client(c = config()): DiscordClient { return new DiscordClient(io, c) }
export function callbackURL(): string { return Script.createOAuthCallbackURLScheme(Script.name) }
function base64url(s: string): string { return s.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'') }
export async function login(c: Config): Promise<Model> {
  if (!validClientId(c.clientId)) throw new SafeError('config')
  const verifier = base64url(Crypto.generateSymmetricKey(256).toBase64String())
  const state = base64url(Crypto.generateSymmetricKey(256).toBase64String())
  const challenge = base64url(Crypto.sha256(Data.fromString(verifier)).toBase64String())
  const oauth = new OAuth2({consumerKey:c.clientId, consumerSecret:'',
    authorizeUrl:'https://discord.com/oauth2/authorize',
    accessTokenUrl:'https://discord.com/api/oauth2/token', responseType:'code',
    contentType:'application/x-www-form-urlencoded'})
  oauth.allowMissingStateCheck = false
  oauth.accessTokenBasicAuthentification = false
  const credential = await oauth.authorize({callbackURL:callbackURL(), scope:'identify connections', state,
    codeVerifier:verifier, codeChallenge:challenge, codeChallengeMethod:'S256'})
  const session: Session = {clientId:c.clientId, accessToken:credential.oauthToken,
    refreshToken:credential.oauthRefreshToken, expiresAt:credential.oauthTokenExpiresAt || Date.now()+60*60*1000}
  const api = client(c)
  // A newly authorized account must not inherit the previous account's cached card or image.
  api.logout()
  clearAvatar()
  api.saveSession(session)
  saveConfig(c)
  const result = await api.load(true,true)
  await enrichConnectionAges(result.snapshot)
  await updateAvatar(result.snapshot)
  Widget.reloadAll()
  return result
}
export async function enrichConnectionAges(snapshot: Snapshot | null): Promise<void> {
  if (!snapshot || !snapshot.connections.length) return
  let changed = false
  await Promise.all(snapshot.connections.map(async connection => {
    if (connection.since || !['github','reddit','steam'].includes(connection.type)) return
    const since = await lookupSince(connection)
    if (since) { connection.since = since; changed = true }
  }))
  if (changed) { try { io.set(KEYS.cache, JSON.stringify(snapshot)) } catch {} }
}
async function lookupSince(connection: Connection): Promise<number | null> {
  const plausible = (t: number) => Number.isFinite(t) && t > Date.UTC(2003,0,1) && t < Date.now()
  try {
    if (connection.type === 'github') {
      const r = await fetch(`https://api.github.com/users/${encodeURIComponent(connection.name)}`, {timeout:6, headers:{Accept:'application/json','User-Agent':'DiscordPrism/0.2'}})
      if (!r.ok) return null
      const data = await r.json()
      const t = Date.parse(data.created_at)
      return plausible(t) ? t : null
    }
    if (connection.type === 'reddit') {
      const name = connection.name.replace(/^u\//,'')
      const r = await fetch(`https://www.reddit.com/user/${encodeURIComponent(name)}/about.json`, {timeout:6, headers:{Accept:'application/json','User-Agent':'DiscordPrism/0.2'}})
      if (!r.ok) return null
      const data = await r.json()
      const t = Number(data?.data?.created_utc) * 1000
      return plausible(t) ? t : null
    }
    if (connection.type === 'steam' && /^\d{17}$/.test(connection.id)) {
      const r = await fetch(`https://steamcommunity.com/profiles/${connection.id}?xml=1&l=english`, {timeout:6})
      if (!r.ok) return null
      const text = await r.text()
      return parseSteamSince(text)
    }
  } catch {}
  return null
}
export function clearAvatar(): void {
  if (!Keychain.remove(AVATAR_KEY) || !Keychain.remove(AVATAR_ID_KEY)) throw new SafeError('storage')
}
export async function logout(): Promise<void> {
  client().logout()
  clearAvatar()
  Widget.reloadAll()
  // The user can revoke remotely at Discord → User Settings → Authorized Apps.
}
export function cachedAvatar(snapshot: Snapshot | null): UIImage | null {
  if (!snapshot || Keychain.get(AVATAR_ID_KEY) !== snapshot.user.id+':'+snapshot.user.avatar) return null
  const data = Keychain.getData(AVATAR_KEY)
  return data ? UIImage.fromData(data) : null
}
export async function updateAvatar(snapshot: Snapshot | null): Promise<void> {
  if (!snapshot) return
  const url = avatarURL(snapshot.user)
  if (!url) { clearAvatar(); return }
  const id = snapshot.user.id+':'+snapshot.user.avatar
  if (Keychain.get(AVATAR_ID_KEY) === id && Keychain.contains(AVATAR_KEY)) return
  try {
    const response = await fetch(url,{timeout:6,handleRedirect:async()=>null})
    if (!response.ok) return
    const data = await response.data()
    if (data.toUint8Array().length > 2*1024*1024 || !UIImage.fromData(data)) return
    if (!Keychain.setData(AVATAR_KEY,data,secureOptions)) return
    if (!Keychain.set(AVATAR_ID_KEY,id,secureOptions)) Keychain.remove(AVATAR_KEY)
  } catch { /* A monogram is the safe fallback; never show a different user's image. */ }
}
export const DEMO: Snapshot = {
  user:{id:'80351110224678912',username:'prism.explorer',global_name:'Prism Explorer',avatar:null,mfa_enabled:true,
    primary_guild:{identity_enabled:true,tag:'NOVA'}},
  connections:[
    {id:'demo-steam',type:'steam',name:'NightRunner',verified:true,visibility:1,since:Date.UTC(2013,8,1)},
    {id:'demo-github',type:'github',name:'prism-labs',verified:true,visibility:1,since:Date.UTC(2016,2,1)},
    {id:'demo-spotify',type:'spotify',name:'Midnight Frequency',verified:true,visibility:1,since:Date.UTC(2018,5,1)},
    {id:'demo-xbox',type:'xbox',name:'Prism#2087',verified:true,visibility:1,since:Date.UTC(2015,10,1)},
    {id:'demo-twitch',type:'twitch',name:'prism.live',verified:false,visibility:1,since:Date.UTC(2019,3,1)},
    {id:'demo-reddit',type:'reddit',name:'u/prism_lab',verified:true,visibility:1,since:Date.UTC(2017,7,1)},
    {id:'demo-youtube',type:'youtube',name:'@prismnotes',verified:true,visibility:1,since:Date.UTC(2020,1,1)}
  ],updatedAt:Date.now(),nextFetchAt:Date.now()+1800000
}