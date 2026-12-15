// Steam Pulse 主脚本：设置 + 仪表盘 + 同步。
import {
  Button, HStack, Image, List, Navigation, NavigationStack, Notification, Script, SecureField,
  Section, Spacer, Text, TextField, Toggle, VStack, Widget, useEffect, useRef, useState,
} from "scripting"
import { CC_OPTIONS, hours, sortDeals, statusColor, steamUrl } from "./lib/model"
import type { Deal, Prefs, Snapshot } from "./lib/model"
import { SteamError, syncSnapshot } from "./lib/api"
import { languageChoice, languageOptions, setLanguage, storeLang, t } from "./lib/i18n"
import type { Key } from "./lib/i18n"
import {
  clearAll, clearKey, loadCache, loadCheck, loadKey, loadPrefs, loadSnapshot,
  saveCache, saveCheck, saveKey, savePrefs, saveSnapshot,
} from "./lib/store"

// Dialog / Safari 是 Scripting 的全局对象，不要从 "scripting" import。
declare const Dialog: any
declare const Safari: any
declare const Pasteboard: any

const FAIL_KEY: Record<string, Key> = {
  auth: "errAuth",
  notfound: "errNotFound",
  private: "errPrivate",
  network: "errNetwork",
  ratelimit: "errRateLimit",
  http: "errHttp",
  nodata: "errNoData",
}

const CHECK_COUNTS = [12, 24, 40, 60]

function failText(e: unknown): string {
  const code = e instanceof SteamError ? e.code : "http"
  return t(FAIL_KEY[code] || "errHttp")
}

function stamp(ts: number): string {
  if (!ts) return t("never")
  const diff = Date.now() - ts
  if (diff < 60000) return t("justNow")
  if (diff < 3600000) return t("agoMin", Math.floor(diff / 60000))
  if (diff < 86400000) return t("agoHour", Math.floor(diff / 3600000))
  return t("agoDay", Math.floor(diff / 86400000))
}

function clock(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return ""
  const d = new Date(ts)
  const p = (n: number) => `${n}`.padStart(2, "0")
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 一律先在应用内浏览器打开，避免被 Universal Link 直接踢到别的 App */
async function openUrl(url: string): Promise<void> {
  try {
    if (typeof Safari !== "undefined" && Safari && typeof Safari.present === "function") {
      await Safari.present(url, false)
      return
    }
  } catch {}
  try {
    if (typeof Safari !== "undefined" && Safari && typeof Safari.openURL === "function") {
      await Safari.openURL(url)
      return
    }
  } catch {}
  try {
    await Dialog.alert({ title: t("appName"), message: url })
  } catch {}
}


const MY_URL = "https://steamcommunity.com/my/"
const FINDER_URL = "https://steamid.io/"

/** 从剪贴板文本里抠出可用输入：链接 / SteamID64 / 自定义 ID */
export function cleanPasted(text: string): string {
  const s = (text || "").trim().replace(/\s+/g, " ")
  if (!s) return ""
  const url = s.match(/https?:\/\/[^\s"']+/i)
  if (url) return url[0].replace(/[.,;)]+$/, "")
  const id = s.match(/\b7656119\d{10}\b/)
  if (id) return id[0]
  const vanity = s.match(/steamcommunity\.com\/id\/([A-Za-z0-9_.-]+)/i)
  if (vanity) return vanity[1]
  if (/^[A-Za-z0-9_.-]{2,64}$/.test(s)) return s
  return ""
}

/** 「/my/」是登录后的快捷入口，本身不是账号 */
export function isMyUrl(input: string): boolean {
  return /steamcommunity\.com\/my\/?(\?|$)/i.test((input || "").trim())
}

function LinkRow({ icon, title, onTap, last }: { icon: string; title: string; onTap: () => void; last?: boolean }) {
  return (
    <VStack spacing={0} alignment="leading" frame={{ maxWidth: "infinity" }}>
      <Button buttonStyle="plain" action={onTap}>
        <HStack spacing={11} padding={{ vertical: 12, horizontal: 14 }} frame={{ maxWidth: "infinity" }}>
          <Image systemName={icon} resizable scaleToFit frame={{ width: 17, height: 17 }} foregroundStyle="#0A84FF" />
          <Text font={15} foregroundStyle="primary" lineLimit={1} minScaleFactor={0.8}>{title}</Text>
          <Spacer minLength={2} />
          <Image systemName="chevron.right" resizable scaleToFit frame={{ width: 11, height: 11 }} foregroundStyle="tertiary" />
        </HStack>
      </Button>
      {last ? null : <VStack frame={{ maxWidth: "infinity", height: 0.5 }} background="rgba(120,120,128,0.28)" padding={{ leading: 40 }} />}
    </VStack>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <VStack spacing={1} alignment="leading" frame={{ maxWidth: "infinity" }}>
      <Text font={11} foregroundStyle="secondary" lineLimit={1} minScaleFactor={0.7}>{label}</Text>
      <Text font={19} fontWeight="bold" fontDesign="rounded" foregroundStyle={tone || "primary"} lineLimit={1} minScaleFactor={0.6}>{value}</Text>
    </VStack>
  )
}

function ProfileCard({ snap }: { snap: Snapshot }) {
  const p = snap.profile
  const label = p.status === "ingame" ? `${t("ingame")} · ${p.game}` : p.status === "online" ? t("online") : p.status === "offline" ? t("offline") : t("privateProfile")
  return (
    <VStack spacing={12} alignment="leading" padding={{ vertical: 4 }}>
      <HStack spacing={11} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Image
          imageUrl={p.avatar}
          resizable
          scaleToFill
          frame={{ width: 46, height: 46 }}
          clipShape="circle"
          placeholder={<VStack frame={{ width: 46, height: 46 }} background="rgba(102,192,244,0.14)" clipShape="circle" />}
        />
        <VStack spacing={3} alignment="leading">
          <Text font={17} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7}>{p.name}</Text>
          <HStack spacing={5} alignment="center">
            <VStack frame={{ width: 6, height: 6 }} background={statusColor(p.status)} clipShape="circle" />
            <Text font={12} foregroundStyle="secondary" lineLimit={1} minScaleFactor={0.7}>{label}</Text>
          </HStack>
        </VStack>
        <Spacer minLength={2} />
      </HStack>
      <HStack spacing={10} alignment="top" frame={{ maxWidth: "infinity" }}>
        <Stat label={t("lastTwoWeeks")} value={`${hours(snap.weekMinutes)}h`} tone="#3E9BD6" />
        <Stat label={t("wishTotal")} value={`${snap.wishTotal}`} />
        <Stat label={t("wishlistDeals")} value={`${snap.deals.length}`} tone={snap.deals.length ? "#679B00" : undefined} />
      </HStack>
    </VStack>
  )
}

function GameList({ snap }: { snap: Snapshot }) {
  const games = (snap.hasKey && snap.recent.length ? snap.recent : snap.mostPlayed).slice(0, 5)
  if (!games.length) return null
  return (
    <Section header={<Text fontWeight="semibold">{snap.hasKey && snap.recent.length ? t("recentPlay") : t("mostPlayed")}</Text>}>
      {games.map(g => (
        <Button key={g.appid} action={() => openUrl(steamUrl(g.appid))}>
          <HStack spacing={10} padding={{ vertical: 2 }} frame={{ maxWidth: "infinity" }}>
            <Image
              imageUrl={g.icon}
              resizable
              scaleToFill
              frame={{ width: 30, height: 30 }}
              cornerRadius={5}
              placeholder={<VStack frame={{ width: 30, height: 30 }} background="rgba(102,192,244,0.14)" cornerRadius={5} />}
            />
            <VStack spacing={2} alignment="leading">
              <Text lineLimit={1} minScaleFactor={0.75}>{g.name}</Text>
              <Text font={11} foregroundStyle="secondary" lineLimit={1}>
                {`${t("lastTwoWeeks")} ${hours(g.recent)}h · ${hours(g.total)}h`}
              </Text>
            </VStack>
            <Spacer minLength={2} />
            <Image systemName="chevron.right" foregroundStyle="tertiary" />
          </HStack>
        </Button>
      ))}
    </Section>
  )
}

function DealList({ snap }: { snap: Snapshot }) {
  const deals = sortDeals(snap.deals).slice(0, 8)
  return (
    <Section header={<Text fontWeight="semibold">{t("wishlistDeals")}</Text>}
      footer={<Text font={11} foregroundStyle="secondary">{`${t("checked", snap.checked)} / ${snap.wishTotal} · ${snap.cc}`}</Text>}>
      {deals.length ? deals.map(d => (
        <Button key={d.appid} action={() => openUrl(steamUrl(d.appid))}>
          <HStack spacing={9} padding={{ vertical: 2 }} frame={{ maxWidth: "infinity" }}>
            <Text
              font={12}
              fontWeight="bold"
              foregroundStyle="#4F7A00"
              lineLimit={1}
              padding={{ horizontal: 5, vertical: 2 }}
              background="rgba(103,155,0,0.14)"
              cornerRadius={5}
            >{`-${d.cut}%`}</Text>
            <Text lineLimit={1} minScaleFactor={0.7}>{d.name}</Text>
            <Spacer minLength={2} />
            <VStack spacing={1} alignment="trailing">
              <Text font={13} fontWeight="semibold" foregroundStyle="#4F7A00" lineLimit={1}>{d.final}</Text>
              {d.initial ? <Text font={10} foregroundStyle="secondary" lineLimit={1}>{d.initial}</Text> : null}
            </VStack>
          </HStack>
        </Button>
      )) : <Text font={13} foregroundStyle="secondary">{t("noDeals")}</Text>}
    </Section>
  )
}

function SteamPulse() {
  const initialPrefs = loadPrefs()
  const initialSnap = loadSnapshot()
  const [prefs, setPrefs] = useState<Prefs>(initialPrefs)
  const [snap, setSnap] = useState<Snapshot | null>(initialSnap)
  const [idDraft, setIdDraft] = useState(initialPrefs.steamId || initialSnap?.profile.id || "")
  const [keyDraft, setKeyDraft] = useState("")
  const [key, setKey] = useState(loadKey())
  const [editingKey, setEditingKey] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")
  const [check, setCheck] = useState(loadCheck())
  const [lang, setLang] = useState(languageChoice())
  const boot = useRef(false)

  function persist(next: Prefs) {
    setPrefs(next)
    savePrefs(next)
  }

  async function notifyDeals(fresh: Deal[]) {
    try {
      const top = sortDeals(fresh).slice(0, 3)
      const body = top.map(d => `${d.name} -${d.cut}% ${d.final}`).join("\n")
      await Notification.schedule({
        title: `${t("wishlistDeals")} · ${fresh.length}`,
        body: body || top[0].name,
        threadIdentifier: "steam-pulse-deals",
        tapAction: { type: "openURL", url: steamUrl(top[0].appid) },
      })
    } catch {}
  }

  async function runSync(target?: string, silent = false) {
    const input = (target ?? prefs.steamId ?? "").trim()
    if (isMyUrl(input)) {
      setNote(t("myUrlHint"))
      await openUrl(MY_URL)
      return
    }
    if (!input) {
      if (!silent) await Dialog.alert({ title: t("emptyTitle"), message: t("emptyBody") })
      return
    }
    setBusy(true)
    setNote("")
    try {
      const prev = loadSnapshot()
      const activeKey = loadKey()
      const res = await syncSnapshot({
        steamId: input,
        key: activeKey,
        cc: prefs.cc,
        lang: storeLang(),
        checkCount: prefs.checkCount,
        previous: prev,
        cache: loadCache(),
      })
      saveSnapshot(res.snap)
      saveCache(res.cache)
      setSnap(res.snap)
      const next = { ...prefs, steamId: input }
      persist(next)
      setIdDraft(input)
      const done = { at: Date.now(), ok: true, partial: res.notes.length > 0 }
      saveCheck(done)
      setCheck(done)
      if (res.notes.includes("key-rejected")) setNote(t("keyBad"))
      if (prefs.notifyDeals && res.fresh.length) await notifyDeals(res.fresh)
      Widget.reloadAll()
    } catch (e) {
      const failed = { at: Date.now(), ok: false, code: e instanceof SteamError ? e.code : "http" }
      saveCheck(failed)
      setCheck(failed)
      if (silent) setNote(failText(e))
      else await Dialog.alert({ title: t("failed"), message: failText(e) })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (boot.current) return
    boot.current = true
    const current = loadSnapshot()
    const age = current ? Date.now() - current.fetchedAt : Infinity
    if (prefs.steamId && prefs.autoRefresh !== false && age > 20 * 60 * 1000) runSync(prefs.steamId, true)
  }, [])

  async function pasteAndSync() {
    let text = ""
    try {
      text = (await Pasteboard.getString()) || ""
    } catch {
      text = ""
    }
    const cleaned = cleanPasted(text)
    if (!cleaned) {
      await Dialog.alert({ title: t("pasteClipboard"), message: t("pasteEmpty") })
      return
    }
    setIdDraft(cleaned)
    await runSync(cleaned)
  }

  async function acceptKey() {
    const value = keyDraft.trim()
    if (!value) return
    saveKey(value)
    setKey(value)
    setKeyDraft("")
    setEditingKey(false)
    await Dialog.alert({ title: t("keySaved"), message: t("keyHelp") })
    if (prefs.steamId) await runSync(prefs.steamId, true)
  }

  async function dropKey() {
    clearKey()
    setKey("")
    await Dialog.alert({ title: t("keyCleared"), message: t("keyHelp") })
    Widget.reloadAll()
  }

  async function pickRegion() {
    const actions = CC_OPTIONS.map(o => ({ label: o.label }))
    const i = await Dialog.actionSheet({ title: t("region"), actions })
    if (typeof i !== "number" || i < 0 || i >= CC_OPTIONS.length) return
    const next = { ...prefs, cc: CC_OPTIONS[i].code }
    persist(next)
    if (prefs.steamId) await runSync(prefs.steamId, true)
  }

  async function pickCount() {
    const actions = CHECK_COUNTS.map(n => ({ label: `${n}` }))
    const i = await Dialog.actionSheet({ title: t("checkCount"), actions })
    if (typeof i !== "number" || i < 0 || i >= CHECK_COUNTS.length) return
    persist({ ...prefs, checkCount: CHECK_COUNTS[i] })
  }

  async function pickLanguage() {
    const i = await Dialog.actionSheet({ title: t("language"), actions: languageOptions().map(label => ({ label })) })
    if (typeof i !== "number" || i < 0) return
    setLanguage(i)
    setLang(i)
    Widget.reloadAll()
  }

  async function pickTheme() {
    const labels = [t("themeAuto"), t("themeLight"), t("themeDark")]
    const i = await Dialog.actionSheet({ title: t("theme"), actions: labels.map(label => ({ label })) })
    if (typeof i !== "number" || i < 0 || i >= labels.length) return
    persist({ ...prefs, theme: i })
    Widget.reloadAll()
  }

  async function preview(family: "systemSmall" | "systemMedium" | "systemLarge") {
    try {
      await Widget.preview({ family })
    } catch (e) {
      await Dialog.alert({ title: t("failed"), message: e instanceof Error ? e.message : String(e) })
    }
  }

  async function testNotification() {
    try {
      await Notification.schedule({
        title: t("wishlistDeals"),
        body: snap && snap.deals.length
          ? `${snap.deals[0].name} -${snap.deals[0].cut}% ${snap.deals[0].final}`
          : t("noDeals"),
        threadIdentifier: "steam-pulse-deals",
      })
      await Dialog.alert({ title: t("notifyOk"), message: snap ? `${t("wishTotal")} ${snap.wishTotal}` : t("emptyBody") })
    } catch (e) {
      await Dialog.alert({ title: t("failed"), message: t("notifyFail") })
    }
  }

  async function doClear() {
    clearAll()
    setSnap(null)
    setKey("")
    setCheck(null)
    setIdDraft("")
    const next = { ...prefs, steamId: "" }
    persist(next)
    Widget.reloadAll()
    await Dialog.alert({ title: t("cleared"), message: t("clearInfo") })
  }

  const regionLabel = (CC_OPTIONS.find(o => o.code === prefs.cc) || CC_OPTIONS[0]).label

  const configured = !!snap || !!prefs.steamId

  if (!configured) {
    const hair = <VStack frame={{ maxWidth: "infinity", height: 0.5 }} background="rgba(120,120,128,0.26)" />
    return (
      <NavigationStack>
        <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          padding={{ horizontal: 18 }} navigationTitle="Steam Pulse" navigationBarTitleDisplayMode="inline">
          <Spacer />

          <VStack spacing={0} alignment="leading" frame={{ maxWidth: "infinity" }} background="rgba(120,120,128,0.10)" cornerRadius={20}>
            <VStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }} padding={{ horizontal: 18, top: 22, bottom: 18 }}>
              <VStack frame={{ width: 56, height: 56 }} background="rgba(102,192,244,0.18)" clipShape="circle">
                <Image systemName="gamecontroller.fill" resizable scaleToFit frame={{ width: 27, height: 27 }} foregroundStyle="#66C0F4" />
              </VStack>
              <Text font={20} fontWeight="bold" lineLimit={1}>{t("connectTitle")}</Text>
              <Text font={12.5} foregroundStyle="secondary" multilineTextAlignment="center" lineLimit={2}>{t("connectBody")}</Text>
            </VStack>

            {hair}

            <VStack spacing={4} alignment="leading" frame={{ maxWidth: "infinity" }} padding={{ horizontal: 16, vertical: 13 }}>
              <Text font={10.5} foregroundStyle="secondary" lineLimit={1}>{t("idLabel")}</Text>
              <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
                <TextField title="" value={idDraft} onChanged={setIdDraft} prompt={t("idPlaceholder")} />
                <Button buttonStyle="plain" action={pasteAndSync}>
                  <Image systemName="doc.on.clipboard" resizable scaleToFit frame={{ width: 16, height: 16 }} foregroundStyle="#0A84FF" />
                </Button>
              </HStack>
            </VStack>

            {hair}

            {editingKey ? (
              <VStack spacing={8} alignment="leading" frame={{ maxWidth: "infinity" }} padding={{ horizontal: 16, vertical: 13 }}>
                <Text font={10.5} foregroundStyle="secondary" lineLimit={1}>{t("keyLabel")}</Text>
                <SecureField title="" value={keyDraft} onChanged={setKeyDraft} prompt={t("keyPlaceholder")} />
                <Button buttonStyle="plain" action={() => openUrl("https://steamcommunity.com/dev/apikey")}>
                  <HStack spacing={6} alignment="center" padding={{ vertical: 2 }}>
                    <Image systemName="safari" resizable scaleToFit frame={{ width: 13, height: 13 }} foregroundStyle="#0A84FF" />
                    <Text font={12.5} foregroundStyle="#0A84FF">{t("getApiKey")}</Text>
                  </HStack>
                </Button>
                <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
                  <Spacer minLength={2} />
                  <Button buttonStyle="bordered" action={() => { setEditingKey(false); setKeyDraft("") }} title={t("cancel")} />
                  <Button buttonStyle="borderedProminent" disabled={!keyDraft.trim()} action={acceptKey} title={t("save")} />
                </HStack>
              </VStack>
            ) : (
              <Button buttonStyle="plain" action={() => setEditingKey(true)}>
                <HStack spacing={9} alignment="center" frame={{ maxWidth: "infinity" }} padding={{ horizontal: 16, vertical: 12 }}>
                  <Image systemName="key" resizable scaleToFit frame={{ width: 13, height: 13 }} foregroundStyle="secondary" />
                  <Text font={12.5} foregroundStyle="secondary" lineLimit={1} minScaleFactor={0.8}>{t("addKeyOptional")}</Text>
                  <Spacer minLength={2} />
                  <Image systemName="chevron.right" resizable scaleToFit frame={{ width: 10, height: 10 }} foregroundStyle="tertiary" />
                </HStack>
              </Button>
            )}

            <VStack spacing={6} alignment="leading" frame={{ maxWidth: "infinity" }} padding={{ horizontal: 16, bottom: 16 }}>
              <Button buttonStyle="borderedProminent" disabled={busy} action={() => runSync(idDraft)}>
                <HStack spacing={7} frame={{ maxWidth: "infinity" }}>
                  <Image systemName="arrow.triangle.2.circlepath" resizable scaleToFit frame={{ width: 15, height: 15 }} />
                  <Text font={16} fontWeight="semibold">{busy ? t("syncing") : t("syncNow")}</Text>
                </HStack>
              </Button>
              {note ? <Text font={12} foregroundStyle="#C96442" lineLimit={3}>{note}</Text> : null}
            </VStack>

            {hair}

            <LinkRow icon="person.crop.circle" title={t("openMyProfile")} onTap={() => openUrl(MY_URL)} />
            <LinkRow icon="doc.on.clipboard" title={t("pasteClipboard")} onTap={pasteAndSync} />
            <LinkRow icon="magnifyingglass" title={t("findSteamId")} onTap={() => openUrl(FINDER_URL)} last />
          </VStack>

          <Text font={11} foregroundStyle="tertiary" multilineTextAlignment="center" lineLimit={3}
            frame={{ maxWidth: "infinity" }} padding={{ horizontal: 10, top: 12 }}>{t("openMyProfileDetail")}</Text>

          <Spacer />
        </VStack>
      </NavigationStack>
    )
  }

  return (
    <NavigationStack>
      <List navigationTitle="Steam Pulse" navigationBarTitleDisplayMode="inline">
        <Section>
          {snap ? <ProfileCard snap={snap} /> : (
            <VStack spacing={8} alignment="center" padding={{ vertical: 10 }}>
              <Image systemName="gamecontroller.fill" resizable scaleToFit frame={{ width: 26, height: 26 }} foregroundStyle="#3E9BD6" />
              <Text font={15} fontWeight="semibold" multilineTextAlignment="center">{t("emptyTitle")}</Text>
              <Text font={12} foregroundStyle="secondary" multilineTextAlignment="center">{t("emptyBody")}</Text>
            </VStack>
          )}
        </Section>

        <Section header={<Text fontWeight="semibold">{t("sync")}</Text>}>
          <HStack spacing={8} padding={{ vertical: 2 }}>
            <Image
              systemName={busy ? "arrow.triangle.2.circlepath" : !check ? "circle.dashed" : check.ok ? "checkmark.circle.fill" : "exclamationmark.triangle.fill"}
              foregroundStyle={busy || !check ? "secondary" : check.ok ? "#3E9BD6" : "#C96442"}
            />
            <Text font={13} fontWeight="semibold" foregroundStyle={busy || !check ? "secondary" : check.ok ? "primary" : "#C96442"}>
              {busy ? t("syncing") : !check ? t("never") : check.ok ? t("synced") : t("failed")}
            </Text>
            <Spacer minLength={2} />
            <Text font={11} foregroundStyle="secondary" lineLimit={1}>{`${t("lastSync")} · ${snap ? stamp(snap.fetchedAt) : t("never")}`}</Text>
          </HStack>
          <Button buttonStyle="borderedProminent" disabled={busy} action={() => runSync(prefs.steamId || idDraft)}>
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image systemName="arrow.triangle.2.circlepath" resizable scaleToFit frame={{ width: 16, height: 16 }} />
              <Text fontWeight="semibold">{busy ? t("syncing") : t("syncNow")}</Text>
            </HStack>
          </Button>
          {snap ? (
            <Text font={11} foregroundStyle="secondary" lineLimit={2}>
              {`${snap.hasKey ? "Web API" : t("noKeyHint")} · ${snap.cc} · ${t("wishTotal")} ${snap.wishTotal} · ${clock(snap.fetchedAt)}`}
            </Text>
          ) : null}
          {note ? <Text font={12} foregroundStyle="#B4831F">{note}</Text> : null}
        </Section>

        {snap ? <GameList snap={snap} /> : null}
        {snap ? <DealList snap={snap} /> : null}

        <Section header={<Text fontWeight="semibold">{t("account")}</Text>}>
          <TextField title={t("idLabel")} value={idDraft} onChanged={setIdDraft} prompt={t("idPlaceholder")} />
          <Button disabled={busy} action={() => runSync(idDraft)}>
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image systemName="person.crop.circle.badge.checkmark" foregroundStyle="#3E9BD6" />
              <Text>{t("save")}</Text>
              <Spacer minLength={2} />
              <Text font={12} foregroundStyle="secondary" lineLimit={1} minScaleFactor={0.7}>
                {snap ? `${t("wishTotal")} ${snap.wishTotal}` : ""}
              </Text>
            </HStack>
          </Button>
          <Text font={11} foregroundStyle="secondary">{t("idHelp")}</Text>
          <Button action={() => openUrl((snap && snap.profile.url) || MY_URL)}>
            <HStack spacing={9} frame={{ maxWidth: "infinity" }}>
              <Image systemName="person.crop.circle" foregroundStyle="#3E9BD6" />
              <Text>{t("viewProfile")}</Text>
              <Spacer minLength={2} />
              <Image systemName="arrow.up.right" foregroundStyle="tertiary" />
            </HStack>
          </Button>

          {key ? (
            <>
              <HStack spacing={9} padding={{ vertical: 2 }}>
                <Image systemName="key.fill" foregroundStyle="#3E9BD6" />
                <Text lineLimit={1}>{t("keyLabel")}</Text>
                <Spacer minLength={2} />
                <Text font={12} foregroundStyle="secondary">{t("keySet")}</Text>
              </HStack>
              <Button disabled={busy} action={dropKey} title={t("keyClear")} />
            </>
          ) : editingKey ? (
            <>
              <SecureField title={t("keyLabel")} value={keyDraft} onChanged={setKeyDraft} prompt={t("keyPlaceholder")} />
              <Button disabled={busy || !keyDraft.trim()} action={acceptKey} title={t("save")} />
              <Button disabled={busy} action={() => { setEditingKey(false); setKeyDraft("") }} title={t("cancel")} />
            </>
          ) : (
            <Button action={() => setEditingKey(true)}>
              <HStack spacing={9} frame={{ maxWidth: "infinity" }}>
                <Image systemName="key" foregroundStyle="secondary" />
                <Text>{t("keyLabel")}</Text>
                <Spacer minLength={2} />
                <Image systemName="chevron.right" foregroundStyle="tertiary" />
              </HStack>
            </Button>
          )}
          <Text font={11} foregroundStyle="secondary">{t("keyHelp")}</Text>
          <Button action={() => openUrl("https://steamcommunity.com/dev/apikey")}>
            <HStack spacing={9} frame={{ maxWidth: "infinity" }}>
              <Image systemName="safari" foregroundStyle="#3E9BD6" />
              <Text>{t("getApiKey")}</Text>
              <Spacer minLength={2} />
              <Image systemName="arrow.up.right" foregroundStyle="tertiary" />
            </HStack>
          </Button>
        </Section>

        <Section header={<Text fontWeight="semibold">{t("settings")}</Text>}>
          <Button action={pickRegion}>
            <HStack spacing={9} frame={{ maxWidth: "infinity" }}>
              <Image systemName="dollarsign.circle" foregroundStyle="#3E9BD6" />
              <Text>{t("region")}</Text>
              <Spacer minLength={2} />
              <Text font={13} foregroundStyle="secondary" lineLimit={1} minScaleFactor={0.7}>{regionLabel}</Text>
              <Image systemName="chevron.up.chevron.down" foregroundStyle="tertiary" />
            </HStack>
          </Button>
          <Button action={pickCount}>
            <HStack spacing={9} frame={{ maxWidth: "infinity" }}>
              <Image systemName="list.number" foregroundStyle="#3E9BD6" />
              <Text>{t("checkCount")}</Text>
              <Spacer minLength={2} />
              <Text font={13} foregroundStyle="secondary">{`${prefs.checkCount}`}</Text>
              <Image systemName="chevron.up.chevron.down" foregroundStyle="tertiary" />
            </HStack>
          </Button>
          <Text font={11} foregroundStyle="secondary">{t("checkHelp", prefs.checkCount)}</Text>
          <Button action={pickTheme}>
            <HStack spacing={9} frame={{ maxWidth: "infinity" }}>
              <Image systemName="circle.lefthalf.filled" foregroundStyle="#3E9BD6" />
              <Text>{t("theme")}</Text>
              <Spacer minLength={2} />
              <Text font={13} foregroundStyle="secondary" lineLimit={1} minScaleFactor={0.8}>
                {[t("themeAuto"), t("themeLight"), t("themeDark")][prefs.theme] || t("themeAuto")}
              </Text>
              <Image systemName="chevron.up.chevron.down" foregroundStyle="tertiary" />
            </HStack>
          </Button>
          <Toggle title={t("showWishlist")} value={prefs.showWishlist !== false} onChanged={(v: boolean) => { persist({ ...prefs, showWishlist: v }); Widget.reloadAll() }} />
          <Text font={11} foregroundStyle="secondary">{t("showWishlistHelp")}</Text>
          <Button action={pickLanguage}>
            <HStack spacing={9} frame={{ maxWidth: "infinity" }}>
              <Image systemName="globe" foregroundStyle="#3E9BD6" />
              <Text>{t("language")}</Text>
              <Spacer minLength={2} />
              <Text font={13} foregroundStyle="secondary" lineLimit={1} minScaleFactor={0.8}>{languageOptions()[lang]}</Text>
              <Image systemName="chevron.up.chevron.down" foregroundStyle="tertiary" />
            </HStack>
          </Button>
        </Section>

        <Section header={<Text fontWeight="semibold">{t("autoRefresh")}</Text>} footer={<Text font={11} foregroundStyle="secondary">{t("autoHelp")}</Text>}>
          <Toggle title={t("autoRefresh")} value={prefs.autoRefresh !== false} onChanged={(v: boolean) => persist({ ...prefs, autoRefresh: v })} />
          <Toggle title={t("notifyDeals")} value={prefs.notifyDeals === true} onChanged={(v: boolean) => persist({ ...prefs, notifyDeals: v })} />
          <Text font={11} foregroundStyle="secondary">{t("notifyHelp")}</Text>
          {prefs.notifyDeals ? <Button action={testNotification} title={t("notifyTest")} /> : null}
        </Section>

        <Section header={<Text fontWeight="semibold">{t("preview")}</Text>}>
          <Button action={() => preview("systemSmall")} title={`${t("small")} · 158 × 158`} />
          <Button action={() => preview("systemMedium")} title={`${t("medium")} · 338 × 158`} />
          <Button action={() => preview("systemLarge")} title={`${t("large")} · 338 × 354`} />
        </Section>

        <Section header={<Text fontWeight="semibold">{t("about")}</Text>} footer={<Text font={11} foregroundStyle="secondary">{t("aboutText")}</Text>}>
          <Button disabled={busy} action={doClear} title={t("clear")} />
        </Section>
      </List>
    </NavigationStack>
  )
}

// 必须用 Navigation.present 交给 Scripting 渲染根视图：
// 直接调用 SteamPulse() 会让 useState/useEffect 落在渲染上下文之外。
async function run() {
  try {
    await Navigation.present(<SteamPulse />)
  } catch (e) {
    try {
      await Dialog.alert({
        title: "Steam Pulse",
        message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e),
      })
    } catch {}
  }
  Script.exit()
}

run()
