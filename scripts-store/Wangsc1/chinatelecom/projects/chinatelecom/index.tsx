// index.tsx — 中国电信多账号管理与设置页

import {
  Button,
  Capsule,
  Circle,
  Form,
  Group,
  HStack,
  Image,
  Menu,
  Navigation,
  NavigationDestination,
  NavigationLink,
  NavigationStack,
  Picker,
  RoundedRectangle,
  Script,
  ScrollView,
  Section,
  SecureField,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  Widget,
  ZStack,
  useEffect,
  useObservable,
  useRef,
  useState,
} from "scripting"

import {
  APP_VERSION,
  REFRESH_OPTIONS,
  computeEffectiveTtlMinutes,
  loadChinaTelecomSettings,
  loadTelecomAccounts,
  normalizeCacheConfig,
  readFullscreenPref,
  removeTelecomAccount,
  sanitizeMobile,
  saveChinaTelecomSettings,
  saveFullscreenPref,
  type CacheConfig,
  type CacheMode,
  type ChinaTelecomSettings,
  type TelecomAccount,
} from "./settings"

import { errToString, formatDuration } from "./storage"
import {
  dashboardSnapshot,
  dashboardReading,
  compareReadings,
  type LoadCarrierResult,
  clearAccountCache,
  clearAllTelecomCache,
  verifyAndSaveAccount,
  maskMobile,
  refreshAllAccounts,
} from "./telecomApi"
import { AccountBackdrop, BLUE, FG, GREEN, INDIGO, ORANGE, PILL_BG, RED, SUB, TelecomLogo, LinearBar, quotas, WIDGET_BG, type DC } from "./theme"

declare const Dialog: any

const ICON_BG = {
  blue: { light: "rgba(0, 122, 255, 0.12)", dark: "rgba(10, 132, 255, 0.22)" },
  green: { light: "rgba(0, 171, 148, 0.13)", dark: "rgba(63, 218, 195, 0.22)" },
  orange: { light: "rgba(255, 149, 0, 0.13)", dark: "rgba(255, 159, 10, 0.22)" },
  indigo: { light: "rgba(88, 86, 214, 0.12)", dark: "rgba(142, 140, 255, 0.22)" },
  red: { light: "rgba(255, 59, 48, 0.12)", dark: "rgba(255, 69, 58, 0.22)" },
} as const

function reloadWidgetsSafely(): void {
  try {
    if (typeof Widget !== "undefined" && typeof Widget.reloadAll === "function") {
      void Widget.reloadAll()
    }
  } catch {}
}

function readScriptVersion(): string {
  try {
    const v = String((Script as any)?.metadata?.version ?? "").trim()
    if (v) return v
  } catch {}
  return APP_VERSION
}

// ==================== 公共行与提示 ====================

function StatusNotice(props: { text: string; icon?: string; color?: DC }) {
  return (
    <HStack alignment="center" spacing={6} padding={{ vertical: 2 }}>
      <Image systemName={props.icon ?? "exclamationmark.triangle.fill"} font={12} foregroundStyle={props.color ?? ORANGE} />
      <Text font={12} foregroundStyle={props.color ?? ORANGE} fixedSize={{ horizontal: false, vertical: true }}>
        {props.text}
      </Text>
    </HStack>
  )
}

function SettingIconRow(props: {
  icon: string
  title: string
  subtitle?: string
  trailing?: string
  trailingColor?: DC
  titleColor?: DC
  fgColor: DC
  bgColor: DC
}) {
  return (
    <HStack alignment="center" spacing={12} padding={{ vertical: 2 }}>
      <ZStack
        alignment="center"
        frame={{ width: 32, height: 32 }}
        background={<RoundedRectangle cornerRadius={10} fill={props.bgColor} />}
        fixedSize
      >
        <Image systemName={props.icon} font={14} fontWeight="semibold" foregroundStyle={props.fgColor} />
      </ZStack>
      <VStack alignment="leading" spacing={2}>
        <Text font={15} fontWeight="medium" foregroundStyle={props.titleColor ?? FG} lineLimit={1}>
          {props.title}
        </Text>
        {props.subtitle ? (
          <Text font={12} foregroundStyle={SUB} lineLimit={1}>
            {props.subtitle}
          </Text>
        ) : null}
      </VStack>
      <Spacer minLength={6} />
      {props.trailing ? (
        <Text font={13} monospacedDigit foregroundStyle={props.trailingColor ?? SUB} lineLimit={1}>
          {props.trailing}
        </Text>
      ) : null}
    </HStack>
  )
}

function SettingControlLabel(props: {
  icon: string
  title: string
  subtitle?: string
  fgColor: DC
  bgColor: DC
}) {
  return (
    <HStack alignment="center" spacing={11} padding={{ vertical: 1 }}>
      <ZStack
        alignment="center"
        frame={{ width: 28, height: 28 }}
        background={<RoundedRectangle cornerRadius={10} fill={props.bgColor} />}
        fixedSize
      >
        <Image systemName={props.icon} font={12.5} fontWeight="semibold" foregroundStyle={props.fgColor} />
      </ZStack>
      <VStack alignment="leading" spacing={1.5}>
        <Text font={15} fontWeight="medium" foregroundStyle={FG} lineLimit={1}>
          {props.title}
        </Text>
        {props.subtitle ? (
          <Text font={11.5} foregroundStyle={SUB} lineLimit={1}>
            {props.subtitle}
          </Text>
        ) : null}
      </VStack>
    </HStack>
  )
}

function LabeledInputRow(props: {
  label: string
  value: string
  prompt: string
  secure?: boolean
  onToggleSecure?: () => void
  onChanged: (v: string) => void
}) {
  return (
    <HStack alignment="center" spacing={10} frame={{ maxWidth: "infinity" }}>
      <Text frame={{ width: 72, alignment: "leading" as any }} foregroundStyle={FG} lineLimit={1}>
        {props.label}
      </Text>
      {props.secure ? (
        <SecureField
          label={<Text>{props.label}</Text>}
          value={props.value}
          prompt={props.prompt}
          onChanged={props.onChanged}
        />
      ) : (
        <TextField
          label={<Text>{props.label}</Text>}
          value={props.value}
          prompt={props.prompt}
          onChanged={props.onChanged}
        />
      )}
      {props.onToggleSecure ? (
        <Button buttonStyle="plain" action={props.onToggleSecure}>
          <Image
            systemName={props.secure ? "eye" : "eye.slash"}
            font={15}
            foregroundStyle="secondaryLabel"
          />
        </Button>
      ) : null}
      {props.value.length > 0 ? (
        <Button buttonStyle="plain" action={() => props.onChanged("")}>
          <Image systemName="xmark.circle.fill" font={16} foregroundStyle="tertiaryLabel" />
        </Button>
      ) : null}
    </HStack>
  )
}

// ==================== 二级页面：添加 / 编辑电信账号 ====================

async function confirmDelete(account: TelecomAccount, active: () => boolean, onChanged: () => void) {
  try {
    const confirmed = await Dialog.confirm({
      title: "删除电信账号",
      message: `确认删除账号 ${maskMobile(account.mobile)} 吗？将同时清除该账号在 Keychain 中的密码与本地缓存。`,
      confirmLabel: "删除",
      cancelLabel: "取消",
    })
    if (confirmed !== true || !active()) return false
    removeTelecomAccount(account, () => clearAccountCache(account.id, true))
    onChanged()
    reloadWidgetsSafely()
    return true
  } catch (e) {
    try { onChanged() } catch {}
    try { await Dialog.alert({ title: "删除未完成", message: errToString(e) }) } catch {}
    return false
  }
}

function BlueHeader(props: { title: string; detail: string }) {
  return (
    <VStack alignment="leading" spacing={7} padding={{ vertical: 16, leading: 16, trailing: 84 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }} background={<AccountBackdrop compact />} listRowInsets={0} listRowSeparator="hidden">
      <HStack spacing={7}>
        <TelecomLogo white size={21} />
        <Text font={16} fontWeight="bold" foregroundStyle="white" lineLimit={1}>{props.title}</Text>
      </HStack>
      <Text font={12} foregroundStyle="white" lineLimit={2}>{props.detail}</Text>
    </VStack>
  )
}

function AccountEditPage(props: {
  account?: TelecomAccount
  onChanged: () => void
  onClose?: () => void
}) {
  const dismiss = Navigation.useDismiss()
  const closeEditor = props.onClose ?? dismiss
  const isEdit = !!props.account
  const aliveRef = useRef(true)

  const [mobile, setMobile] = useState<string>(props.account?.mobile ?? "")
  const [password, setPassword] = useState<string>(props.account?.password ?? "")
  const [name, setName] = useState<string>(props.account?.name ?? "")
  const [deviceID, setDeviceID] = useState<string>(props.account?.deviceID ?? "")
  const [showPwd, setShowPwd] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)
  const [err, setErr] = useState<string>("")
  const submitting = useRef(false)
  const locked = saving || !!props.account?.deleting
  const edit = (setter: (value: string) => void) => (value: string) => {
    if (!locked && !submitting.current) setter(value)
  }

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  async function handleSave() {
    if (locked || submitting.current) return
    const m = sanitizeMobile(mobile)
    const p = password.trim()
    const n = name.trim()
    const d = deviceID.trim()

    if (m !== mobile) setMobile(m)

    if (!m || !p) {
      setErr("手机号码和服务密码不能为空")
      return
    }

    if (/^https?:\/\//i.test(d)) {
      setErr("设备 ID 请填写网页中获取到的短标识，不要直接粘贴网址")
      return
    }
    if (d.length > 48) {
      setErr("设备 ID 长度超出限制，请核对是否粘贴正确")
      return
    }

    submitting.current = true
    setSaving(true)
    setErr("")
    try {
      const accounts = loadTelecomAccounts()
      if (accounts.some((a) => a.mobile === m && a.id !== props.account?.id)) {
        setErr("该手机号已存在，请直接编辑原账号")
        return
      }
      const warning = await verifyAndSaveAccount({
        id: props.account?.id ?? "",
        revision: props.account?.revision,
        mobile: m,
        password: p,
        name: n,
        deviceID: d,
      }, () => aliveRef.current)
      props.onChanged()
      reloadWidgetsSafely()
      if (warning) await Dialog.alert({ title: "账号已保存", message: warning })
      if (aliveRef.current) closeEditor()
    } catch (e) {
      if (aliveRef.current) setErr(errToString(e))
    } finally {
      submitting.current = false
      if (aliveRef.current) setSaving(false)
    }
  }

  async function handleDelete() {
    if (!props.account || saving || submitting.current) return
    const deleted = await confirmDelete(props.account, () => aliveRef.current, props.onChanged)
    if (deleted && aliveRef.current) closeEditor()
  }

  return (
    <Form navigationTitle={isEdit ? "编辑电信账号" : "添加电信账号"} navigationBarTitleDisplayMode="inline">
      <Section
        disabled={locked}
        header={<Text>登录凭据</Text>}
        footer={
          <Text font="caption2" foregroundStyle="secondaryLabel">
            服务密码与登录凭证加密保存在系统 Keychain（当前脚本独立沙盒），仅用于直连中国电信官方查询接口。
          </Text>
        }
      >
        <LabeledInputRow label="手机号码" value={mobile} prompt="请输入中国电信手机号码" onChanged={edit(setMobile)} />
        <LabeledInputRow
          label="服务密码"
          value={password}
          prompt="请输入服务密码"
          secure={!showPwd}
          onToggleSecure={() => { if (!locked && !submitting.current) setShowPwd((v) => !v) }}
          onChanged={edit(setPassword)}
        />
        <LabeledInputRow label="备注名称" value={name} prompt="选填，如：主号 / 副卡" onChanged={edit(setName)} />
        <LabeledInputRow label="设备 ID" value={deviceID} prompt="选填，留空自动生成" onChanged={edit(setDeviceID)} />
      </Section>

      {props.account?.deleting ? <Section><StatusNotice text="账号已停用，清理尚未完成，请再次删除此账号" /></Section> : null}
      {err ? (
        <Section>
          <StatusNotice text={err} icon="exclamationmark.circle.fill" color={RED} />
        </Section>
      ) : null}
      <Section>
        <Button
          buttonStyle="plain"
          listRowInsets={0}
          listRowSeparator="hidden"
          listRowBackground={<RoundedRectangle cornerRadius={16} fill="clear" />}
          contentShape="rect"
          disabled={locked}
          action={handleSave}
        >
          <ActionLabel title={saving ? "验证并刷新中…" : "保存并测试连接"} icon="checkmark.shield.fill" primary large />
        </Button>
      </Section>
      {isEdit ? (
        <Section>
          <Button
            buttonStyle="plain"
            contentShape={{ kind: "interaction", shape: "rect" }}
            disabled={saving}
            action={() => void handleDelete()}
          >
            <SettingIconRow
              icon="trash.fill"
              title="删除此账号"
              subtitle="移除账号及 Keychain 中的密码与缓存"
              titleColor={RED}
              fgColor={RED}
              bgColor={ICON_BG.red}
            />
          </Button>
        </Section>
      ) : null}
    </Form>
  )
}

// ==================== 二级页面：缓存与高级设置 ====================

const CACHE_MODE_OPTIONS: Array<{ label: string; value: CacheMode }> = [
  { label: "自动", value: "auto" },
  { label: "仅网络", value: "network_only" },
  { label: "仅缓存", value: "cache_only" },
]

const TTL_FIXED_OPTIONS = [
  { label: "15 分钟", value: 15 },
  { label: "30 分钟", value: 30 },
  { label: "1 小时", value: 60 },
  { label: "2 小时", value: 120 },
  { label: "4 小时", value: 240 },
  { label: "6 小时", value: 360 },
  { label: "12 小时", value: 720 },
  { label: "1 天", value: 1440 },
]

const STALE_OPTIONS = [
  { label: "1 小时", value: 60 },
  { label: "2 小时", value: 120 },
  { label: "3 小时", value: 180 },
  { label: "4 小时", value: 240 },
  { label: "6 小时", value: 360 },
  { label: "12 小时", value: 720 },
  { label: "1 天", value: 1440 },
  { label: "2 天", value: 2880 },
  { label: "3 天", value: 4320 },
  { label: "7 天", value: 10080 },
]

function AdvancedSettingsPage(props: { onChanged: (next: ChinaTelecomSettings) => void }) {
  const [cache, setCache] = useState<CacheConfig>(() => loadChinaTelecomSettings().cache)
  const [fullscreen, setFullscreen] = useState<boolean>(() => readFullscreenPref(true))

  const latestRefresh = loadChinaTelecomSettings().refreshInterval
  const ttlActualMinutes = computeEffectiveTtlMinutes(cache, latestRefresh)

  const staleOptions = STALE_OPTIONS.filter((opt) => opt.value >= ttlActualMinutes)
  if (!staleOptions.some((opt) => opt.value === cache.maxStaleMinutes)) {
    staleOptions.push({ value: cache.maxStaleMinutes, label: formatDuration(cache.maxStaleMinutes) })
  }
  staleOptions.sort((a, b) => a.value - b.value)

  function patchCache(patch: Partial<CacheConfig>) {
    const latest = loadChinaTelecomSettings()
    const merged = normalizeCacheConfig({ ...cache, ...patch }, latest.refreshInterval)
    const next: ChinaTelecomSettings = { ...latest, cache: merged }
    try {
      saveChinaTelecomSettings(next)
    } catch (e) {
      void Dialog.alert({ title: "设置未保存", message: errToString(e) })
      return
    }
    setCache(merged)
    props.onChanged(next)
    reloadWidgetsSafely()
  }

  async function handleClear(includeAuth: boolean) {
    if (includeAuth) {
      try {
        const ok = await Dialog?.confirm?.({
          title: "重置缓存与登录态",
          message: "将清空所有账号的余量缓存并注销登录凭证，下次刷新会重新登录，但会保留已保存的手机号与服务密码。",
          confirmLabel: "确认重置",
          cancelLabel: "取消",
        })
        if (ok !== true) return
      } catch { return }
    }
    try {
      clearAllTelecomCache(includeAuth)
      props.onChanged(loadChinaTelecomSettings())
    } catch (e) {
      try { props.onChanged(loadChinaTelecomSettings()) } catch {}
      await Dialog.alert({ title: "清理未完成", message: errToString(e) })
      return
    }
    reloadWidgetsSafely()
    try {
      await Dialog?.alert?.({
        title: includeAuth ? "已重置全部缓存与登录态" : "已清除本地缓存",
        message: includeAuth ? "下次刷新将重新登录各电信账号。" : "所有账号的本地余量缓存已清空。",
        buttonLabel: "知道了",
      })
    } catch {}
  }

  return (
    <Form navigationTitle="缓存与高级" navigationBarTitleDisplayMode="inline">
      <Section>
        <BlueHeader
          title={cache.enabled ? `缓存有效期 · ${formatDuration(ttlActualMinutes)}` : "缓存已关闭"}
          detail={!cache.enabled ? "刷新时直接联网查询" : cache.mode === "cache_only" ? "仅读取本地快照，不会联网"
            : cache.allowStaleOnError ? `网络异常时可使用 ${formatDuration(cache.maxStaleMinutes)} 内的快照` : "网络异常时不使用旧快照"}
        />
      </Section>
      <Section header={<Text>缓存策略</Text>} footer={<Text>各账号独立保存余量快照和登录凭证。</Text>}>
        <Toggle value={cache.enabled} onChanged={(v: boolean) => patchCache({ enabled: v })}>
          <SettingControlLabel
            icon="externaldrive.fill"
            title="启用缓存"
            subtitle="减少重复请求，加快小组件加载"
            fgColor={BLUE}
            bgColor={ICON_BG.blue}
          />
        </Toggle>
        {cache.enabled ? (
          <>
            <Picker
              label={
                <SettingControlLabel
                  icon="arrow.triangle.2.circlepath"
                  title="读取模式"
                  fgColor={INDIGO}
                  bgColor={ICON_BG.indigo}
                />
              }
              value={cache.mode}
              pickerStyle="menu"
              onChanged={(v: string) => patchCache({ mode: v as CacheMode })}
            >
              {CACHE_MODE_OPTIONS.map((opt) => (
                <Text key={opt.value} tag={opt.value as any}>
                  {opt.label}
                </Text>
              ))}
            </Picker>

            <Picker
              label={
                <SettingControlLabel
                  icon="clock.fill"
                  title="有效期方式"
                  fgColor={GREEN}
                  bgColor={ICON_BG.green}
                />
              }
              value={cache.ttlPolicy}
              pickerStyle="menu"
              onChanged={(v: string) => patchCache({ ttlPolicy: v === "fixed" ? "fixed" : "auto" })}
            >
              <Text tag={"auto" as any}>自动</Text>
              <Text tag={"fixed" as any}>固定</Text>
            </Picker>

            {cache.ttlPolicy === "fixed" ? (
              <Picker
                label={
                  <SettingControlLabel
                    icon="timer"
                    title="固定有效期"
                    fgColor={GREEN}
                    bgColor={ICON_BG.green}
                  />
                }
                value={cache.ttlMinutesFixed}
                pickerStyle="menu"
                onChanged={(v: number) => patchCache({ ttlMinutesFixed: Number(v) })}
              >
                {TTL_FIXED_OPTIONS.map((opt) => (
                  <Text key={String(opt.value)} tag={opt.value as any}>
                    {opt.label}
                  </Text>
                ))}
              </Picker>
            ) : null}

            <Toggle value={cache.allowStaleOnError} onChanged={(v: boolean) => patchCache({ allowStaleOnError: v })}>
              <SettingControlLabel
                icon="shield.lefthalf.filled"
                title="失败时兜底旧缓存"
                subtitle="网络异常时保留上次余量快照"
                fgColor={ORANGE}
                bgColor={ICON_BG.orange}
              />
            </Toggle>

            {cache.allowStaleOnError ? (
              <Picker
                label={
                  <SettingControlLabel
                    icon="clock.arrow.circlepath"
                    title="兜底最长保留"
                    fgColor={ORANGE}
                    bgColor={ICON_BG.orange}
                  />
                }
                value={cache.maxStaleMinutes}
                pickerStyle="menu"
                onChanged={(v: number) => patchCache({ maxStaleMinutes: Number(v) })}
              >
                {staleOptions.map((opt) => (
                  <Text key={String(opt.value)} tag={opt.value as any}>
                    {opt.label}
                  </Text>
                ))}
              </Picker>
            ) : null}
          </>
        ) : null}
      </Section>

      <Section header={<Text>界面显示</Text>}>
        <Toggle
          value={fullscreen}
          onChanged={(v: boolean) => {
            if (saveFullscreenPref(v)) setFullscreen(v)
            else {
              setFullscreen(readFullscreenPref(fullscreen))
              void Dialog.alert({ title: "全屏设置未能确认", message: "请检查本地存储后重试" })
            }
          }}
        >
          <SettingControlLabel
            icon="rectangle.arrowtriangle.2.outward"
            title="全屏打开设置"
            subtitle="切换后下次打开脚本生效"
            fgColor={INDIGO}
            bgColor={ICON_BG.indigo}
          />
        </Toggle>
      </Section>

      <Section header={<Text>数据清理</Text>}>
        <Button
          buttonStyle="plain"
          contentShape={{ kind: "interaction", shape: "rect" }}
          action={() => void handleClear(false)}
        >
          <SettingIconRow
            icon="trash.fill"
            title="清除本地余量缓存"
            subtitle="仅清空余量快照，保留账号密码与登录态"
            fgColor={ORANGE}
            bgColor={ICON_BG.orange}
          />
        </Button>

        <Button
          buttonStyle="plain"
          contentShape={{ kind: "interaction", shape: "rect" }}
          action={() => void handleClear(true)}
        >
          <SettingIconRow
            icon="arrow.counterclockwise"
            title="重置缓存与登录态"
            subtitle="清空缓存并注销全部账号登录凭证"
            titleColor={RED}
            fgColor={RED}
            bgColor={ICON_BG.red}
          />
        </Button>
      </Section>
    </Form>
  )
}

// ==================== 主页面 ====================

type Reading = Pick<LoadCarrierResult, "data" | "stale"> & { error?: string | null }

function UsagePanel(props: { reading: Reading | null; remaining: boolean; localOnly: boolean }) {
  const { reading, remaining } = props
  const data = reading?.data
  if (!data) {
    return <StatusNotice text={reading?.error || (props.localOnly ? "仅缓存模式 · 暂无快照" : "暂无快照，轻点下方「立即刷新桌面小组件」查询")} icon="info.circle" color={SUB} />
  }
  return (
    <VStack spacing={13}>
      {quotas(data, remaining).map((row) => (
        <VStack key={row.title} spacing={6}>
          <HStack spacing={6}>
            <Image systemName={row.icon} font={14} foregroundStyle={row.tint} />
            <Text font={13} foregroundStyle={FG} lineLimit={1}>{row.title}</Text>
            <Spacer minLength={4} />
            <Text font={15} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.65}>{row.value}</Text>
            {row.total ? <Text font={12} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.65}>{`/ ${row.total}`}</Text> : null}
          </HStack>
          {row.ratio != null ? <LinearBar tint={row.progressTint} ratio={row.ratio} /> : null}
        </VStack>
      ))}
    </VStack>
  )
}

function ActionLabel(props: { title: string; icon: string; primary?: boolean; large?: boolean }) {
  const height = props.large ? 50 : 42
  const font = props.large ? 16 : 14
  return (
    <HStack spacing={props.large ? 8 : 5} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height, alignment: "center" }}
      foregroundStyle={props.primary ? "white" : BLUE}
      background={<RoundedRectangle cornerRadius={13} fill={props.primary ? "#1667F0" : PILL_BG} />}>
      <Image systemName={props.icon} font={font} />
      <Text font={font} fontWeight="semibold" lineLimit={1} minScaleFactor={0.75}>{props.title}</Text>
    </HStack>
  )
}

const CARD_SHAPE = { type: "rect", cornerRadius: 20, style: "continuous" } as const

const PREVIEW_SIZES = [
  ["小号", "systemSmall"], ["中号", "systemMedium"], ["大号", "systemLarge"], ["超大号 · iPad", "systemExtraLarge"],
  ["锁屏 · 圆形", "accessoryCircular"], ["锁屏 · 矩形", "accessoryRectangular"], ["锁屏 · 单行", "accessoryInline"],
] as const

const widgetRows = {
  preview: { icon: "rectangle.split.2x1", fg: { light: "#4175DF", dark: "#8EAFFF" }, bg: { light: "#E8EFFF", dark: "#203858" } },
  interval: { icon: "clock", fg: { light: "#D47B18", dark: "#F7B564" }, bg: { light: "#FFF0D9", dark: "#49381E" } },
  refresh: { icon: "arrow.clockwise", fg: { light: "#079988", dark: "#4DDAC0" }, bg: { light: "#E1F6F1", dark: "#153E3D" } },
} as const

function WidgetSettingLabel(props: { kind: keyof typeof widgetRows; title: string; interval?: number; disabled?: boolean }) {
  const row = widgetRows[props.kind]
  const picker = props.kind === "interval"
  const size = picker ? 28 : 32
  return (
    <HStack alignment="center" spacing={picker ? 11 : 12} padding={{ horizontal: 16 }}
      frame={{ maxWidth: "infinity", minHeight: 50, alignment: "leading" }}
      contentShape={{ kind: "interaction", shape: "rect" }} opacity={props.disabled ? 0.45 : 1}>
      <ZStack alignment="center" frame={{ width: size, height: size }} fixedSize
        background={<RoundedRectangle cornerRadius={picker ? 7.5 : 8.5} fill={row.bg} />}>
        <Image systemName={row.icon} font={picker ? 12.5 : 14} fontWeight="semibold" foregroundStyle={row.fg} />
      </ZStack>
      <Text font={15} fontWeight="medium" foregroundStyle={{ light: "#15272D", dark: "#EDF5F5" }} lineLimit={1}>{props.title}</Text>
      <Spacer minLength={6} />
      {props.interval != null ? (
        <HStack spacing={5} foregroundStyle="secondary">
          <Text lineLimit={1}>{`${props.interval / 60}小时`}</Text>
          <Image systemName="chevron.up.chevron.down" font={12} fontWeight="medium" />
        </HStack>
      ) : null}
      {props.kind === "preview" ? <Image systemName="chevron.right" font={11} fontWeight="semibold"
        foregroundStyle={{ light: "#60737D", dark: "#A7BAC3" }} /> : null}
    </HStack>
  )
}

const dotColor = { light: "#000000", dark: "#FFFFFF" }
const inactiveDot = { light: "rgba(0,0,0,0.20)", dark: "rgba(255,255,255,0.30)" }

function accountDots(count: number, position: number) {
  const visible = Math.min(count, 10)
  const start = Math.max(0, Math.min(position - 5, count - visible))
  const motion = typeof Animation !== "undefined" && typeof Animation.easeOut === "function"
    ? { animation: Animation.easeOut(0.18), value: position } : undefined
  return (
    <HStack spacing={9.5} frame={{ maxWidth: "infinity", alignment: "center" }} padding={{ top: 3 }}
      animation={motion} accessibilityLabel={`第 ${position + 1} 个账号，共 ${count} 个`}>
      {Array.from({ length: visible }, (_, slot) => {
        const edge = Math.min(start > 0 ? slot : Infinity, start + visible < count ? visible - 1 - slot : Infinity)
        const size = edge === 0 ? 3.5 : edge === 1 ? 6 : 8
        // 固定每格宽度，缩小边缘圆点时不挤动相邻页的位置。
        return (
          <ZStack key={String(slot)} frame={{ width: 8, height: 8 }}>
            <Circle fill={start + slot === position ? dotColor : inactiveDot} frame={{ width: size, height: size }} />
          </ZStack>
        )
      })}
    </HStack>
  )
}

function SettingsView() {
  const dismiss = Navigation.useDismiss()
  const path = useObservable<string[]>([])
  const scriptVersion = readScriptVersion()
  const [settings, setSettings] = useState<ChinaTelecomSettings>(() => loadChinaTelecomSettings())
  const [accounts, setAccounts] = useState<TelecomAccount[]>(() => loadTelecomAccounts())
  const [busy, setBusy] = useState<boolean>(false)

  const [selectedId, setSelectedId] = useState("")
  const [readings, setReadings] = useState<Record<string, Reading>>({})
  const generation = useRef(0)
  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0]
  const position = accounts.indexOf(selected)

  function readingFor(account: TelecomAccount): Reading | null {
    const snapshot = dashboardSnapshot(account, settings.cache, settings.refreshInterval)
    const direct = readings[account.id]
    if (account.deleting) return { data: null, stale: false, error: "账号已停用，请点击卡片继续删除" }
    if (!direct?.data) return snapshot ?? direct ?? null
    if (snapshot && compareReadings(snapshot.data, direct.data) > 0) return snapshot
    return dashboardReading(direct.data, settings.cache, settings.refreshInterval, direct.stale)
  }

  function onPageChanged(id: string | number | null) {
    if (typeof id === "string" && id !== selected?.id && accounts.some((a) => a.id === id)) setSelectedId(id)
  }

  function syncAccounts() {
    const next = loadTelecomAccounts()
    generation.current++
    setReadings({})
    setAccounts(next)
    const added = next.find((a) => !accounts.some((existing) => existing.id === a.id))
    if (added || !next.some((a) => a.id === selectedId)) {
      setSelectedId(added?.id ?? "")
    }
  }

  function patchUi(patch: Partial<ChinaTelecomSettings>) {
    const latest = loadChinaTelecomSettings()
    const next: ChinaTelecomSettings = { ...latest, ...patch }
    try {
      saveChinaTelecomSettings(next)
    } catch (e) {
      void Dialog.alert({ title: "设置未保存", message: errToString(e) })
      return
    }
    setSettings(loadChinaTelecomSettings())
    reloadWidgetsSafely()
  }

  async function refreshNow(showResult = false) {
    if (busy) return
    setBusy(true)
    try {
      const currentAccounts = loadTelecomAccounts()
      if (!currentAccounts.length) {
        await Dialog.alert({
          title: "尚未添加账号",
          message: "请先点击「添加电信账号」配置手机号与服务密码。",
          buttonLabel: "知道了",
        })
        return
      }
      const currentSettings = loadChinaTelecomSettings()
      const { cache } = currentSettings
      const request = generation.current
      const summary = await refreshAllAccounts(currentAccounts, undefined, currentSettings)
      if (request !== generation.current) return
      const next: Record<string, Reading> = {}
      currentAccounts.forEach((account, i) => { next[account.id] = summary.results[i] })
      setReadings(next)
      reloadWidgetsSafely()
      const cacheOnly = cache.enabled && cache.mode === "cache_only"
      if (showResult || cacheOnly || summary.errors.length) {
        const title = cacheOnly ? "仅缓存 · 未联网" : summary.okCount === 0 ? "网络刷新失败"
          : summary.errors.length ? "刷新有提示" : "查询完成，已请求重载"
        const counts = `联网成功 ${summary.okCount}，缓存 ${summary.cachedCount}，过期或兜底 ${summary.staleCount}，失败 ${summary.failedCount}`
        await Dialog.alert({
          title,
          message: [counts, ...summary.snapshots, ...summary.errors].join("\n"),
          buttonLabel: "知道了",
        })
      }
    } catch (e) {
      try {
        await Dialog?.alert?.({
          title: "刷新异常",
          message: errToString(e),
          buttonLabel: "知道了",
        })
      } catch {}
    } finally {
      setBusy(false)
    }
  }

  async function handlePreviewWidget(family: (typeof PREVIEW_SIZES)[number][1] = "systemSmall") {
    if (busy) return
    try {
      if (typeof Widget !== "undefined" && typeof Widget.preview === "function") {
        const options: Record<string, string> = {}
        const titles = accounts.map((account, i) => `${i + 1} · ${account.name.trim() || maskMobile(account.mobile)}`)
        titles.forEach((title, i) => { options[title] = String(i + 1) })
        await Widget.preview({
          family,
          parameters: selected ? { options, default: titles[position] } : undefined,
        })
        return
      }
      await Dialog?.alert?.({
        title: "无法预览",
        message: "当前 Scripting 版本不支持小组件预览。",
        buttonLabel: "知道了",
      })
    } catch (e) {
      try {
        await Dialog?.alert?.({
          title: "预览小组件失败",
          message: errToString(e),
          buttonLabel: "知道了",
        })
      } catch {}
    }
  }

  const cacheSummary = !settings.cache.enabled
    ? "已关闭"
    : settings.cache.mode === "network_only"
      ? "仅网络"
      : settings.cache.mode === "cache_only"
        ? "仅缓存"
        : `自动 · ${formatDuration(computeEffectiveTtlMinutes(settings.cache, settings.refreshInterval))}`

  const accountHeader = (
    <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
      <Text font={13} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.8}>
        {`${accounts.length} 个电信账号  ·  v${scriptVersion}`}
      </Text>
      <Spacer />
      {selected ? (
        <NavigationLink destination={<AccountEditPage onChanged={syncAccounts} />}>
          <Image systemName="plus" font={17} foregroundStyle={BLUE} frame={{ width: 36, height: 36 }} background={<Capsule fill={WIDGET_BG} />} />
        </NavigationLink>
      ) : null}
    </HStack>
  )

  const pageIndicator = accounts.length > 1 ? accountDots(accounts.length, position) : undefined

  return (
    <NavigationStack path={path}>
      <Form navigationTitle="中国电信" navigationBarTitleDisplayMode="inline"
        navigationDestination={
          <NavigationDestination>
            {(id: string) => {
              const account = accounts.find((item) => item.id === id)
              return account ? (
                <AccountEditPage key={id} account={account} onChanged={syncAccounts} onClose={() => path.setValue([])} />
              ) : <Text>账号已移除</Text>
            }}
          </NavigationDestination>
        }
        toolbar={{
          cancellationAction: <Button title="完成" systemImage="xmark" action={dismiss} />,
          primaryAction: (
            <Button title={busy ? "刷新中…" : "刷新"} systemImage="arrow.clockwise" disabled={busy} action={() => void refreshNow()} />
          ),
        }}
      >
        {selected ? (
          <Section header={accountHeader} footer={pageIndicator}>
            <VStack spacing={0} listRowInsets={0} listRowSeparator="hidden" frame={{ maxWidth: "infinity" }}
              listRowBackground={<RoundedRectangle cornerRadius={CARD_SHAPE.cornerRadius} fill="clear" />}>
              {/* 让系统滚动已铺好的整页，不依赖单个子视图替换时的转场。 */}
              <ScrollView axes="horizontal" scrollIndicator="hidden" scrollTargetBehavior="paging"
                scrollDisabled={accounts.length < 2} scrollBounceBehavior={{ behavior: "basedOnSize", axes: "horizontal" }}
                scrollPosition={{ value: selected.id, anchor: "center", onChanged: onPageChanged }}
                frame={{ maxWidth: "infinity" }} fixedSize={{ horizontal: false, vertical: true }} clipShape={CARD_SHAPE}>
                <HStack spacing={0} alignment="top" scrollTargetLayout>
                  {accounts.map((account) => {
                    const reading = readingFor(account)
                    return (
                      <Button key={account.id} buttonStyle="plain" contentShape="rect" action={() => path.setValue([account.id])}
                        containerRelativeFrame={{ axes: "horizontal", count: 1, span: 1, spacing: 0 }}>
                        <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }} contentShape="rect"
                          background={<RoundedRectangle cornerRadius={CARD_SHAPE.cornerRadius} fill={WIDGET_BG} />} clipShape={CARD_SHAPE}>
                          <VStack alignment="leading" spacing={7} foregroundStyle="white" padding={{ horizontal: 18, vertical: 16 }}
                            frame={{ maxWidth: "infinity", alignment: "leading" }} background={<AccountBackdrop />} contentShape="rect">
                            <HStack spacing={7}>
                              <TelecomLogo white size={23} />
                              <Text font={15} fontWeight="semibold" monospacedDigit>{maskMobile(account.mobile)}</Text>
                              <Spacer />
                            </HStack>
                            <Text font={12}>
                              {reading?.data?.fee.isArrear ? "账户余额（欠费）" : "剩余话费（元）"}{reading?.stale ? " · 旧快照" : ""}
                            </Text>
                            <Text font={37} fontWeight="bold" lineLimit={1} minScaleFactor={0.55} monospacedDigit>
                              {reading?.data ? `¥${reading.data.fee.balance}` : "—"}
                            </Text>
                          </VStack>
                          <VStack padding={{ horizontal: 18, vertical: 14 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
                            contentShape="rect">
                            <UsagePanel reading={reading} remaining={settings.showRemainRatio}
                              localOnly={settings.cache.enabled && settings.cache.mode === "cache_only"} />
                          </VStack>
                        </VStack>
                      </Button>
                    )
                  })}
                </HStack>
              </ScrollView>
            </VStack>
          </Section>
        ) : (
          <Section header={accountHeader}>
            <BlueHeader title="中国电信" detail="添加账号后即可查看话费、流量和语音余量" />
            <NavigationLink destination={<AccountEditPage onChanged={syncAccounts} />}>
              <SettingIconRow icon="plus.circle.fill" title="添加电信账号" fgColor={BLUE} bgColor={ICON_BG.blue} />
            </NavigationLink>
          </Section>
        )}
        <Section header={<Text>桌面小组件</Text>}>
          <Button buttonStyle="plain" listRowInsets={0} contentShape={{ kind: "interaction", shape: "rect" }} disabled={busy}
            action={() => void handlePreviewWidget()}
            contextMenu={busy ? undefined : {
              menuItems: (
                <Group>
                  {PREVIEW_SIZES.map(([label, family]) => (
                    <Button key={family} title={label} action={() => void handlePreviewWidget(family)} />
                  ))}
                </Group>
              ),
            }}>
            <WidgetSettingLabel kind="preview" title="预览桌面小组件" disabled={busy} />
          </Button>
          <Menu listRowInsets={0} contentShape={{ kind: "interaction", shape: "rect" }} disabled={busy}
            label={<WidgetSettingLabel kind="interval" title="刷新间隔" interval={settings.refreshInterval} disabled={busy} />}>
            {REFRESH_OPTIONS.map((opt) => (
              <Button key={String(opt.value)} title={`${opt.value / 60}小时`}
                systemImage={settings.refreshInterval === opt.value ? "checkmark" : undefined}
                action={() => {
                  if (!busy && settings.refreshInterval !== opt.value) patchUi({ refreshInterval: opt.value })
                }} />
            ))}
          </Menu>
          <Button buttonStyle="plain" listRowInsets={0} contentShape={{ kind: "interaction", shape: "rect" }} disabled={busy} action={() => void refreshNow(true)}>
            <WidgetSettingLabel kind="refresh" title={busy ? "正在刷新桌面小组件…" : "立即刷新桌面小组件"} disabled={busy} />
          </Button>
        </Section>
        <Section>
          <HStack spacing={6}>
            <SettingControlLabel icon="chart.pie.fill" title="显示方式" fgColor={INDIGO} bgColor={ICON_BG.indigo} />
            <Spacer minLength={0} />
            <Picker title="显示方式" value={settings.showRemainRatio ? "remaining" : "used"} pickerStyle="segmented"
              onChanged={(v: string) => patchUi({ showRemainRatio: v === "remaining" })}>
              <Text tag="remaining">剩余</Text>
              <Text tag="used">已用</Text>
            </Picker>
          </HStack>
          <NavigationLink destination={<AdvancedSettingsPage onChanged={(next) => { setSettings(next); syncAccounts() }} />}>
            <SettingIconRow icon="slider.horizontal.3" title="缓存与高级" trailing={cacheSummary} fgColor={GREEN} bgColor={ICON_BG.green} />
          </NavigationLink>
        </Section>
      </Form>
    </NavigationStack>
  )
}

async function main() {
  try {
    const fullscreen = readFullscreenPref(true)
    await Navigation.present({
      element: <SettingsView />,
      ...(fullscreen ? { modalPresentationStyle: "fullScreen" } : {}),
    })
    Script.exit()
  } catch (e) {
    try {
      await Dialog?.alert?.({
        title: "脚本运行异常",
        message: errToString(e),
        buttonLabel: "知道了",
      })
    } catch {}
    Script.exit()
  }
}

main()
