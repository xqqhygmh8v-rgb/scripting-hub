// BMW MINI Linker
// 作者: @厦门硬骨头
// 仅限个人学习使用，请勿用于商业用途。
import { Button, GeometryReader, HStack, Image, Navigation, NavigationLink, NavigationStack,
  ScrollView, Script, Spacer, Text, VStack, Widget, useEffect, useMemo, useState } from "scripting"
import { prepareWidgetImages } from "./widget-images"
import { reloadAfterSync, traceFailure } from "./widget-sync"
import { ConnectionPage } from "./connection-page"
import { CustomizePage } from "./customize-page"
import { onCarImageChanged } from "./appearance-events"
import { prepareToday } from "./holiday-window"
import { syncSchedules } from "./holiday-sync"
import { holidayMode } from "./holiday-themes"
import { checkOfficialCarImage, loadCachedCarImage } from "./bmw-client"
import { CoffeeFooter } from "./coffee-card"
import { dashboardData, homeStyle } from "./lab-dashboard"
import { DashboardAlerts, DashboardChecks, DashboardDetails, DashboardHeader, DashboardHero, colorsFor, surface } from "./lab-dashboard-view"
import { instrumentGlow, pageSurface, warning } from "./lab-visual"
import { LocationPage, LocationMapCard, StatusDetailsPage, TireDetailsPage } from "./lab-details"
import { SettingsPage, UpdateSheet } from "./lab-preferences"
import { describeRefreshFailure } from "./lab-sync-error"
import { isLoginRequired, refreshConnectedSnapshot } from "./refresh"
import { loadSession } from "./session-vault"
import type { VehicleSnapshot } from "./domain"
import { CHANGELOG, CURRENT_VERSION, versionNewer } from "./changelog"
import { customCarImageConfig, loadRuntimeMode, loadSettings, loadSnapshot, refreshDemoSnapshot, saveSettings } from "./storage"

const AUTO_REFRESH_COOLDOWN_MS = 5 * 60_000

// 车标和车图共用保存通知，预览或取消不会改动车况页。
function useCarImageRevision(vin?: string): number {
  const [revision, setRevision] = useState(0)
  useEffect(() => onCarImageChanged(vin, () => setRevision(value => value + 1)), [vin])
  return revision
}

function useDashboardPicture(snapshot: VehicleSnapshot) {
  // 保存或还原后只重读当前车图，无需等下一轮车况刷新。重新进入页面也核对保存时间。
  const revision = useCarImageRevision(snapshot.vin)
  const config = customCarImageConfig(snapshot.vin)
  const carImageKey = `${snapshot.localVehicleId}:${config.enabled}:${config.updatedAt}:${revision}`
  const cached = useMemo(() => snapshot.source === "unavailable" ? null : loadCachedCarImage(snapshot), [snapshot, carImageKey])
  const [download, setDownload] = useState<{ key: string; vin?: string; image: UIImage } | null>(null)
  // 切换车辆时不能短暂显示上一辆车的图，迟到的官方图也不能覆盖用户刚换的图。
  const carImage = cached ?? (download?.key === carImageKey && download.vin === snapshot.vin ? download.image : null)
  useEffect(() => {
    if (cached || snapshot.source !== "network" || !snapshot.vin) return
    let cancelled = false
    checkOfficialCarImage(snapshot)
      .then(result => {
        if (cancelled) return
        if (result.image) setDownload({ key: carImageKey, vin: snapshot.vin, image: loadCachedCarImage(snapshot) ?? result.image })
        if (result.saved) Widget.reloadAll()
      })
      .catch(() => {})
    return () => { cancelled = true }
  // 同一辆车首次下载失败，刷新车况获得新快照后也应重新检查。
  }, [snapshot, carImageKey, cached])
  return {
    image: snapshot.source === "unavailable" ? null : carImage,
    imageKey: carImageKey, custom: config.enabled,
    name: snapshot.identity.displayName,
    demo: snapshot.source === "fixture" && snapshot.localVehicleId === "demo-bmw-i4",
  }
}

function DashboardPage() {
  const dismiss = Navigation.useDismiss()
  const [snapshot, setSnapshot] = useState(() => loadSnapshot())
  const [refreshing, setRefreshing] = useState(false)
  const [style, setStyle] = useState(() => homeStyle())
  const [refreshFailure, setRefreshFailure] = useState<{ text: string; needsLogin: boolean } | null>(null)
  const picture = useDashboardPicture(snapshot)
  const [minute, setMinute] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setMinute(v => v + 1), 60_000)
    return () => clearTimeout(t)
  }, [minute])
  const data = dashboardData(snapshot, loadSettings(), !!refreshFailure)
  const colors = colorsFor(style)
  const detailsDestination = useMemo(() => <StatusDetailsPage />, [])
  const connectionDestination = useMemo(() => <ConnectionPage />, [])
  const tireDestination = useMemo(() => <TireDetailsPage />, [])
  const settingsDestination = useMemo(() => <SettingsPage />, [])
  const customizeDestination = useMemo(() => <CustomizePage />, [])

  // 从设置/连接页返回时（登录成功或切换车辆后），自动重载最新快照
  const reloadFromStorage = () => {
    const next = loadSnapshot()
    setSnapshot(next)
    setStyle(homeStyle())
    const expired = isLoginRequired()
    // 仅切车、重新登录或成功同步清除失败状态。改样式返回不能把旧记录误报为已锁车。
    setRefreshFailure(last => expired ? { text: "登录已过期，请重新登录后再刷新。", needsLogin: true }
      : last?.needsLogin || next.vin !== snapshot.vin || next.localVehicleId !== snapshot.localVehicleId
        || next.fetchedAt !== snapshot.fetchedAt ? null : last)
  }

  const refresh = async (action: "automatic" | "manual" = "manual") => {
    if (refreshing) return
    const session = loadSession()
    if (!session || isLoginRequired()) {
      // 连接模式（曾登录）但会话丢失：提示重新登录，不冒充刷新成功；仅演示模式才刷新演示数据
      if (loadRuntimeMode() === "connected") {
        traceFailure(action, session ? "SESSION_EXPIRED" : "SESSION_MISSING")
        setRefreshFailure({ text: "登录已过期，请重新登录后再刷新。", needsLogin: true })
        return
      }
      const next = refreshDemoSnapshot()
      setSnapshot(next)
      setRefreshFailure(null)
      try { await reloadAfterSync(next, "demo") } catch (error) {
        traceFailure("demo", error)
        setRefreshFailure(describeRefreshFailure(error))
      }
      return
    }
    setRefreshing(true)
    try {
      const next = await refreshConnectedSnapshot()
      prepareWidgetImages(next.vin)
      await reloadAfterSync(next, action)
      setSnapshot(loadSnapshot())
      setRefreshFailure(null)
    } catch (error) {
      traceFailure(action, error)
      setRefreshFailure(describeRefreshFailure(error))
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <VStack spacing={0} frame={{maxWidth:Infinity,maxHeight:Infinity,alignment:"top"}}
      navigationTitle=""
      navigationBarTitleDisplayMode="inline"
      {...pageSurface(style==="B" ? instrumentGlow : colors.background)}
      onAppear={() => {
        reloadFromStorage()
        const settings = loadSettings()
        if (holidayMode(settings) === "auto") {
          prepareToday()
          if (!settings.privacyMode) void syncSchedules(new Date()).then(changed => {
            if (changed && holidayMode(loadSettings()) === "auto") { prepareToday(); Widget.reloadAll() }
          }).catch(() => {})
        }
        // 每次打开首页自动刷新车况（5 分钟内数据较新则跳过，避免频繁请求）
        const snapshot = loadSnapshot()
        const fetchedAt = Date.parse(snapshot.fetchedAt)
        if (!Number.isFinite(fetchedAt) || Date.now() - fetchedAt >= AUTO_REFRESH_COOLDOWN_MS) {
          void refresh("automatic")
        }
      }}
      toolbar={{
        topBarLeading: [
          <Button
            title="关闭"
            systemImage="xmark.circle.fill"
            action={dismiss}
            fontWeight="semibold"
            foregroundStyle={colors.accent}
            accessibilityLabel="关闭车况"
          />,
        ],
        topBarTrailing: [
          <NavigationLink destination={customizeDestination}>
            <Image systemName="paintpalette.fill" foregroundStyle={colors.accent} accessibilityLabel="外观与组件" />
          </NavigationLink>,
          <NavigationLink destination={settingsDestination}>
            <Image systemName="gearshape.fill" foregroundStyle={colors.accent} accessibilityLabel="设置" />
          </NavigationLink>,
        ],
      }}
    >
      <GeometryReader>
        {({size}) => {
          // 折叠时仅按容器重新排版。导航、刷新、车辆选择和页面状态都留在测量层外。
          if(size.width<120||size.height<1)return <VStack/>
          const hasVehicle=(!data.unavailable&&(!!picture.image||picture.demo))||data.range!=null||
            !!data.amount||!!data.metrics.length||!!data.fallback||(style!=="C"&&!!data.lockLabel)
          const hasDetails=data.showStatus||data.showTires||!!data.location||data.checks.length>0
          const twoColumns=size.width>=640&&hasVehicle&&hasDetails
          const gutter=twoColumns?20:size.width<340?13:16
          const gap=20
          const width=Math.min(twoColumns?1056:548,Math.floor(size.width-2*gutter))
          const primary=twoColumns?Math.floor((width-gap)/2):width
          const secondary=twoColumns?width-gap-primary:width
          const sparse=!hasDetails&&!data.metrics.length&&!data.issue&&!refreshFailure
          const overview=<DashboardHero width={primary} data={data} style={style} picture={picture}/>
          const summary=hasDetails?<VStack alignment="leading" spacing={13} frame={{width:secondary,alignment:"leading"}}>
            <DashboardDetails width={secondary} data={data} style={style} details={detailsDestination} tires={tireDestination}/>
            <DashboardChecks data={data}/>
            {data.location ? (
              <LocationMapCard width={secondary} snapshot={snapshot} location={data.location} observed={data.locationTime} />
            ) : null}
          </VStack>:null
          return <ScrollView refreshable={() => refresh("manual")}>
            <VStack spacing={0} padding={{top:12,bottom:24}} frame={{maxWidth:Infinity}}>
              <VStack alignment="leading" spacing={13}
                frame={{minWidth:width,maxWidth:width,minHeight:Math.max(0,size.height-36),alignment:"topLeading"}}>
                <DashboardHeader width={width} snapshot={snapshot} style={style} data={data} refreshing={refreshing}
                  destination={connectionDestination} logoKey={picture.imageKey}/>
                <DashboardAlerts data={data} details={detailsDestination}/>
                {refreshFailure ? (
                  <NavigationLink destination={connectionDestination} frame={{ maxWidth: Infinity }}>
                    <HStack
                      spacing={10}
                      padding={14}
                      frame={{ maxWidth: Infinity, alignment: "leading" }}
                      background={surface}
                      clipShape={{ type: "rect", cornerRadius: 17 }}
                    >
                      <Image systemName="exclamationmark.triangle.fill" foregroundStyle={warning} font="title3" />
                      <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity, alignment: "leading" }}>
                        <Text font="subheadline" foregroundStyle="label">{refreshFailure.text}</Text>
                        {refreshFailure.needsLogin ? (
                          <Text font="caption" foregroundStyle={colors.accent}>前往「车辆与账号」重新登录</Text>
                        ) : null}
                      </VStack>
                    </HStack>
                  </NavigationLink>
                ) : null}
                {sparse ? <Spacer minLength={0}/> : null}
                {twoColumns?<HStack alignment="top" spacing={gap} frame={{width,alignment:"leading"}}>
                  <VStack frame={{width:primary}}>{overview}</VStack>
                  {summary}
                </HStack>:<>{overview}{summary}</>}
                {sparse ? <Spacer minLength={0}/> : null}
                <CoffeeFooter />
              </VStack>
            </VStack>
          </ScrollView>
        }}
      </GeometryReader>
    </VStack>
  )
}

function RootView() {
  const route = String(Script.queryParameters.route ?? "overview")
  const initial = route === "location"
    ? <LocationPage showClose />
    : route === "status"
      ? <StatusDetailsPage showClose />
      : <DashboardPage />
  const [showUpdate, setShowUpdate] = useState(false)
  const lastSeen = loadSettings().lastSeenVersion ?? ""
  useEffect(() => {
    if (!lastSeen || versionNewer(CURRENT_VERSION, lastSeen)) setShowUpdate(true)
  }, [])
  // 弹层展示完整更新日志（触发时机仍只看是否有新版本）
  const updateNotes = CHANGELOG
  const closeUpdate = (visible: boolean) => {
    setShowUpdate(visible)
    if (!visible) {
      saveSettings({ ...loadSettings(), lastSeenVersion: CURRENT_VERSION })
    }
  }
  return (
    <NavigationStack
      sheet={{
        isPresented: showUpdate,
        onChanged: closeUpdate,
        content: <UpdateSheet notes={updateNotes} onClose={()=>closeUpdate(false)} />,
      }}
    >
      {initial}
    </NavigationStack>
  )
}

async function main() {
  try {
    // 启动时验证车图能否解码，损坏或缺图时从本机原图重新生成。
    const snapshot = loadSnapshot()
    if (snapshot.source !== "unavailable" && prepareWidgetImages(snapshot.vin, true)) {
      try { Widget.reloadAll() } catch {}
    }
    await Navigation.present({ element: <RootView />, modalPresentationStyle: "overFullScreen" })
  } catch (error: any) {
    const message = error?.message ? String(error.message) : String(error)
    try {
      await Dialog?.alert?.({ title: "无法打开车况", message, buttonLabel: "关闭" })
    } catch {}
  } finally {
    Script.exit()
  }
}

void main()
