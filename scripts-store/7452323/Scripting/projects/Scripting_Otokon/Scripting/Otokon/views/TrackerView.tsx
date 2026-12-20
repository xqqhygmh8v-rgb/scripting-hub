// ============================================================
// TrackerView — 追踪服务（AniList / MyAnimeList）
// 对齐官方：登录/退出、阅读后自动更新进度、已关联条目
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  Menu,
  Section,
  Spacer,
  Text,
  Toggle,
  VStack,
  useEffect,
  useState,
} from "scripting"
import {
  GeneralSettings,
  TrackEntry,
  TrackerAuth,
  TrackerState,
  TrackerType,
} from "../types/index"
import { TrackerManager } from "../tracking/tracker"
import {
  buildAniListAuthUrl,
  buildMyAnimeListAuthUrl,
  generatePkceVerifier,
  isTrackerCallbackUrl,
} from "../tracking/oauth"
import { StorageManager } from "../storage/StorageManager"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { IconBadge } from "../components/UI"

function statusLabel(status: string): string {
  switch (status) {
    case "reading":
      return "在读"
    case "completed":
      return "已读完"
    case "planning":
      return "计划看"
    case "on_hold":
      return "搁置"
    case "dropped":
      return "弃坑"
    case "re_reading":
      return "重读"
    default:
      return status || "未设置"
  }
}

export function TrackerView() {
  const [authState, setAuthState] = useState<TrackerState>(() => TrackerManager.getAuth())
  const [entries, setEntries] = useState<TrackEntry[]>(() => TrackerManager.getTrackEntries())
  const [general, setGeneral] = useState<GeneralSettings>(() => StorageManager.getGeneralSettings())
  const [busyType, setBusyType] = useState<TrackerType | null>(null)
  const [status, setStatus] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const [needsRelogin, setNeedsRelogin] = useState<TrackerType[]>(() => TrackerManager.getNeedsRelogin())
  const [confirmLogout, setConfirmLogout] = useState<TrackerType | null>(null)

  useEffect(() => {
    const refreshTracker = () => {
      setAuthState(TrackerManager.getAuth())
      setEntries(TrackerManager.getTrackEntries())
      setNeedsRelogin(TrackerManager.getNeedsRelogin())
    }
    const refreshSettings = () => {
      setGeneral(StorageManager.getGeneralSettings())
    }
    const unsubTracker = TrackerManager.subscribe(refreshTracker)
    const unsubStore = StorageManager.subscribe(refreshSettings)
    return () => {
      unsubTracker()
      unsubStore()
    }
  }, [])

  const aniAuth: TrackerAuth | undefined = authState[TrackerType.AniList]
  const malAuth: TrackerAuth | undefined = authState[TrackerType.MyAnimeList]
  const aniLoggedIn = TrackerManager.isLoggedIn(TrackerType.AniList)
  const malLoggedIn = TrackerManager.isLoggedIn(TrackerType.MyAnimeList)

  function updateGeneral(patch: Partial<GeneralSettings>) {
    StorageManager.setGeneralSettings(patch)
    setGeneral(StorageManager.getGeneralSettings())
  }

  function handleLogout(type: TrackerType) {
    TrackerManager.logout(type)
    setAuthState(TrackerManager.getAuth())
    setEntries(TrackerManager.getTrackEntries())
    setStatus(type === TrackerType.AniList ? "已退出 AniList" : "已退出 MyAnimeList")
  }

  async function startLogin(type: TrackerType) {
    if (busyType) return
    setStatus("")
    setErrorMsg("")
    const WV = (globalThis as any).WebViewController
    if (!WV) {
      setErrorMsg("当前环境不支持登录页面")
      return
    }
    const verifier = generatePkceVerifier()
    const authUrl =
      type === TrackerType.AniList
        ? buildAniListAuthUrl(verifier)
        : buildMyAnimeListAuthUrl(verifier)
    const wv = new WV()
    let finished = false
    let success = false
    setBusyType(type)

    const cleanup = () => {
      try {
        wv.dismiss()
      } catch {
        // ignore
      }
      try {
        wv.dispose()
      } catch {
        // ignore
      }
    }

    const handleCallback = async (url: string) => {
      if (finished) return
      finished = true
      try {
        if (type === TrackerType.AniList) {
          await TrackerManager.loginAniListFromCallback(url)
          setStatus("AniList 登录成功")
        } else {
          await TrackerManager.loginMyAnimeListFromCallback(url, verifier)
          setStatus("MyAnimeList 登录成功")
        }
        success = true
        setAuthState(TrackerManager.getAuth())
        setEntries(TrackerManager.getTrackEntries())
      } catch (e: any) {
        setErrorMsg(String(e?.message || e || "登录失败"))
      } finally {
        cleanup()
        setBusyType(null)
      }
    }

    const intercept = (url: string): boolean => {
      if (!isTrackerCallbackUrl(type, url)) return false
      void handleCallback(url)
      return true
    }

    try {
      wv.onNavigationAction = async (action: any) => {
        const url = String(action?.url || "")
        if (intercept(url)) return "cancel"
        return "allow"
      }
    } catch {
      // 旧版本不支持 onNavigationAction 时退回 shouldAllowRequest
    }
    try {
      wv.shouldAllowRequest = async (request: any) => {
        const url = String(request?.url || "")
        if (intercept(url)) return false
        return true
      }
    } catch {
      // 旧版本不支持 shouldAllowRequest 时仅依赖导航回调
    }

    try {
      await wv.loadURL(authUrl)
      await wv.present({
        navigationTitle: type === TrackerType.AniList ? "AniList 登录" : "MyAnimeList 登录",
      })
    } catch (e: any) {
      if (!finished) {
        setErrorMsg(String(e?.message || e || "无法打开登录页面"))
      }
    } finally {
      if (!finished) {
        finished = true
        cleanup()
        setBusyType(null)
        if (!success) setStatus("已取消登录")
      }
    }
  }

  function renderServiceRow(type: TrackerType, name: string, icon: string, loggedIn: boolean, auth?: TrackerAuth) {
    const busy = busyType === type
    return (
      <HStack spacing={12} alignment="center" padding={{ vertical: 4 }}>
        <IconBadge systemName={icon} color={ACCENT} size={36} />
        <VStack alignment="leading" spacing={2}>
          <Text font="body" fontWeight="medium" foregroundStyle="label">{name}</Text>
          <Text font="caption" foregroundStyle={loggedIn && needsRelogin.includes(type) ? "systemOrange" : "secondaryLabel"} lineLimit={1}>
            {busy
              ? "正在打开登录页面…"
              : loggedIn
                ? needsRelogin.includes(type)
                  ? "登录已失效，请重新登录"
                  : `已登录${auth?.username ? "：" + auth.username : ""}`
                : "未登录"}
          </Text>
        </VStack>
        <Spacer />
        {loggedIn ? (
          <Menu
            label={
              <Image
                systemName="ellipsis.circle"
                font={20}
                foregroundStyle="secondaryLabel"
              />
            }
          >
            <Button
              title="重新登录"
              systemImage="arrow.clockwise"
              action={() => void startLogin(type)}
              disabled={busyType !== null}
            />
            <Button
              title="退出登录"
              systemImage="rectangle.portrait.and.arrow.right"
              action={() => setConfirmLogout(type)}
            />
          </Menu>
        ) : (
          <Button
            title={busy ? "登录中…" : "登录"}
            buttonStyle="bordered"
            action={() => void startLogin(type)}
            disabled={busyType !== null}
          />
        )}
      </HStack>
    )
  }

  return (
    <List
      navigationTitle="追踪"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      {status ? (
        <Section>
          <Text font="subheadline" foregroundStyle={ACCENT}>{status}</Text>
        </Section>
      ) : undefined}
      {errorMsg ? (
        <Section>
          <Text font="subheadline" foregroundStyle="systemRed">{errorMsg}</Text>
        </Section>
      ) : undefined}

      <Section title="追踪设置">
        <Toggle
          title="阅读后自动更新进度"
          value={general.trackerUpdateAfterReading !== false}
          onChanged={(v) => updateGeneral({ trackerUpdateAfterReading: v })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          章节读完后自动把进度同步到已关联的追踪器。
        </Text>
        <Toggle
          title="从追踪服务回读进度"
          value={!!general.trackerAutoSyncFromTracker}
          onChanged={(v) => updateGeneral({ trackerAutoSyncFromTracker: v })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          打开漫画详情时按追踪服务进度标记本地已读章节。
        </Text>
      </Section>

      {confirmLogout ? (
        <Section title="确认退出">
          <Text font="subheadline" foregroundStyle="label">
            {`确定退出 ${confirmLogout === TrackerType.AniList ? "AniList" : "MyAnimeList"}？已关联该追踪器的条目会被移除。`}
          </Text>
          <HStack spacing={10} padding={{ vertical: 4 }}>
            <Button title="取消" buttonStyle="bordered" action={() => setConfirmLogout(null)} />
            <Button
              title="退出登录"
              buttonStyle="bordered"
              action={() => {
                const t = confirmLogout
                setConfirmLogout(null)
                if (t) handleLogout(t)
              }}
            />
          </HStack>
        </Section>
      ) : undefined}

      <Section title="追踪服务">
        {renderServiceRow(TrackerType.AniList, "AniList", "chart.bar.fill", aniLoggedIn, aniAuth)}
        {renderServiceRow(TrackerType.MyAnimeList, "MyAnimeList", "list.bullet.rectangle", malLoggedIn, malAuth)}
      </Section>

      <Section title={`已关联条目 (${entries.length})`}>
        {entries.length === 0 ? (
          <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
            在漫画详情页选择「开始追踪」，搜索并选择对应条目后即可在这里管理。
          </Text>
        ) : (
          entries.map((entry) => (
            <HStack
              key={`${entry.trackerType}-${entry.mangaId}-${entry.sourceId}`}
              spacing={8}
              alignment="center"
              padding={{ vertical: 4 }}
            >
              <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font="body" lineLimit={1}>{entry.title || entry.mangaId}</Text>
                <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                  {entry.trackerType === TrackerType.AniList ? "AniList" : "MyAnimeList"} · {statusLabel(entry.status)} · 进度 {entry.progress}
                  {entry.totalChapters > 0 ? ` / ${entry.totalChapters}` : ""}
                  {entry.volumes ? ` · 卷 ${entry.volumes}${entry.totalVolumes ? ` / ${entry.totalVolumes}` : ""}` : ""}
                  {entry.score > 0 ? ` · 评分 ${entry.score}` : ""}
                  {entry.chapterOffset ? ` · 偏移 ${entry.chapterOffset > 0 ? "+" : ""}${entry.chapterOffset}` : ""}
                </Text>
              </VStack>
              <Button
                buttonStyle="plain"
                accessibilityLabel="在网页查看"
                action={() => {
                  try {
                    Safari.openURL(TrackerManager.getTrackUrl(entry))
                  } catch {
                    // ignore
                  }
                }}
              >
                <Image systemName="safari" font={16} foregroundStyle="secondaryLabel" />
              </Button>
              <Button
                buttonStyle="plain"
                accessibilityLabel="解除关联"
                action={() => {
                  TrackerManager.removeTrackEntry(entry.mangaId, entry.sourceId, entry.trackerType)
                  setEntries(TrackerManager.getTrackEntries())
                }}
              >
                <Image systemName="xmark.circle" font={16} foregroundStyle="systemRed" />
              </Button>
            </HStack>
          ))
        )}
      </Section>
    </List>
  )
}
