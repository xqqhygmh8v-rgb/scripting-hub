// index.tsx — 中国电信多账号管理与设置页

import {
  Button,
  Capsule,
  Form,
  HStack,
  Image,
  Navigation,
  NavigationLink,
  NavigationStack,
  Picker,
  RoundedRectangle,
  Script,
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
  saveChinaTelecomSettings,
  saveFullscreenPref,
  upsertTelecomAccount,
  type CacheConfig,
  type CacheMode,
  type ChinaTelecomSettings,
  type TelecomAccount,
} from "./settings"

import { errToString, formatDuration } from "./storage"
import {
  clearAccountCache,
  clearAllTelecomCache,
  loadAccountCarrierData,
  maskMobile,
  refreshAllAccounts,
} from "./telecomApi"
import { BLUE, FG, GREEN, INDIGO, ORANGE, PILL_BG, RED, SUB, TelecomLogo, type DC } from "./theme"

declare const Dialog: any

const ICON_BG = {
  blue: { light: "rgba(0, 122, 255, 0.12)", dark: "rgba(10, 132, 255, 0.22)" },
  green: { light: "rgba(52, 199, 89, 0.13)", dark: "rgba(48, 209, 88, 0.22)" },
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
  showChevron?: boolean
}) {
  return (
    <HStack alignment="center" spacing={12} padding={{ vertical: 2 }}>
      <ZStack
        alignment="center"
        frame={{ width: 32, height: 32 }}
        background={<RoundedRectangle cornerRadius={8.5} fill={props.bgColor} />}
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
      {props.showChevron ? (
        <Image systemName="chevron.right" font={11} fontWeight="semibold" foregroundStyle={SUB} />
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
        background={<RoundedRectangle cornerRadius={7.5} fill={props.bgColor} />}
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

function AccountEditPage(props: {
  account?: TelecomAccount
  onChanged: () => void
}) {
  const dismiss = Navigation.useDismiss()
  const isEdit = !!props.account
  const aliveRef = useRef(true)

  const [mobile, setMobile] = useState<string>(props.account?.mobile ?? "")
  const [password, setPassword] = useState<string>(props.account?.password ?? "")
  const [name, setName] = useState<string>(props.account?.name ?? "")
  const [deviceID, setDeviceID] = useState<string>(props.account?.deviceID ?? "")
  const [showPwd, setShowPwd] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)
  const [err, setErr] = useState<string>("")

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  async function handleSave() {
    if (saving) return
    const m = mobile.trim()
    const p = password.trim()
    const n = name.trim()
    const d = deviceID.trim()

    if (!m || !p) {
      setErr("手机号和服务密码不能为空")
      return
    }

    const dup = loadTelecomAccounts().find((a) => a.mobile === m && a.id !== props.account?.id)
    if (dup) {
      setErr("该手机号已存在，请直接编辑原账号")
      return
    }

    setSaving(true)
    setErr("")
    try {
      const { account, credentialChanged } = upsertTelecomAccount({
        id: props.account?.id,
        mobile: m,
        password: p,
        name: n,
        deviceID: d,
      })
      if (credentialChanged) {
        clearAccountCache(account.id, true)
      }
      props.onChanged()

      const res = await loadAccountCarrierData(account, { forceRefresh: true })
      reloadWidgetsSafely()
      if (!aliveRef.current) return

      if (res.data) {
        dismiss()
      } else {
        setErr(res.error || "账号已保存，但登录或查询失败，请核对手机号与服务密码")
      }
    } catch (e) {
      if (aliveRef.current) setErr(errToString(e))
    } finally {
      if (aliveRef.current) setSaving(false)
    }
  }

  async function handleDelete() {
    if (!props.account || saving) return
    try {
      const ok = await Dialog?.confirm?.({
        title: "删除电信账号",
        message: `确认删除账号 ${maskMobile(props.account.mobile)} 吗？将同时清除该账号在 Keychain 中的密码与本地缓存。`,
        confirmLabel: "删除",
        cancelLabel: "取消",
      })
      if (!ok || !aliveRef.current) return
    } catch {}
    clearAccountCache(props.account.id, true)
    removeTelecomAccount(props.account.id)
    props.onChanged()
    reloadWidgetsSafely()
    if (aliveRef.current) dismiss()
  }

  return (
    <Form navigationTitle={isEdit ? "编辑电信账号" : "添加电信账号"} navigationBarTitleDisplayMode="inline">
      <Section
        header={<Text>登录凭据</Text>}
        footer={
          <Text font="caption2" foregroundStyle="secondaryLabel">
            服务密码与登录凭证加密保存在系统 Keychain（当前脚本独立沙盒），仅用于直连中国电信官方查询接口。
          </Text>
        }
      >
        <LabeledInputRow label="手机号码" value={mobile} prompt="请输入中国电信手机号码" onChanged={setMobile} />
        <LabeledInputRow
          label="服务密码"
          value={password}
          prompt="请输入服务密码"
          secure={!showPwd}
          onToggleSecure={() => setShowPwd((v) => !v)}
          onChanged={setPassword}
        />
        <LabeledInputRow label="备注名称" value={name} prompt="选填，如：主号 / 副卡" onChanged={setName} />
        <LabeledInputRow label="设备 ID" value={deviceID} prompt="选填，留空自动生成" onChanged={setDeviceID} />
      </Section>

      <Section>
        {err ? <StatusNotice text={err} icon="exclamationmark.circle.fill" color={RED} /> : null}
        <Button
          title={saving ? "验证并刷新中…" : "保存并测试连接"}
          systemImage="checkmark.circle.fill"
          disabled={saving}
          action={handleSave}
        />
        {isEdit ? (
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
        ) : null}
      </Section>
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

  function patchCache(patch: Partial<CacheConfig>) {
    const latest = loadChinaTelecomSettings()
    const merged = normalizeCacheConfig({ ...cache, ...patch }, latest.refreshInterval)
    setCache(merged)
    const next: ChinaTelecomSettings = { ...latest, cache: merged }
    saveChinaTelecomSettings(next)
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
        if (!ok) return
      } catch {}
    }
    clearAllTelecomCache(includeAuth)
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
      <Section
        header={
          <HStack frame={{ maxWidth: "infinity" }}>
            <Text>缓存策略</Text>
            <Spacer />
            <ZStack alignment="center" background={<Capsule fill={PILL_BG} />} fixedSize>
              <Text font={11} fontWeight="semibold" monospacedDigit foregroundStyle={SUB} padding={{ horizontal: 8, vertical: 2 }}>
                {cache.enabled ? `TTL ${formatDuration(ttlActualMinutes)}` : "已关闭"}
              </Text>
            </ZStack>
          </HStack>
        }
        footer={
          <Text font="caption2" foregroundStyle="secondaryLabel">
            {cache.enabled
              ? `当前缓存有效期 ${formatDuration(ttlActualMinutes)}，失败兜底 ${
                  cache.allowStaleOnError ? formatDuration(cache.maxStaleMinutes) : "关闭"
                }。各账号缓存与登录凭证已按账号独立隔离，不会互相覆盖。`
              : "已关闭本地缓存，每次刷新均会直接请求中国电信接口。"}
          </Text>
        }
      >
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
                {STALE_OPTIONS.map((opt) => (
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
            setFullscreen(v)
            saveFullscreenPref(v)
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

function SettingsView() {
  const dismiss = Navigation.useDismiss()
  const scriptVersion = readScriptVersion()
  const [settings, setSettings] = useState<ChinaTelecomSettings>(() => loadChinaTelecomSettings())
  const [accounts, setAccounts] = useState<TelecomAccount[]>(() => loadTelecomAccounts())
  const [busy, setBusy] = useState<boolean>(false)

  function syncAccounts() {
    setAccounts(loadTelecomAccounts())
  }

  function patchUi(patch: Partial<ChinaTelecomSettings>) {
    const latest = loadChinaTelecomSettings()
    const next: ChinaTelecomSettings = { ...latest, ...patch }
    setSettings(next)
    saveChinaTelecomSettings(next)
    reloadWidgetsSafely()
  }

  async function refreshNow() {
    if (busy) return
    const currentAccounts = loadTelecomAccounts()
    if (!currentAccounts.length) {
      try {
        await Dialog?.alert?.({
          title: "尚未添加账号",
          message: "请先点击「添加电信账号」配置手机号与服务密码。",
          buttonLabel: "知道了",
        })
      } catch {}
      return
    }
    setBusy(true)
    try {
      const summary = await refreshAllAccounts()
      reloadWidgetsSafely()
      if (summary.errors.length > 0) {
        await Dialog?.alert?.({
          title: summary.okCount > 0 ? "部分账号刷新异常" : "刷新失败",
          message: summary.errors.join("\n"),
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

  async function handlePreviewWidget() {
    try {
      if (typeof Widget !== "undefined" && typeof Widget.preview === "function") {
        await Widget.preview({ family: "systemMedium" })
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

  async function handleReloadWidgets() {
    if (busy) return
    const currentAccounts = loadTelecomAccounts()
    if (!currentAccounts.length) {
      reloadWidgetsSafely()
      try {
        await Dialog?.alert?.({
          title: "尚未添加账号",
          message: "请先点击「添加电信账号」配置手机号与服务密码。",
          buttonLabel: "知道了",
        })
      } catch {}
      return
    }
    setBusy(true)
    try {
      const summary = await refreshAllAccounts()
      reloadWidgetsSafely()
      await Dialog?.alert?.({
        title: summary.errors.length === 0 ? "刷新完成" : summary.okCount > 0 ? "部分账号刷新完成" : "刷新失败",
        message:
          summary.errors.length === 0
            ? `已同步全部 ${summary.total} 个账号的最新余量至桌面小组件。`
            : `成功 ${summary.okCount}/${summary.total}：\n${summary.errors.join("\n")}`,
        buttonLabel: "好",
      })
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

  const cacheSummary = !settings.cache.enabled
    ? "已关闭"
    : settings.cache.mode === "network_only"
      ? "仅网络"
      : settings.cache.mode === "cache_only"
        ? "仅缓存"
        : `自动 · ${formatDuration(computeEffectiveTtlMinutes(settings.cache, settings.refreshInterval))}`

  return (
    <NavigationStack>
      <Form
        navigationTitle="中国电信"
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: <Button title="完成" systemImage="xmark" action={dismiss} />,
          primaryAction: (
            <Button
              title={busy ? "刷新中…" : "刷新"}
              systemImage="arrow.clockwise"
              disabled={busy}
              action={refreshNow}
            />
          ),
        }}
      >
        {/* 1. 账号与策略（置顶，支持多电信账号） */}
        <Section
          header={
            <HStack frame={{ maxWidth: "infinity" }}>
              <Text>账号与策略</Text>
              <Spacer />
              <ZStack alignment="center" background={<Capsule fill={PILL_BG} />} fixedSize>
                <Text font={11} fontWeight="semibold" monospacedDigit foregroundStyle={SUB} padding={{ horizontal: 8, vertical: 2 }}>
                  {`v${scriptVersion}`}
                </Text>
              </ZStack>
            </HStack>
          }
          footer={
            accounts.length > 0 ? (
              <Text font="caption2" foregroundStyle="secondaryLabel">
                桌面添加多个小组件时，长按小组件「编辑小组件 → 参数」填写序号（如 1、2）、手机号或备注名即可切换对应号码；留空默认显示第 1 个。
              </Text>
            ) : undefined
          }
        >
          {accounts.map((acc, idx) => (
            <HStack
              key={acc.id}
              trailingSwipeActions={{
                allowsFullSwipe: false,
                actions: [
                  <Button
                    title="删除"
                    role="destructive"
                    disabled={busy}
                    action={() => {
                      clearAccountCache(acc.id, true)
                      removeTelecomAccount(acc.id)
                      syncAccounts()
                      reloadWidgetsSafely()
                    }}
                  />,
                ],
              }}
            >
              <NavigationLink destination={<AccountEditPage account={acc} onChanged={syncAccounts} />}>
                <HStack alignment="center" spacing={10} padding={{ vertical: 3 }}>
                  <TelecomLogo size={19} />
                  <Text font={13} fontWeight="semibold" monospacedDigit foregroundStyle={SUB}>
                    {`${idx + 1}.`}
                  </Text>
                  <Text font={15} fontWeight="medium" monospacedDigit foregroundStyle={FG} lineLimit={1}>
                    {maskMobile(acc.mobile)}
                  </Text>
                  {acc.name ? (
                    <ZStack alignment="center" background={<Capsule fill={ICON_BG.blue} />} fixedSize>
                      <Text font={11} fontWeight="semibold" foregroundStyle={BLUE} padding={{ horizontal: 7, vertical: 1.5 }} lineLimit={1}>
                        {acc.name}
                      </Text>
                    </ZStack>
                  ) : null}
                  <Spacer />
                </HStack>
              </NavigationLink>
            </HStack>
          ))}

          <NavigationLink destination={<AccountEditPage onChanged={syncAccounts} />}>
            <SettingIconRow
              icon="plus.circle.fill"
              title="添加电信账号"
              subtitle={accounts.length > 0 ? `已配置 ${accounts.length} 个号码` : "配置中国电信手机号与服务密码"}
              fgColor={INDIGO}
              bgColor={ICON_BG.indigo}
            />
          </NavigationLink>

          <NavigationLink
            destination={
              <AdvancedSettingsPage onChanged={(next) => setSettings(next)} />
            }
          >
            <SettingIconRow
              icon="slider.horizontal.3"
              title="缓存与高级"
              subtitle="TTL、失败兜底与清理本地缓存"
              trailing={cacheSummary}
              fgColor={ORANGE}
              bgColor={ICON_BG.orange}
            />
          </NavigationLink>
        </Section>

        {/* 2. 桌面小组件 */}
        <Section header={<Text>桌面小组件</Text>}>
          <Button
            buttonStyle="plain"
            contentShape={{ kind: "interaction", shape: "rect" }}
            action={() => void handlePreviewWidget()}
          >
            <SettingIconRow
              icon="rectangle.on.rectangle.angled"
              title="预览桌面小组件"
              subtitle="实时查看小号、中号与大号效果"
              fgColor={BLUE}
              bgColor={ICON_BG.blue}
              showChevron
            />
          </Button>

          <Button
            buttonStyle="plain"
            contentShape={{ kind: "interaction", shape: "rect" }}
            disabled={busy}
            action={() => void handleReloadWidgets()}
          >
            <SettingIconRow
              icon="arrow.clockwise.circle.fill"
              title={busy ? "正在刷新全部账号…" : "立即刷新桌面小组件"}
              subtitle="并发拉取所有账号最新余量并同步到桌面"
              fgColor={GREEN}
              bgColor={ICON_BG.green}
            />
          </Button>
        </Section>

        {/* 3. 小组件外观 */}
        <Section header={<Text>小组件外观</Text>}>
          <Toggle
            value={settings.smallMiniBarUseTotalFlow}
            onChanged={(v: boolean) => patchUi({ smallMiniBarUseTotalFlow: v })}
          >
            <SettingControlLabel
              icon="square.grid.2x2.fill"
              title="小号合并总流量"
              subtitle="小号组件仅显示总流量与语音"
              fgColor={BLUE}
              bgColor={ICON_BG.blue}
            />
          </Toggle>

          <Toggle
            value={settings.mediumUseThreeCard}
            onChanged={(v: boolean) => patchUi({ mediumUseThreeCard: v })}
          >
            <SettingControlLabel
              icon="rectangle.split.2x1.fill"
              title="三卡简洁布局"
              subtitle="中 / 大号隐藏定向，合并为总流量"
              fgColor={INDIGO}
              bgColor={ICON_BG.indigo}
            />
          </Toggle>

          <Toggle
            value={settings.showRemainRatio}
            onChanged={(v: boolean) => patchUi({ showRemainRatio: v })}
          >
            <SettingControlLabel
              icon="chart.pie.fill"
              title="显示剩余比例"
              subtitle="开启按剩余展示，关闭按已用展示"
              fgColor={GREEN}
              bgColor={ICON_BG.green}
            />
          </Toggle>

          <Toggle
            value={settings.includeDirectionalInTotal}
            onChanged={(v: boolean) => patchUi({ includeDirectionalInTotal: v })}
          >
            <SettingControlLabel
              icon="sparkles"
              title="总流量含定向"
              subtitle="统计总流量时计入定向流量"
              fgColor={ORANGE}
              bgColor={ICON_BG.orange}
            />
          </Toggle>

          <Picker
            label={
              <SettingControlLabel
                icon="clock.fill"
                title="刷新间隔"
                fgColor={BLUE}
                bgColor={ICON_BG.blue}
              />
            }
            value={settings.refreshInterval}
            pickerStyle="menu"
            onChanged={(v: number) => patchUi({ refreshInterval: Number(v) || 180 })}
          >
            {REFRESH_OPTIONS.map((opt) => (
              <Text key={String(opt.value)} tag={opt.value as any}>
                {opt.label}
              </Text>
            ))}
          </Picker>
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
