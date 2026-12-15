import {
  Button, HStack, Image, List, Navigation, NavigationStack, Script, SecureField, Section,
  Spacer, Text, TextField, Toggle, VStack, Widget, useEffect, useRef, useState,
} from "scripting"
import { GHError, checkToken, fetchSnapshot, scriptingGitHubAvailable } from "./lib/api"
import type { FailCode } from "./lib/api"
import { fmtNum, yearsSince } from "./lib/model"
import type { Prefs, Snapshot } from "./lib/model"
import { languageChoice, languageOptions, setLanguage, t } from "./lib/i18n"
import type { Key } from "./lib/i18n"
import {
  accentNames, applyAccent, applyAvatarMode, Brand, C, Heat, Legend, rampOf, StatRow, Streak,
} from "./lib/ui"

// Dialog 在 Scripting 里是全局对象，不要从 "scripting" 模块 import。
declare const Dialog: any
import {
  clearSnapshot, clearToken, loadCheck, loadPrefs, loadSnapshot, loadToken,
  saveCheck, savePrefs, saveSnapshot, saveToken,
} from "./lib/store"

const FAIL_KEY: Record<string, Key> = {
  notfound: "notfound",
  auth: "authFail",
  ratelimit: "rateLimit",
  network: "network",
  nodata: "nodata",
  http: "httpError",
}

/** 把头像下载到本机，组件里直接读文件（比每次联网取快且稳）。 */
async function cacheAvatar(url: string, login: string): Promise<string> {
  try {
    if (!url || !login) return ""
    if (typeof FileManager === "undefined" || typeof fetch !== "function") return ""
    const res: any = await fetch(url)
    if (!res || res.ok === false) return ""
    const bytes = typeof res.bytes === "function" ? await res.bytes() : new Uint8Array(await res.arrayBuffer())
    // 必须写到 App Group：主应用 Documents 对小组件扩展不可见，写在那里桌面就「不显示头像」
    const dir = (typeof FileManager.appGroupDocumentsDirectory === "string" && FileManager.appGroupDocumentsDirectory)
      || FileManager.documentsDirectory
    const name = `gh-avatar-${login.toLowerCase()}.png`
    await FileManager.writeAsBytes(`${dir}/${name}`, bytes)
    // 只存文件名：主应用和扩展看到的绝对路径可能不同，读的时候再拼目录
    return name
  } catch (e) {
    return ""
  }
}

function failText(e: unknown): string {
  const code = e instanceof GHError ? e.code : "http"
  const line = t(FAIL_KEY[code] || "httpError")
  if (e instanceof Error && e.message && e.message !== code) return `${line}\n${e.message}`
  return line
}

function stamp(ts: number, withDate = false): string {
  if (!ts) return t("never")
  const diff = Date.now() - ts
  if (diff < 60000) return t("justNow")
  if (diff < 3600000) return t("agoMin", Math.floor(diff / 60000))
  if (diff < 86400000 && !withDate) return t("agoHour", Math.floor(diff / 3600000))
  const d = new Date(ts)
  const p = (n: number) => `${n}`.padStart(2, "0")
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function Header({ snap }: { snap: Snapshot }) {
  const joined = yearsSince(snap.created)
  return (
    <VStack spacing={9} alignment="leading" padding={{ vertical: 2 }}>
      <HStack spacing={8} alignment="center">
        <Brand />
        <Text font={13} fontWeight="semibold" foregroundStyle={C.muted} lineLimit={1} minScaleFactor={0.75}>{`@${snap.login}`}</Text>
        <Spacer minLength={2} />
        <Streak n={snap.streak} />
      </HStack>
      {snap.name ? <Text font={14} fontWeight="medium" foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.8}>{snap.name}</Text> : null}
      {snap.bio ? <Text font={12} foregroundStyle={C.muted} lineLimit={2}>{snap.bio}</Text> : null}
      <StatRow snap={snap} width={300} />
      <Heat days={snap.days} cols={53} width={300} gap={1.4} />
      <HStack spacing={6} alignment="center">
        <Legend />
        <Spacer minLength={2} />
        <Text font={10} foregroundStyle={C.faint} lineLimit={1} minScaleFactor={0.7}>{`${t("activeDays")} ${snap.active}`}</Text>
      </HStack>
      <Text font={11} foregroundStyle={C.faint} lineLimit={2} minScaleFactor={0.75}>
        {`${t("followers")} ${fmtNum(snap.followers)} · ${t("repos")} ${fmtNum(snap.repos)} · ${t("stars")} ${fmtNum(snap.stars)}${snap.capped ? "+" : ""}${joined ? ` · ${t("joined", joined.y)}` : ""}`}
      </Text>
    </VStack>
  )
}

function EmptyCard() {
  return (
    <VStack spacing={8} alignment="center" padding={{ vertical: 10 }}>
      <Brand />
      <Text font={15} fontWeight="semibold" foregroundStyle={C.text} multilineTextAlignment="center">{t("emptyTitle")}</Text>
      <Text font={12} foregroundStyle={C.muted} multilineTextAlignment="center">{t("emptyBody")}</Text>
    </VStack>
  )
}

function Row({ icon, title, detail, tone, onTap }: { icon: string; title: string; detail?: string; tone?: any; onTap?: () => void }) {
  return (
    <Button action={onTap} disabled={!onTap}>
      <HStack spacing={9} padding={{ vertical: 3 }} frame={{ maxWidth: "infinity" }}>
        <Image systemName={icon} foregroundStyle={tone || C.muted} />
        <Text foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.8}>{title}</Text>
        <Spacer minLength={2} />
        {detail ? <Text font={12} foregroundStyle={C.faint} lineLimit={1} minScaleFactor={0.7}>{detail}</Text> : null}
      </HStack>
    </Button>
  )
}

function GitHubPulse() {
  const initialPrefs = loadPrefs()
  const [prefs, setPrefs] = useState<Prefs>(initialPrefs)
  const [snap, setSnap] = useState<Snapshot | null>(loadSnapshot())
  const [login, setLogin] = useState(initialPrefs.login || (loadSnapshot()?.login ?? ""))
  const [tokenDraft, setTokenDraft] = useState("")
  const [token, setToken] = useState(loadToken())
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null)
  const [editingToken, setEditingToken] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")
  const [check, setCheck] = useState(loadCheck())
  const [choice, setChoice] = useState(languageChoice())
  const boot = useRef(false)

  function persist(next: Prefs) {
    setPrefs(next)
    savePrefs(next)
    applyAccent(next.accent)
    applyAvatarMode(next.avatarMode)
  }

  async function runSync(user: string, silent = false) {
    const name = user.trim().replace(/^@/, "")
    // 没填用户名时：如果 Scripting 里已经授权 GitHub，就直接用当前登录账号
    if (!name && !scriptingGitHubAvailable()) {
      if (!silent) await Dialog.alert({ title: t("emptyTitle"), message: t("emptyBody") })
      return
    }
    setBusy(true)
    setNote("")
    try {
      const active = loadToken()
      const { snap: fresh, notes } = await fetchSnapshot(name, active, "auto")
      fresh.avatar = await cacheAvatar(fresh.avatarUrl || "", fresh.login)
      saveSnapshot(fresh)
      setSnap(fresh)
      const used = name || fresh.login
      const next = { ...prefs, login: used }
      persist(next)
      setLogin(used)
      const done = { at: Date.now(), ok: true, code: "ok", notes, token: !!active }
      saveCheck(done)
      setCheck(done)
      if (active && notes.length) setNote(t("partial"))
      Widget.reloadAll()
    } catch (e) {
      const failed = { at: Date.now(), ok: false, code: e instanceof GHError ? e.code : "http" }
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
    applyAccent(prefs.accent)
    const current = loadSnapshot()
    const age = current ? Date.now() - current.fetchedAt : Infinity
    if (prefs.login && prefs.autoRefresh !== false && age > 20 * 60 * 1000) runSync(prefs.login, true)
    else if (!prefs.login && scriptingGitHubAvailable()) runSync("", true)
    const saved = loadToken()
    if (saved) checkToken(saved).then(setQuota).catch(() => setQuota(null))
  }, [])

  async function useSavedToken() {
    const saved = loadToken()
    if (!saved) return
    setBusy(true)
    try {
      const q = await checkToken(saved)
      setQuota(q)
      await Dialog.alert({ title: t("tokenSet"), message: t("quota", `${q.remaining}/${q.limit}`) })
    } catch (e) {
      await Dialog.alert({ title: t("tokenBad"), message: failText(e) })
    } finally {
      setBusy(false)
    }
  }

  async function acceptToken() {
    const value = tokenDraft.trim()
    if (!value) return
    setBusy(true)
    try {
      const q = await checkToken(value)
      saveToken(value)
      setToken(value)
      setQuota(q)
      setTokenDraft("")
      setEditingToken(false)
      await Dialog.alert({ title: t("tokenSaved"), message: t("quota", `${q.remaining}/${q.limit}`) })
    } catch (e) {
      await Dialog.alert({ title: t("tokenBad"), message: failText(e) })
      setBusy(false)
      return
    }
    setBusy(false)
    if (prefs.login) await runSync(prefs.login, true)
  }

  async function dropToken() {
    clearToken()
    setToken("")
    setQuota(null)
    await Dialog.alert({ title: t("tokenCleared"), message: t("clearInfo") })
  }

  async function chooseLanguage() {
    const i = await Dialog.actionSheet({ title: t("language"), actions: languageOptions().map(label => ({ label })) })
    if (typeof i !== "number" || i < 0) return
    setLanguage(i)
    setChoice(i)
    Widget.reloadAll()
  }

  async function preview(family: "systemSmall" | "systemMedium" | "systemLarge") {
    try {
      await Widget.preview({ family })
    } catch (e) {
      await Dialog.alert({ title: t("failed"), message: e instanceof Error ? e.message : String(e) })
    }
  }

  async function doClear() {
    clearSnapshot()
    clearToken()
    setSnap(null)
    setToken("")
    setCheck(null)
    setQuota(null)
    persist({ ...prefs, login: "" })
    setLogin("")
    Widget.reloadAll()
    await Dialog.alert({ title: t("cleared"), message: t("clearInfo") })
  }

  const sourceLabel = snap
    ? snap.source === "graphql" ? t("sourceGraphQL") : snap.source === "official" ? t("sourceOfficial") : t("sourceThird")
    : t("never")

  return (
    <NavigationStack>
      <List navigationTitle="GitHub Pulse" navigationBarTitleDisplayMode="inline">
        <Section>
          {snap ? <Header snap={snap} /> : <EmptyCard />}
        </Section>

        <Section header={<Text fontWeight="semibold">{t("sync")}</Text>}>
          <HStack spacing={8} padding={{ vertical: 3 }}>
            <Image
              systemName={busy ? "arrow.triangle.2.circlepath" : check && !check.ok ? "exclamationmark.triangle.fill" : "checkmark.circle.fill"}
              foregroundStyle={busy ? C.muted : check && !check.ok ? C.warn : C.accent}
            />
            <Text font={13} fontWeight="semibold" foregroundStyle={busy ? C.muted : check && !check.ok ? C.warn : C.text}>
              {busy ? t("syncing") : check && !check.ok ? t("failed") : t("synced")}
            </Text>
            <Spacer minLength={2} />
            <Text font={11} foregroundStyle={C.faint}>{`${t("lastSync")} · ${snap ? stamp(snap.fetchedAt) : t("never")}`}</Text>
          </HStack>
          <Button buttonStyle="borderedProminent" disabled={busy} action={() => runSync(login)}>
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image systemName="arrow.triangle.2.circlepath" resizable scaleToFit frame={{ width: 16, height: 16 }} />
              <Text fontWeight="semibold">{busy ? t("syncing") : t("syncNow")}</Text>
            </HStack>
          </Button>
          {snap ? <Text font={11} foregroundStyle={C.faint}>{`${t("source")} · ${sourceLabel}${snap.fetchedAt ? " · " + stamp(snap.fetchedAt, true) : ""}`}</Text> : null}
          {check && !check.ok ? <Text font={12} foregroundStyle={C.warn}>{t(FAIL_KEY[check.code || "http"] || "httpError")}</Text> : null}
          {note ? <Text font={12} foregroundStyle={C.warn}>{note}</Text> : null}
        </Section>

        <Section header={<Text fontWeight="semibold">{t("account")}</Text>}>
          <TextField title={t("loginLabel")} value={login} onChanged={setLogin} prompt={t("loginPlaceholder")} />
          <Button disabled={busy} action={() => runSync(login)}>
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image systemName="person.crop.circle.badge.checkmark" foregroundStyle={C.accent} />
              <Text foregroundStyle={C.text}>{t("save")}</Text>
              <Spacer minLength={2} />
              <Text font={12} foregroundStyle={C.faint}>{login ? `@${login.replace(/^@/, "")}` : t("loginPlaceholder")}</Text>
            </HStack>
          </Button>
          <Text font={11} foregroundStyle={C.faint}>{t("loginHelp")}</Text>

          {token ? (
            <>
              <Row icon="key.fill" tone={C.accent} title={t("tokenLabel")}
                detail={quota ? t("quota", `${quota.remaining}/${quota.limit}`) : t("tokenSet")} />
              <Button disabled={busy} action={useSavedToken} title={t("tokenVerify")} />
              <Button disabled={busy} action={dropToken} title={t("tokenClear")} />
            </>
          ) : editingToken ? (
            <>
              <SecureField title={t("tokenLabel")} value={tokenDraft} onChanged={setTokenDraft} prompt={t("tokenPlaceholder")} />
              <Button disabled={busy || !tokenDraft.trim()} action={acceptToken} title={t("save")} />
              <Button disabled={busy} action={() => { setEditingToken(false); setTokenDraft("") }} title={t("retry")} />
            </>
          ) : (
            <Row icon="key" title={t("tokenLabel")} onTap={() => setEditingToken(true)} />
          )}
          <Text font={11} foregroundStyle={C.faint}>{t("tokenHelp")}</Text>
        </Section>

        <Section header={<Text fontWeight="semibold">{t("settings")}</Text>}>
          {accentNames.map((name, i) => {
            const ramp = rampOf(i)
            return (
              <Button action={() => persist({ ...prefs, accent: i })}>
                <HStack spacing={10} padding={{ vertical: 3 }} frame={{ maxWidth: "infinity" }}>
                  <HStack spacing={2} alignment="center">
                    {[1, 2, 3].map(lv => (
                      <HStack frame={{ width: 9, height: 9 }} cornerRadius={2} background={ramp[lv]} />
                    ))}
                  </HStack>
                  <Text foregroundStyle={C.text}>{t(name as Key)}</Text>
                  <Spacer minLength={2} />
                  {prefs.accent === i ? <Image systemName="checkmark" foregroundStyle={C.accent} /> : null}
                </HStack>
              </Button>
            )
          })}
          <Toggle title={t("showRepos")} value={prefs.showRepos !== false} onChanged={(v: boolean) => persist({ ...prefs, showRepos: v })} />
          <Text font={11} foregroundStyle={C.faint}>{t("showReposHelp")}</Text>
          <Toggle title={t("useAvatar")} value={prefs.avatarMode !== "icon"} onChanged={(v: boolean) => persist({ ...prefs, avatarMode: v ? "github" : "icon" })} />
          <Text font={11} foregroundStyle={C.faint}>{t("useAvatarHelp")}</Text>
          <Toggle title={t("mediumCompact")} value={prefs.mediumStyle === "compact"} onChanged={(v: boolean) => persist({ ...prefs, mediumStyle: v ? "compact" : "full" })} />
          <Text font={11} foregroundStyle={C.faint}>{t("mediumCompactHelp")}</Text>
          <Button action={chooseLanguage} disabled={busy}>
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image systemName="globe" foregroundStyle={C.accent} />
              <Text foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.8}>{t("language")}</Text>
              <Spacer minLength={2} />
              <Text font={14} foregroundStyle={C.muted} lineLimit={1} minScaleFactor={0.8}>{languageOptions()[choice]}</Text>
              <Image systemName="chevron.up.chevron.down" foregroundStyle={C.faint} />
            </HStack>
          </Button>
        </Section>

        <Section header={<Text fontWeight="semibold">{t("autoRefresh")}</Text>} footer={<Text font={11} foregroundStyle={C.faint}>{t("autoHelp")}</Text>}>
          <Toggle title={t("autoRefresh")} value={prefs.autoRefresh !== false} onChanged={(v: boolean) => persist({ ...prefs, autoRefresh: v })} />
        </Section>

        <Section header={<Text fontWeight="semibold">{t("preview")}</Text>}>
          <Row icon="rectangle" title={t("small")} detail="158 × 158" onTap={() => preview("systemSmall")} />
          <Row icon="rectangle.split.2x1" title={t("medium")} detail="338 × 158" onTap={() => preview("systemMedium")} />
          <Row icon="rectangle.on.rectangle" title={t("large")} detail="338 × 354" onTap={() => preview("systemLarge")} />
        </Section>

        <Section header={<Text fontWeight="semibold">{t("about")}</Text>} footer={<Text font={11} foregroundStyle={C.faint}>{t("aboutText")}</Text>}>
          <Button disabled={busy} action={doClear} title={t("clear")} />
        </Section>
      </List>
    </NavigationStack>
  )
}

// 必须用 Navigation.present 把根视图交给 Scripting 渲染：
// 直接调用 GitHubPulse() 会让 useState/useEffect 落在渲染上下文之外，报
// “useState() must be called in a component render function”。
async function run() {
  try {
    await Navigation.present(<GitHubPulse />)
  } catch (e) {
    try {
      await Dialog.alert({
        title: "GitHub Pulse",
        message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e),
      })
    } catch (e2) {
      // 连 Dialog 都不可用就只能静默了。
    }
  }
  Script.exit()
}

run()
