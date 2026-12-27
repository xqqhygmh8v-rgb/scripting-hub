import { prepareWidgetImages } from "./widget-images"
import {
  Button,
  HStack,
  Image,
  Navigation,
  Picker,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
  Widget,
  useEffect,
  useState,
} from "scripting"
import {
  fetchFirstVehicleSnapshot,
  fetchVehicleList,
  loginWithSms,
  normalizedMobile,
  requestSmsCode,
  type SmsChallenge,
  type VehicleListItem,
} from "./bmw-client"
import {
  getLoginDisclosure,
  grantLoginConsent,
  loadLoginConsent,
} from "./auth-service"
import {
  loadSession,
  removeCredentials,
  removeSession,
  saveCredentials,
  saveSession,
  type LoginMethod,
} from "./session-vault"
import { isLoginRequired, withConnectedSession } from "./refresh"
import { refreshMapSnapshot } from "./map-snapshot"
import { loadSettings, loadSnapshot, saveConnectedSnapshot, saveSettings, setRuntimeMode } from "./storage"

import { FormList, useLook, GroupTitle, Glyph, SectionSurface } from "./lab-visual"

// 运行时只提供全局 Dialog 对象（prototype 上有 alert/confirm/prompt/actionSheet），
// 并不存在全局 confirm 函数（类型声明有但运行时为 undefined）。
declare const Dialog: {
  confirm(options: {
    title?: string
    message: string
    cancelLabel?: string
    confirmLabel?: string
  }): Promise<boolean>
}

type ConnectionState = "checking" | "connected" | "expired" | "empty" | "unavailable" | "signedOut"

type Operation = "idle" | "sendingSms" | "smsLogin" | "switching"

// 本地日期 YYYY-MM-DD（用本地时区，避免 UTC 跨日误差）
function todayDateString(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function errorMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : String(error)
  // 宝马返回的可读说明优先展示（如「您的账户已被锁定，请通过忘记密码功能重置密码」）
  const serverMessage = (error as { serverMessage?: unknown } | null)?.serverMessage
  if (typeof serverMessage === "string" && serverMessage) return serverMessage
  const known: Record<string, string> = {
    MOBILE_INVALID: "请输入正确的中国大陆手机号（86 + 11 位，或 11 位手机号）。",
    SMS_CODE_INVALID: "请输入收到的短信验证码。",
    SMS_REQUEST_REJECTED: "短信验证码发送失败，请稍后重试。",
    SMS_CHALLENGE_INVALID: "短信验证码挑战异常，请重新发送。",
    LOGIN_REJECTED: "登录失败，请稍后重试。",
    LOGIN_TOKEN_CONTRACT_INVALID: "BMW 登录响应异常，请稍后重试。",
    BIMMER_APPROOV_UNREACHABLE: "无法连接验证服务器，请检查网络后重试。",
    BIMMER_APPROOV_RESPONSE_INVALID: "验证服务器响应异常，请稍后重试。",
    BIMMER_APPROOV_DECRYPT_FAILED: "验证服务器响应校验失败，请稍后重试。",
    BIMMER_BMW_UNREACHABLE: "无法连接 BMW 登录服务，请检查网络后重试。",
    CAPTCHA_CREATE_REJECTED: "获取滑块验证码失败，请稍后重试。",
    CAPTCHA_CONTRACT_INVALID: "滑块验证码响应异常，请稍后重试。",
    CAPTCHA_VERIFY_REJECTED: "滑块验证失败，请稍后重试。",
    CAPTCHA_IMAGE_INVALID: "滑块验证码图片解析失败，请稍后重试。",
    CAPTCHA_IMAGE_DIMENSIONS_INVALID: "滑块验证码图片尺寸异常，请稍后重试。",
    CAPTCHA_IMAGE_TOO_LARGE: "滑块验证码图片过大，请稍后重试。",
    CAPTCHA_POSITION_NOT_FOUND: "滑块验证码识别失败，请稍后重试。",
    AUTH_SERVICE_UNREACHABLE: "登录验证服务连接失败，请检查网络后重试。",
    AUTH_SERVICE_RESPONSE_TOO_LARGE: "登录验证服务返回异常，请稍后重试。",
    VEHICLE_LIST_EMPTY: "账号下没有读取到车辆。",
    VEHICLE_NOT_FOUND: "未找到所选车辆，请重新选择车辆。",
    VEHICLE_MISMATCH: "车辆数据与所选车辆不一致，请重新选择车辆。",
    VEHICLE_STATE_INVALID: "车辆状态获取失败，请稍后重试。",
    BMW_HTTP_401: "登录已过期，请重新登录。",
    BMW_HTTP_403: "BMW 拒绝了请求（403），请稍后重试或重新登录。",
  }
  if (known[code]) return known[code]
  if (code.startsWith("BMW_HTTP_")) return `BMW 请求失败（${code.replace("BMW_HTTP_", "HTTP ")}）。`
  if (code.startsWith("BIMMER_APPROOV_HTTP_")) return `验证服务器请求失败（${code.replace("BIMMER_APPROOV_HTTP_", "HTTP ")}）。`
  return `操作失败：${code.slice(0, 120)}`
}

export function ConnectionPage() {
  const dismiss = Navigation.useDismiss()
  const [phone, setPhone] = useState(loadSettings().savedPhone ?? "")
  const [smsCode, setSmsCode] = useState("")
  const [challenge, setChallenge] = useState<SmsChallenge | null>(null)
  const [operation, setOperation] = useState<Operation>("idle")
  const [connection, setConnection] = useState<ConnectionState>(() =>
    isLoginRequired() ? "expired" : loadSession() ? "checking" : "signedOut")
  const [status, setStatus] = useState("")
  const busy = operation !== "idle"
  const loggedIn = connection === "connected"
  const checking = connection === "checking"
  const retryable = connection === "unavailable" || connection === "empty"
  const stateLabel: Record<ConnectionState, string> = {
    checking: "正在验证连接…", connected: "已登录", expired: "登录已过期，请重新登录",
    empty: "暂未找到车辆", unavailable: "暂时无法验证连接", signedOut: "尚未连接",
  }

  // 记住手机号，避免重复输入（仅本机保存）
  const persistPhone = (value: string) => {
    setPhone(value)
    saveSettings({ ...loadSettings(), savedPhone: value })
  }

  const [vehicles, setVehicles] = useState<VehicleListItem[]>([])
  const [selectedVin, setSelectedVin] = useState("")
  // 能源类型手动覆盖（自动识别失败/不准时使用，跟随当前所选车辆）
  const energyKey = selectedVin || (loadSnapshot().vin ?? loadSnapshot().localVehicleId)
  const [energyType, setEnergyType] = useState<string>(loadSettings().energyTypeOverrides?.[energyKey] ?? "auto")
  useEffect(() => {
    const key = selectedVin || (loadSnapshot().vin ?? loadSnapshot().localVehicleId)
    setEnergyType(loadSettings().energyTypeOverrides?.[key] ?? "auto")
  }, [selectedVin])
  const persistEnergyType = (value: string) => {
    setEnergyType(value)
    const settings = loadSettings()
    const overrides = { ...(settings.energyTypeOverrides ?? {}) }
    if (value === "auto") {
      delete overrides[energyKey]
    } else {
      overrides[energyKey] = value as "fuel" | "hybrid" | "electric"
    }
    saveSettings({ ...settings, energyTypeOverrides: overrides })
    Widget.reloadAll()
  }

  const showLogin = (expired: boolean) => {
    setVehicles([])
    setSelectedVin("")
    setSmsCode("")
    setChallenge(null)
    setStatus("")
    setConnection(expired ? "expired" : "signedOut")
  }

  const reloadVehicles = async () => {
    if (isLoginRequired() || !loadSession()) {
      showLogin(isLoginRequired())
      return
    }
    setStatus("")
    setConnection("checking")
    try {
      // 进入连接页和手动重试时实际验证，不能用列表短缓存代表已登录。
      const list = await withConnectedSession(session => fetchVehicleList(session, true))
      setVehicles(list)
      const saved = loadSettings().selectedVin
      const chosen = list.find(item => item.vin.toUpperCase() === saved?.toUpperCase()) ?? list[0]
      setSelectedVin(chosen?.vin ?? "")
      setConnection(chosen ? "connected" : "empty")
    } catch (error) {
      if (isLoginRequired() || !loadSession() || (error instanceof Error && /^SESSION_(EXPIRED|MISSING)$/.test(error.message))) {
        showLogin(true)
      } else {
        setVehicles([])
        setSelectedVin("")
        setConnection("unavailable")
      }
    }
  }

  const switchVehicle = async (vin: string) => {
    if (busy || !vin || !loggedIn) return
    if (!loadSession() || isLoginRequired()) {
      showLogin(true)
      return
    }
    // 列表中的互联状态可能已过期或缺失，车况能否读取以实际请求结果为准。
    const previous = selectedVin
    setSelectedVin(vin)
    setOperation("switching")
    setStatus("正在切换车辆…")
    try {
      const snapshot = await withConnectedSession(session => fetchFirstVehicleSnapshot(session, vin))
      // 校验返回快照确实属于所选车辆，避免选 A 显示 B（尤其本地远控与当前车辆身份不一致）
      if ((snapshot.vin ?? "").toUpperCase() !== vin.toUpperCase()) throw new Error("VEHICLE_MISMATCH")
      saveSettings({ ...loadSettings(), selectedVin: vin })
      saveConnectedSnapshot(snapshot)
      setRuntimeMode("connected")
      prepareWidgetImages(snapshot.vin)
      Widget.reloadAll()
      setStatus(`已切换至 ${snapshot.identity.displayName}`)
      // 切换车辆后刷新大号组件地图，避免地图仍显示上一辆车的位置
      if (snapshot.location) {
        void refreshMapSnapshot(snapshot.location.latitude, snapshot.location.longitude, snapshot.identity.displayName, snapshot.vin)
      }
    } catch (error) {
      if (isLoginRequired() || !loadSession()) showLogin(true)
      else {
        setSelectedVin(previous)
        setStatus(errorMessage(error))
      }
    } finally {
      setOperation("idle")
    }
  }

  // 首次登录 / 更换登录服务后弹窗征得同意；取消则回退设置页
  const ensureConsent = async (): Promise<boolean> => {
    if (loadLoginConsent()) return true
    const disclosure = getLoginDisclosure()
    const accepted = await Dialog.confirm({
      title: "登录验证",
      message: `${disclosure.message}\n\n是否同意并继续登录？`,
      cancelLabel: "不同意",
      confirmLabel: "我同意",
    })
    if (accepted) {
      grantLoginConsent()
      setStatus("已同意登录验证")
      return true
    }
    setStatus("未同意登录验证")
    dismiss()
    return false
  }

  const finishLogin = async (
    session: Awaited<ReturnType<typeof loginWithSms>>,
    method: LoginMethod,
  ) => {
    // Verify read-only vehicle access before committing the new session.
    const selected = loadSettings().selectedVin
    const snapshot = await fetchFirstVehicleSnapshot(session, selected || undefined).catch(error => {
      if (selected && error instanceof Error && error.message === "VEHICLE_NOT_FOUND") {
        return fetchFirstVehicleSnapshot(session)
      }
      throw error
    })
    saveSession(session)
    if (selected && snapshot.vin && selected.toUpperCase() !== snapshot.vin.toUpperCase()) {
      saveSettings({ ...loadSettings(), selectedVin: snapshot.vin })
    }
    // 记录登录方式（仅手机号，不保存密码）
    saveCredentials(normalizedMobile(phone), method)
    saveConnectedSnapshot(snapshot)
    setRuntimeMode("connected")
    prepareWidgetImages(snapshot.vin)
    Widget.reloadAll()
    await reloadVehicles()
    // 登录成功后自动生成停车位置地图快照，供桌面大号组件使用
    if (snapshot.location) {
      void refreshMapSnapshot(snapshot.location.latitude, snapshot.location.longitude, snapshot.identity.displayName, snapshot.vin)
    }
  }

  const sendSms = async () => {
    if (busy) return
    if (!(await ensureConsent())) return
    setOperation("sendingSms")
    setStatus("正在发送短信验证码…")
    try {
      const next = await requestSmsCode(phone)
      setChallenge(next)
      setStatus("短信已发送，请输入验证码")
    } catch (error) {
      setStatus(errorMessage(error))
    } finally {
      setOperation("idle")
    }
  }

  const smsLogin = async () => {
    if (busy || !challenge) return
    setOperation("smsLogin")
    setStatus("正在使用短信验证码登录…")
    try {
      const session = await loginWithSms(challenge, smsCode)
      await finishLogin(session, "sms")
      setSmsCode("")
      setChallenge(null)
    } catch (error) {
      setStatus(errorMessage(error))
    } finally {
      setSmsCode("")
      setOperation("idle")
    }
  }

  // 加群提示横幅：关闭后当天不再显示，次日恢复（记录关闭日期）
  const [groupBannerHidden, setGroupBannerHidden] = useState(() => loadSettings().groupBannerDismissedDate === todayDateString())
  const dismissGroupBanner = () => {
    setGroupBannerHidden(true)
    saveSettings({ ...loadSettings(), groupBannerDismissedDate: todayDateString() })
  }

  const signOut = async () => {
    const accepted = await Dialog.confirm({
      title: "退出 BMW 会话？",
      message: "将清除本机的登录信息，已同步的车况数据会保留。",
      cancelLabel: "取消",
      confirmLabel: "退出登录",
    })
    if (!accepted) return
    try {
      removeSession()
      // 一并清除保存的账号密码（避免登出后仍能自动重登）
      removeCredentials()
      setRuntimeMode("demo")
      Widget.reloadAll()
      showLogin(false)
      setStatus("已退出，当前使用演示模式")
    } catch (error) {
      setStatus(errorMessage(error))
    }
  }

  const current = vehicles.find(item => item.vin === selectedVin)
  const identity = current ? [current.brand, current.model].filter(Boolean).join(" ") : ""
  const showForm = !loggedIn && !checking && !retryable
  const ui=useLook()
  return (
    <FormList pageProps={{...ui.page, navigationTitle:"车辆与账号", navigationBarTitleDisplayMode:"inline",
      scrollDismissesKeyboard:"interactively",
      onAppear:() => { if (!busy && !challenge) void reloadVehicles() },
      toolbar:{topBarTrailing:[<Button title="完成" action={dismiss} foregroundStyle={ui.accent} fontWeight="semibold"/>]}}}>
      <Section>
        <HStack spacing={13} padding={{vertical:10}} listRowBackground={<SectionSurface/>}>
          <VStack frame={{width:48,height:48}} background={ui.panel} clipShape={ui.insetShape}>
            {busy || checking ? <ProgressView/> :
              <Image systemName={loggedIn ? "car.fill" : retryable ? "arrow.clockwise.circle" : "person.crop.circle.fill"}
                font="title2" foregroundStyle={retryable?ui.warning:ui.accent}/>}
          </VStack>
          <VStack alignment="leading" spacing={4} frame={{maxWidth:Infinity,alignment:"leading"}}>
            <Text font="headline" foregroundStyle={ui.ink}>{loggedIn && identity ? identity : "BMW / MINI 账号"}</Text>
            <Text font="subheadline" foregroundStyle={retryable||connection==="expired"?ui.warning:loggedIn&&!status?ui.good:ui.muted}>{status || stateLabel[connection]}</Text>
            {retryable ? <Text font="footnote" foregroundStyle={ui.muted}>
              {connection==="empty" ? "请在官方 App 确认已绑定车辆，或重新登录。" : "账号已保留，请检查网络后重试。"}
            </Text> : null}
          </VStack>
        </HStack>
        {retryable ? <>
          <Button title="重新加载车辆" systemImage="arrow.clockwise" action={reloadVehicles} disabled={busy}/>
          <Button title="重新登录" systemImage="person.crop.circle" action={()=>showLogin(false)} disabled={busy}/>
        </> : null}
      </Section>
      {loggedIn && vehicles.length ? <Section header={<GroupTitle title="我的车辆"/>}
        footer={<Text font="footnote">能源类型默认自动识别，手动选择仅影响当前车辆。</Text>}>
        <Picker title="切换车辆" value={selectedVin} onChanged={(value:string)=>void switchVehicle(value)}
          pickerStyle="menu" systemImage="car.2.fill" disabled={busy}>
          {vehicles.map(item=><Text key={item.vin} tag={item.vin}>
            {item.brand} {item.model}{item.licensePlate ? " · "+item.licensePlate : ""}
          </Text>)}
        </Picker>
        <Picker title="能源类型" value={energyType} onChanged={persistEnergyType}
          pickerStyle="menu" systemImage="bolt.car.fill" disabled={busy}>
          <Text tag="auto">自动识别</Text><Text tag="fuel">燃油车</Text>
          <Text tag="hybrid">混动车</Text><Text tag="electric">纯电车</Text>
        </Picker>
      </Section> : null}
      {showForm ? <Section header={<GroupTitle title="短信登录"/>}
        footer={<Text font="footnote">手机号码以 86 开头，保存在本机方便下次填写。验证码不保存，关闭页面后需重新发送。</Text>}>
        <TextField title="手机号" prompt="86 加 11 位手机号" keyboardType="phonePad" value={phone} onChanged={persistPhone} disabled={busy}/>
        <Button title={operation==="sendingSms" ? "正在发送" : challenge ? "重新发送验证码" : "发送短信验证码"}
          systemImage="message.fill" disabled={busy || !phone} action={sendSms}/>
        {challenge ? <>
          <TextField title="短信验证码" prompt="输入短信验证码" keyboardType="numberPad" textContentType="oneTimeCode" value={smsCode} disabled={busy}
            onChanged={value=>setSmsCode(value.replace(/\D/g,"").slice(0,8))}/>
          <Button title={operation==="smsLogin" ? "正在登录" : "使用短信验证码连接"}
            systemImage="checkmark.circle.fill" disabled={busy || !smsCode} action={smsLogin}/>
        </> : null}
      </Section> : null}
      <Section footer={<Text font="footnote">登录和刷新令牌需向第三方服务器请求验证，首次登录前会征得同意。凭证仅存于本机钥匙串，不同步至 iCloud，不随备份迁移。退出登录后清除。</Text>}>
        {loggedIn || retryable ?
          <Button title={loggedIn ? "退出 BMW 会话" : "清除本机登录信息"} systemImage="rectangle.portrait.and.arrow.right"
            role="destructive" disabled={busy} action={signOut}/> :
          <HStack spacing={8}><Glyph name="lock.shield"/>
            <Text font="subheadline">登录验证与隐私</Text></HStack>}
      </Section>
      {!groupBannerHidden ? <Section>
        <HStack spacing={10}>
          <Glyph name="person.3.fill"/>
          <VStack alignment="leading" spacing={3} frame={{maxWidth:Infinity,alignment:"leading"}}>
            <Text font="subheadline" fontWeight="semibold">车友交流群</Text>
            <Text font="footnote" foregroundStyle={ui.muted}>在「设置 → 关于」加入。满 500 人后将制作并分享远程控制功能。</Text>
          </VStack>
          <Button title="" systemImage="xmark.circle.fill" action={dismissGroupBanner}
            foregroundStyle={ui.muted} accessibilityLabel="关闭加群提示" buttonStyle="plain" frame={{minWidth:44,minHeight:44}}/>
        </HStack>
      </Section> : null}
    </FormList>
  )
}
