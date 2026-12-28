// Strict 1:1 port of Flutter Yours Profile floating bottom sheets:
// - lib/redesign/pages/profile/profile_page/about_sheet.dart
// - lib/redesign/pages/profile/profile_page/restore_sheet.dart
// - lib/redesign/pages/profile/profile_page/server_backup_settings_sheet.dart
// Mounted at the root ZStack of index.tsx so the scrim covers sidebar / floating tab bar.

import {
  Button,
  DragGesture,
  FlowLayout,
  HStack,
  Image,
  Rectangle,
  RoundedRectangle,
  SecureField,
  Spacer,
  Text,
  TextField,
  VStack,
  ZStack,
  useEffect,
  useRef,
  useState,
  type Color,
  type VirtualNode,
} from "scripting"
import { t, type AppLocale } from "../l10n/index"
import type { ICloudBackupStatus } from "../runtime/scripting-adapters"
import { YoursBrandMark, YoursHoldButton } from "../ui/glass"
import type { YoursPalette } from "../ui/theme"
import {
  APP_VERSION,
  formatDataManagementDate,
  GITHUB_REPO_URL,
  OFFICIAL_WEBSITE_URL,
  PRIVACY_POLICY_URL,
  urlHostLabel,
} from "./profile-helpers"

export interface PickedBackupInfo {
  path: string
  name: string
  modifiedAtMs: number | null
  fromICloud: boolean
}

export interface RestoreOutcomeResult {
  safetyBackupName: string
}

export interface ServerDraft {
  baseUrl: string
  apiToken: string
}

export interface ServerTestResult {
  available: boolean
  eventCount: number
  protocolVersion?: number
  latestBackupAt?: string | null
  errorMessage?: string | null
}

function softSuccessBg(palette: YoursPalette): Color {
  return palette.brightness === "light" ? "rgba(63, 143, 91, 0.16)" : "rgba(95, 170, 115, 0.18)"
}

function hairlineColor(palette: YoursPalette): Color {
  return palette.brightness === "light" ? "rgba(230, 230, 233, 0.70)" : "rgba(56, 55, 71, 0.70)"
}

function CardBorderOverlay({
  radius,
  color,
  lineWidth = 1,
}: {
  radius: number
  color: Color
  lineWidth?: number
}) {
  return (
    <RoundedRectangle
      cornerRadius={radius}
      style="continuous"
      fill="clear"
      stroke={{ shapeStyle: color, strokeStyle: { lineWidth } }}
      allowsHitTesting={false}
    />
  )
}

function SheetActionButton({
  label,
  onPressed,
  primary = false,
  enabled = true,
  palette,
}: {
  label: string
  onPressed: () => void
  primary?: boolean
  enabled?: boolean
  palette: YoursPalette
}) {
  const fg: Color = primary ? "#FFFFFF" : palette.fg
  const bg: Color = primary ? palette.accent : palette.surface
  return (
    <Button
      action={() => {
        if (enabled) onPressed()
      }}
      buttonStyle="plain"
      disabled={!enabled}
      frame={{ maxWidth: "infinity" }}
      opacity={enabled ? 1 : 0.4}
    >
      <HStack
        padding={{ horizontal: 16 }}
        frame={{ maxWidth: "infinity", height: 50 }}
        background={bg}
        clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
        overlay={primary ? undefined : <CardBorderOverlay radius={16} color={palette.border} />}
      >
        <Spacer />
        <Text font={15} fontWeight="heavy" foregroundStyle={fg} lineLimit={1}>
          {label}
        </Text>
        <Spacer />
      </HStack>
    </Button>
  )
}

/** Floating bottom sheet shell matching Flutter YoursMorphSheet (no greedy ScrollView). */
function MorphSheetShell({
  locked = false,
  isLandscapeTablet = false,
  palette,
  onDismiss,
  children,
}: {
  locked?: boolean
  isLandscapeTablet?: boolean
  palette: YoursPalette
  onDismiss: () => void
  children: VirtualNode | VirtualNode[]
}) {
  return (
    <ZStack alignment="bottom" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Rectangle
        fill="rgba(0, 0, 0, 0.34)"
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        onTapGesture={() => {
          if (!locked) onDismiss()
        }}
      />
      <VStack
        alignment="center"
        spacing={0}
        padding={{ leading: 8, trailing: 8, bottom: 8 }}
        frame={{ maxWidth: isLandscapeTablet ? 520 : "infinity" }}
      >
        <VStack
          alignment="leading"
          spacing={0}
          padding={{ leading: 20, trailing: 20, top: 10, bottom: 22 }}
          frame={{ maxWidth: "infinity" }}
          background={palette.elevated}
          clipShape={{ type: "rect", cornerRadius: 28, style: "continuous" }}
          overlay={<CardBorderOverlay radius={28} color={palette.border} />}
          shadow={{ color: "rgba(0, 0, 0, 0.22)", radius: 24, y: 12 }}
        >
          <HStack
            frame={{ maxWidth: "infinity" }}
            padding={{ bottom: 14 }}
            background="rgba(0, 0, 0, 0.001)"
            gesture={DragGesture({ minDistance: 8 }).onEnded((val) => {
              if (!locked && val.translation.height > 44) {
                onDismiss()
              }
            })}
          >
            <Spacer />
            <RoundedRectangle
              cornerRadius={3}
              fill={palette.border}
              frame={{ width: 38, height: 5 }}
            />
            <Spacer />
          </HStack>
          {children}
        </VStack>
      </VStack>
    </ZStack>
  )
}

function AboutRow({
  icon,
  title,
  value,
  failed,
  palette,
  onTap,
}: {
  icon: string
  title: string
  value: string | null
  failed: boolean
  palette: YoursPalette
  onTap: () => void
}) {
  const valueColor: Color = failed ? palette.danger : palette.muted
  return (
    <Button action={onTap} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
      <HStack
        spacing={12}
        padding={{ horizontal: 16, vertical: 8 }}
        frame={{ maxWidth: "infinity", minHeight: 56 }}
        background="rgba(0, 0, 0, 0.001)"
      >
        <Image systemName={icon} font={17} foregroundStyle={palette.muted} frame={{ width: 20 }} />
        <Text font={15} fontWeight="bold" foregroundStyle={palette.fg} lineLimit={1}>
          {title}
        </Text>
        <Spacer />
        {value ? (
          <Text font={13} foregroundStyle={valueColor} lineLimit={1}>
            {value}
          </Text>
        ) : null}
        <Image systemName="arrow.up.right.square" font={15} foregroundStyle={palette.subtle} />
      </HStack>
    </Button>
  )
}

export function ProfileAboutSheet({
  locale,
  palette,
  isLandscapeTablet = false,
  onDismiss,
}: {
  locale: AppLocale
  palette: YoursPalette
  isLandscapeTablet?: boolean
  onDismiss: () => void
}) {
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const failTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (failTimerRef.current) clearTimeout(failTimerRef.current)
    }
  }, [])

  async function openUrl(key: string, url: string) {
    let ok = false
    try {
      ok = await Safari.openURL(url)
    } catch {
      ok = false
    }
    if (!ok) {
      if (failTimerRef.current) clearTimeout(failTimerRef.current)
      setFailedKey(key)
      failTimerRef.current = setTimeout(() => setFailedKey(null), 2000)
    }
  }

  const dividerColor = hairlineColor(palette)
  return (
    <MorphSheetShell
      isLandscapeTablet={isLandscapeTablet}
      palette={palette}
      onDismiss={onDismiss}
    >
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity" }}>
        <HStack spacing={14} padding={{ top: 4, bottom: 18 }} frame={{ maxWidth: "infinity" }}>
          <YoursBrandMark size={58} palette={palette} />
          <VStack alignment="leading" spacing={3}>
            <Text font={22} fontWeight="heavy" foregroundStyle={palette.fg}>
              {t(locale, "aboutBrandTitle")}
            </Text>
            <Text font={13} foregroundStyle={palette.muted}>
              {t(locale, "aboutVersionLine", { version: APP_VERSION })}
            </Text>
          </VStack>
          <Spacer />
        </HStack>

        <VStack
          alignment="leading"
          spacing={0}
          frame={{ maxWidth: "infinity" }}
          background={palette.panel}
          clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}
          overlay={<CardBorderOverlay radius={24} color={palette.border} />}
        >
          <AboutRow
            icon="globe"
            title={t(locale, "aboutWebsiteTitle")}
            value={
              failedKey === "web"
                ? t(locale, "aboutLinkOpenFailed")
                : urlHostLabel(OFFICIAL_WEBSITE_URL)
            }
            failed={failedKey === "web"}
            palette={palette}
            onTap={() => void openUrl("web", OFFICIAL_WEBSITE_URL)}
          />
          <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
          <AboutRow
            icon="checkmark.shield"
            title={t(locale, "privacyPolicy")}
            value={failedKey === "privacy" ? t(locale, "aboutLinkOpenFailed") : null}
            failed={failedKey === "privacy"}
            palette={palette}
            onTap={() => void openUrl("privacy", PRIVACY_POLICY_URL)}
          />
          <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
          <AboutRow
            icon="chevron.left.forwardslash.chevron.right"
            title={t(locale, "aboutGithubTitle")}
            value={
              failedKey === "github"
                ? t(locale, "aboutLinkOpenFailed")
                : urlHostLabel(GITHUB_REPO_URL)
            }
            failed={failedKey === "github"}
            palette={palette}
            onTap={() => void openUrl("github", GITHUB_REPO_URL)}
          />
        </VStack>
      </VStack>
    </MorphSheetShell>
  )
}

function RestoreOptionTile({
  icon,
  title,
  subtitle,
  enabled,
  palette,
  onTap,
}: {
  icon: string
  title: string
  subtitle: string
  enabled: boolean
  palette: YoursPalette
  onTap: () => void
}) {
  return (
    <Button
      action={() => {
        if (enabled) onTap()
      }}
      buttonStyle="plain"
      disabled={!enabled}
      frame={{ maxWidth: "infinity" }}
      opacity={enabled ? 1 : 0.45}
    >
      <HStack
        spacing={12}
        padding={{ horizontal: 16, vertical: 10 }}
        frame={{ maxWidth: "infinity", minHeight: 66 }}
        background={palette.surface}
        clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
        overlay={<CardBorderOverlay radius={18} color={palette.border} />}
      >
        <Image systemName={icon} font={20} foregroundStyle={palette.accent} frame={{ width: 24 }} />
        <VStack alignment="leading" spacing={2}>
          <Text font={15} fontWeight="heavy" foregroundStyle={palette.fg} lineLimit={1}>
            {title}
          </Text>
          <Text font={12} foregroundStyle={palette.muted} lineLimit={2}>
            {subtitle}
          </Text>
        </VStack>
        <Spacer />
        <Image systemName="chevron.right" font={14} fontWeight="semibold" foregroundStyle={palette.subtle} />
      </HStack>
    </Button>
  )
}

export function ProfileRestoreSheet({
  iCloudStatus,
  latestICloudExportedAt,
  locale,
  palette,
  isLandscapeTablet = false,
  onPickFile,
  onPickICloud,
  onRestoreFile,
  onDismiss,
}: {
  iCloudStatus: ICloudBackupStatus
  latestICloudExportedAt: string | null
  locale: AppLocale
  palette: YoursPalette
  isLandscapeTablet?: boolean
  onPickFile: () => Promise<PickedBackupInfo | null>
  onPickICloud: () => Promise<PickedBackupInfo | null>
  onRestoreFile: (picked: PickedBackupInfo) => Promise<RestoreOutcomeResult>
  onDismiss: () => void
}) {
  const [stage, setStage] = useState<"source" | "confirm" | "done">("source")
  const [picked, setPicked] = useState<PickedBackupInfo | null>(null)
  const [picking, setPicking] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [safetyName, setSafetyName] = useState("")

  async function pickSource(fromICloud: boolean) {
    if (picking || restoring) return
    setPicking(true)
    setErrorMsg(null)
    try {
      const info = fromICloud ? await onPickICloud() : await onPickFile()
      if (!info) {
        setPicking(false)
        return
      }
      setPicked(info)
      setStage("confirm")
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setPicking(false)
    }
  }

  async function executeRestore() {
    if (!picked || restoring) return
    setRestoring(true)
    setErrorMsg(null)
    try {
      const res = await onRestoreFile(picked)
      setSafetyName(res.safetyBackupName)
      setStage("done")
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setRestoring(false)
    }
  }

  const iCloudOk = iCloudStatus.available
  const iCloudSubtitle = iCloudOk
    ? latestICloudExportedAt
      ? t(locale, "restoreSourceICloudRecent", {
          time: formatDataManagementDate(latestICloudExportedAt),
        })
      : t(locale, "restoreSourceICloudPick")
    : iCloudStatus.state === "signedOut"
      ? t(locale, "dataICloudSignedOut")
      : t(locale, "dataICloudUnavailable")

  const metaParts: string[] = []
  if (picked?.name) metaParts.push(picked.name)
  if (picked?.modifiedAtMs) metaParts.push(formatDataManagementDate(picked.modifiedAtMs))
  if (picked?.fromICloud) metaParts.push(t(locale, "restoreSourceICloud"))

  return (
    <MorphSheetShell
      locked={restoring}
      isLandscapeTablet={isLandscapeTablet}
      palette={palette}
      onDismiss={onDismiss}
    >
      {stage === "source" ? (
        <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity" }}>
          <Text font={24} fontWeight="heavy" foregroundStyle={palette.fg}>
            {t(locale, "restoreSourceTitle")}
          </Text>
          <VStack frame={{ height: 14 }} />
          <RestoreOptionTile
            icon="doc"
            title={t(locale, "restoreSourceFile")}
            subtitle={t(locale, "restoreSourceFileSub")}
            enabled={!picking}
            palette={palette}
            onTap={() => void pickSource(false)}
          />
          <VStack frame={{ height: 10 }} />
          <RestoreOptionTile
            icon="icloud"
            title={t(locale, "restoreSourceICloud")}
            subtitle={iCloudSubtitle}
            enabled={!picking && iCloudOk}
            palette={palette}
            onTap={() => void pickSource(true)}
          />
          {errorMsg ? (
            <Text
              font={13}
              fontWeight="bold"
              foregroundStyle={palette.danger}
              padding={{ top: 10 }}
            >
              {errorMsg}
            </Text>
          ) : null}
        </VStack>
      ) : stage === "confirm" ? (
        <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity" }}>
          <Text font={24} fontWeight="heavy" foregroundStyle={palette.fg}>
            {t(locale, "restoreConfirmTitle")}
          </Text>
          <VStack frame={{ height: 14 }} />
          <HStack
            spacing={12}
            padding={{ horizontal: 16, vertical: 14 }}
            frame={{ maxWidth: "infinity" }}
            background={palette.surface}
            clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
            overlay={<CardBorderOverlay radius={18} color={palette.border} />}
          >
            <Image systemName="archivebox" font={20} foregroundStyle={palette.accent} />
            <VStack alignment="leading" spacing={2}>
              <Text font={15} fontWeight="heavy" foregroundStyle={palette.fg}>
                {t(locale, "restoreDefaultLabel")}
              </Text>
              {metaParts.length > 0 ? (
                <Text font={13} foregroundStyle={palette.muted} lineLimit={2}>
                  {metaParts.join(" · ")}
                </Text>
              ) : null}
            </VStack>
            <Spacer />
          </HStack>
          <Text
            font={14}
            foregroundStyle={palette.muted}
            lineSpacing={4}
            padding={{ top: 12 }}
          >
            {t(locale, "restoreConfirmWarn")}
          </Text>
          {errorMsg ? (
            <Text
              font={13}
              fontWeight="bold"
              foregroundStyle={palette.danger}
              padding={{ top: 10 }}
            >
              {errorMsg}
            </Text>
          ) : null}
          <VStack frame={{ height: 18 }} />
          <YoursHoldButton
            title={restoring ? t(locale, "restoreInProgress") : t(locale, "restoreHoldAction")}
            holdHint={t(locale, "restoreHoldAction")}
            durationMs={1300}
            danger={true}
            expand={true}
            locale={locale}
            palette={palette}
            onConfirm={() => void executeRestore()}
          />
        </VStack>
      ) : (
        <VStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
          <VStack frame={{ height: 8 }} />
          <ZStack
            frame={{ width: 58, height: 58 }}
            background={softSuccessBg(palette)}
            clipShape="circle"
          >
            <Image
              systemName="checkmark"
              font={26}
              fontWeight="bold"
              foregroundStyle={palette.success}
            />
          </ZStack>
          <VStack frame={{ height: 12 }} />
          <Text font={20} fontWeight="heavy" foregroundStyle={palette.fg}>
            {t(locale, "restoreDoneTitle")}
          </Text>
          {safetyName ? (
            <Text
              font={13}
              foregroundStyle={palette.muted}
              multilineTextAlignment="center"
              padding={{ top: 6 }}
            >
              {t(locale, "restoreDoneSafety", { name: safetyName })}
            </Text>
          ) : null}
          <VStack frame={{ height: 22 }} />
          <SheetActionButton
            label={t(locale, "restoreDoneOk")}
            primary={true}
            palette={palette}
            onPressed={onDismiss}
          />
        </VStack>
      )}
    </MorphSheetShell>
  )
}

export function ProfileServerSettingsSheet({
  initialUrl,
  initialToken,
  locale,
  palette,
  isLandscapeTablet = false,
  onTestConnection,
  onCopyDiagnostics,
  onSave,
  onDismiss,
}: {
  initialUrl: string
  initialToken: string
  locale: AppLocale
  palette: YoursPalette
  isLandscapeTablet?: boolean
  onTestConnection: (draft: ServerDraft) => Promise<ServerTestResult>
  onCopyDiagnostics: (draft: ServerDraft) => Promise<void>
  onSave: (draft: ServerDraft, tested: ServerTestResult | null) => Promise<void>
  onDismiss: () => void
}) {
  const [url, setUrl] = useState(initialUrl)
  const [token, setToken] = useState(initialToken)
  const [obscureToken, setObscureToken] = useState(true)
  const [urlFocused, setUrlFocused] = useState(false)
  const [keyFocused, setKeyFocused] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testedOk, setTestedOk] = useState(false)
  const [testedFailed, setTestedFailed] = useState(false)
  const [testedResult, setTestedResult] = useState<ServerTestResult | null>(null)
  const [copied, setCopied] = useState(false)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
    }
  }, [])

  const initiallyConfigured = initialUrl.trim().length > 0
  const hasUrl = url.trim().length > 0

  function resetTestState() {
    setTestedOk(false)
    setTestedFailed(false)
    setTestedResult(null)
  }

  async function handleTest() {
    if (!hasUrl || testing) return
    setTesting(true)
    resetTestState()
    try {
      const res = await onTestConnection({ baseUrl: url.trim(), apiToken: token.trim() })
      setTestedOk(res.available)
      setTestedFailed(!res.available)
      setTestedResult(res.available ? res : null)
    } catch {
      setTestedOk(false)
      setTestedFailed(true)
      setTestedResult(null)
    } finally {
      setTesting(false)
    }
  }

  async function handleCopyDiag() {
    await onCopyDiagnostics({ baseUrl: url.trim(), apiToken: token.trim() })
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
    setCopied(true)
    copiedTimerRef.current = setTimeout(() => setCopied(false), 1500)
  }

  async function handleSave() {
    await onSave({ baseUrl: url.trim(), apiToken: token.trim() }, testedResult)
    onDismiss()
  }

  async function handleClear() {
    await onSave({ baseUrl: "", apiToken: "" }, null)
    onDismiss()
  }

  const dotColor: Color = testing
    ? palette.subtle
    : testedOk
      ? palette.success
      : palette.danger

  return (
    <MorphSheetShell
      isLandscapeTablet={isLandscapeTablet}
      palette={palette}
      onDismiss={onDismiss}
    >
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity" }}>
        <Text font={24} fontWeight="heavy" foregroundStyle={palette.fg}>
          {t(locale, "serverSync")}
        </Text>

        <VStack frame={{ height: 16 }} />
        <Text font={12} fontWeight="heavy" foregroundStyle={palette.muted}>
          {t(locale, "serverFieldUrl")}
        </Text>
        <VStack frame={{ height: 8 }} />
        <HStack
          padding={{ horizontal: 14, vertical: 12 }}
          frame={{ maxWidth: "infinity" }}
          background={palette.surface}
          clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
          overlay={
            <CardBorderOverlay
              radius={16}
              color={urlFocused ? palette.accent : palette.border}
              lineWidth={urlFocused ? 1.5 : 1}
            />
          }
        >
          <TextField
            title={t(locale, "serverFieldUrl")}
            prompt="https://backup.example.com"
            value={url}
            onChanged={(v) => {
              setUrl(v)
              resetTestState()
            }}
            autofocus={!initiallyConfigured}
            onFocus={() => setUrlFocused(true)}
            onBlur={() => setUrlFocused(false)}
            font={15}
            foregroundStyle={palette.fg}
            tint={palette.accent}
          />
        </HStack>

        <VStack frame={{ height: 18 }} />
        <HStack spacing={5}>
          <Text font={12} fontWeight="heavy" foregroundStyle={palette.muted}>
            {t(locale, "serverFieldApiKey")}
          </Text>
          <Text font={12} fontWeight="bold" foregroundStyle={palette.subtle}>
            {t(locale, "serverFieldOptional")}
          </Text>
          <Spacer />
        </HStack>
        <VStack frame={{ height: 8 }} />
        <HStack
          spacing={8}
          padding={{ leading: 14, trailing: 10, vertical: 10 }}
          frame={{ maxWidth: "infinity" }}
          background={palette.surface}
          clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
          overlay={
            <CardBorderOverlay
              radius={16}
              color={keyFocused ? palette.accent : palette.border}
              lineWidth={keyFocused ? 1.5 : 1}
            />
          }
        >
          {obscureToken ? (
            <SecureField
              title={t(locale, "serverFieldApiKey")}
              prompt={t(locale, "serverFieldApiKeyHint")}
              value={token}
              onChanged={(v) => {
                setToken(v)
                resetTestState()
              }}
              onFocus={() => setKeyFocused(true)}
              onBlur={() => setKeyFocused(false)}
            />
          ) : (
            <TextField
              title={t(locale, "serverFieldApiKey")}
              prompt={t(locale, "serverFieldApiKeyHint")}
              value={token}
              onChanged={(v) => {
                setToken(v)
                resetTestState()
              }}
              onFocus={() => setKeyFocused(true)}
              onBlur={() => setKeyFocused(false)}
              font={15}
              foregroundStyle={palette.fg}
              tint={palette.accent}
            />
          )}
          <Spacer />
          <Button
            action={() => setObscureToken((prev) => !prev)}
            buttonStyle="plain"
            accessibilityLabel={
              obscureToken ? t(locale, "serverShowKeyTooltip") : t(locale, "serverHideKeyTooltip")
            }
          >
            <Image
              systemName={obscureToken ? "eye" : "eye.slash"}
              font={16}
              foregroundStyle={obscureToken ? palette.subtle : palette.accent}
              frame={{ width: 28, height: 28 }}
            />
          </Button>
        </HStack>

        <VStack frame={{ height: 16 }} />
        <HStack spacing={12} frame={{ maxWidth: "infinity" }}>
          <Button
            action={() => void handleTest()}
            buttonStyle="plain"
            disabled={!hasUrl || testing}
            opacity={hasUrl && !testing ? 1 : 0.45}
          >
            <HStack
              padding={{ horizontal: 16 }}
              frame={{ height: 42 }}
              background={palette.surface}
              clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
              overlay={<CardBorderOverlay radius={14} color={palette.border} />}
            >
              <Text font={14} fontWeight="heavy" foregroundStyle={palette.fg} lineLimit={1}>
                {t(locale, "serverTestBtn")}
              </Text>
            </HStack>
          </Button>

          {testing || testedOk || testedFailed ? (
            <FlowLayout spacing={7} horizontalSpacing={7} verticalSpacing={4}>
              <Rectangle fill={dotColor} frame={{ width: 8, height: 8 }} clipShape="circle" />
              {!testing ? (
                <Text font={13} fontWeight="bold" foregroundStyle={palette.muted} lineLimit={1}>
                  {testedOk
                    ? t(locale, "serverTestAvailable", {
                        count: testedResult?.eventCount ?? 0,
                      })
                    : t(locale, "serverTestFailed")}
                </Text>
              ) : null}
              {testedOk || testedFailed ? (
                <Button action={() => void handleCopyDiag()} buttonStyle="plain">
                  <Text font={13} fontWeight="heavy" foregroundStyle={palette.accent} lineLimit={1}>
                    {copied ? t(locale, "serverCopied") : t(locale, "serverCopyDiagnostics")}
                  </Text>
                </Button>
              ) : null}
            </FlowLayout>
          ) : null}
          <Spacer />
        </HStack>

        <VStack frame={{ height: 22 }} />
        <SheetActionButton
          label={t(locale, "commonSave")}
          primary={true}
          palette={palette}
          onPressed={() => void handleSave()}
        />

        {initiallyConfigured ? (
          <HStack padding={{ top: 10 }} frame={{ maxWidth: "infinity" }}>
            <Spacer />
            <Button action={() => void handleClear()} buttonStyle="plain">
              <Text font={15} fontWeight="heavy" foregroundStyle={palette.danger}>
                {t(locale, "serverClearBtn")}
              </Text>
            </Button>
            <Spacer />
          </HStack>
        ) : null}
      </VStack>
    </MorphSheetShell>
  )
}
