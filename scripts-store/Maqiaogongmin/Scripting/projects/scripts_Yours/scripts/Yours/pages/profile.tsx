// Strict 1:1 port of Flutter Yours Profile, Data Management, Skills & Settings:
// - lib/redesign/pages/profile/profile_page.dart
// - lib/redesign/design_system/yours_profile_cards.dart
// - lib/redesign/design_system/yours_list_group.dart
// - lib/redesign/pages/profile/profile_page/data_management_page.dart
// - lib/redesign/pages/profile/skills_page.dart
// - lib/redesign/pages/profile/settings_page.dart
// Zero hardcoded Chinese strings, solid surface cards (no glass on flat pages).

import {
  Button,
  FlowLayout,
  HStack,
  Image,
  ProgressView,
  Rectangle,
  RoundedRectangle,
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
import { PageScroll } from "../ui/page-scroll"
import type { ProfileSummary, VolumeRange } from "../data/models"
import { resolveLocale, t, uiText, type AppLocale, type LocaleSetting } from "../l10n/index"
import type { ICloudBackupStatus } from "../runtime/scripting-adapters"
import { PREF_KEYS, type ThemeModeSetting } from "../transfer/preferences"
import { YoursGlassTabs } from "../ui/glass"
import { YoursRollingNumber } from "../ui/rolling-number"
import { LAYOUT, type YoursPalette } from "../ui/theme"
import {
  APP_VERSION,
  buildSkillsFullPrompt,
  formatDataManagementDate,
  formatDataManagementHm,
  formatMonthDay,
  formatProfileSinceText,
  formatShortBackupTrailing,
  SKILLS_REPO_URL,
} from "./profile-helpers"
import type {
  PickedBackupInfo,
  RestoreOutcomeResult,
  ServerDraft,
  ServerTestResult,
} from "./profile-sheets"

export type ProfileSheetKind = "about" | "restore" | "serverSettings"
type ProfileSubView = "main" | "data" | "skills" | "settings" | "language"
type DataOp = "backup" | "icloud" | "vaultExport" | "vaultImport" | "serverSync" | null

export interface DataActionOutcome {
  id: number
  message: string
  tone: "success" | "muted" | "danger"
}

export interface ProfileDataActions {
  lastBackupAt: string | null
  lastICloudExportedAt: string | null
  lastVaultExportedAt: string | null
  iCloudStatus: ICloudBackupStatus
  pendingSyncCount: number
  serverUrl: string
  serverLatestBackupAt: string | null
  serverStatusError: string | null
  onBackupAndShare: () => Promise<{ message: string; tone: "success" | "muted" | "danger" }>
  onExportBackupToICloud: () => Promise<{ message: string; tone: "success" | "muted" | "danger" }>
  onPickBackupFile: () => Promise<PickedBackupInfo | null>
  onPickICloudBackup: () => Promise<PickedBackupInfo | null>
  onRestoreBackupFile: (picked: PickedBackupInfo) => Promise<RestoreOutcomeResult>
  onExportVault: () => Promise<{ message: string; tone: "success" | "muted" | "danger" }>
  onImportVaultInbox: () => Promise<{ message: string; tone: "success" | "muted" | "danger" }>
  onTestServerConnection: (draft: ServerDraft) => Promise<ServerTestResult>
  onCopyServerDiagnostics: (draft: ServerDraft) => Promise<void>
  onSaveServerSettings: (draft: ServerDraft, tested: ServerTestResult | null) => Promise<void>
  onSyncServer: () => Promise<{ message: string; tone: "success" | "muted" | "danger" }>
}

function softAccentBg(palette: YoursPalette): Color {
  return palette.brightness === "light" ? "rgba(216, 111, 50, 0.14)" : "rgba(232, 121, 58, 0.16)"
}

function mutedBadgeBg(palette: YoursPalette): Color {
  return palette.brightness === "light" ? "rgba(31, 26, 23, 0.06)" : "rgba(242, 240, 237, 0.06)"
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

function YoursSurfaceCard({
  padding = 18,
  palette,
  children,
}: {
  padding?: number
  palette: YoursPalette
  children: (VirtualNode | null | undefined | boolean) | (VirtualNode | null | undefined | boolean)[]
}) {
  const normalized = Array.isArray(children)
    ? children.filter((c): c is VirtualNode => c != null && typeof c !== "boolean")
    : children != null && typeof children !== "boolean"
      ? children
      : undefined
  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={padding}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={palette.surface}
      clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}
      overlay={<CardBorderOverlay radius={24} color={palette.border} />}
    >
      {normalized}
    </VStack>
  )
}

function YoursProfileRow({
  icon,
  title,
  trailingValue,
  trailingNumeric = false,
  trailing,
  showChevron = true,
  palette,
  onTap,
}: {
  icon: string
  title: string
  trailingValue?: string | null
  trailingNumeric?: boolean
  trailing?: VirtualNode
  showChevron?: boolean
  palette: YoursPalette
  onTap?: () => void
}) {
  const rowContent = (
    <HStack
      spacing={0}
      padding={{ horizontal: 16, vertical: 8 }}
      frame={{ maxWidth: "infinity", minHeight: 62 }}
      background="rgba(0, 0, 0, 0.001)"
    >
      <ZStack
        frame={{ width: 36, height: 36 }}
        background={softAccentBg(palette)}
        clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
      >
        <Image systemName={icon} font={18} foregroundStyle={palette.accent} />
      </ZStack>
      <VStack frame={{ width: 14 }} />
      <Text font={16} fontWeight="bold" foregroundStyle={palette.fg} lineLimit={1}>
        {title}
      </Text>
      <Spacer />
      {trailingValue && trailingValue.trim().length > 0 ? (
        <Text
          font={trailingNumeric ? 15 : 14}
          fontWeight={trailingNumeric ? "bold" : "regular"}
          fontWidth={trailingNumeric ? "condensed" : undefined}
          monospacedDigit={trailingNumeric}
          foregroundStyle={palette.muted}
          lineLimit={1}
          padding={{ trailing: trailing || showChevron ? 8 : 0 }}
        >
          {trailingValue}
        </Text>
      ) : null}
      {trailing ? (
        trailing
      ) : showChevron ? (
        <Image
          systemName="chevron.right"
          font={14}
          fontWeight="semibold"
          foregroundStyle={palette.subtle}
        />
      ) : null}
    </HStack>
  )

  if (!onTap) return rowContent
  return (
    <Button action={onTap} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
      {rowContent}
    </Button>
  )
}

function YoursDataActionButton({
  icon,
  label,
  primary = false,
  muted = false,
  running = false,
  dimmed = false,
  expand = true,
  palette,
  onTap,
}: {
  icon: string
  label: string
  primary?: boolean
  muted?: boolean
  running?: boolean
  dimmed?: boolean
  expand?: boolean
  palette: YoursPalette
  onTap: () => void
}) {
  const fg: Color = primary ? "#FFFFFF" : muted ? palette.subtle : palette.accent
  const bg: Color = primary ? palette.accent : palette.elevated

  return (
    <Button
      action={() => {
        if (!dimmed && !running) onTap()
      }}
      buttonStyle="plain"
      disabled={dimmed || running}
      frame={expand ? { maxWidth: "infinity" } : undefined}
      opacity={dimmed ? 0.42 : 1}
    >
      <HStack
        spacing={8}
        padding={{ horizontal: 14 }}
        frame={expand ? { maxWidth: "infinity", height: 48 } : { height: 48 }}
        background={bg}
        clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
        overlay={primary ? undefined : <CardBorderOverlay radius={15} color={palette.border} />}
      >
        {expand ? <Spacer /> : null}
        {running ? (
          <ProgressView tint={fg} frame={{ width: 17, height: 17 }} />
        ) : (
          <Image systemName={icon} font={16} fontWeight="semibold" foregroundStyle={fg} />
        )}
        <Text font={14} fontWeight="heavy" foregroundStyle={fg} lineLimit={1}>
          {label}
        </Text>
        {expand ? <Spacer /> : null}
      </HStack>
    </Button>
  )
}

export function YoursOutcomeLine({
  outcome,
  palette,
  topSpacing = 12,
}: {
  outcome: DataActionOutcome | null
  palette: YoursPalette
  topSpacing?: number
}) {
  const [visible, setVisible] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (!outcome || !outcome.message.trim()) {
      setVisible(false)
      setExpanded(false)
      return
    }
    setVisible(true)
    setExpanded(false)
    if (outcome.tone !== "danger") {
      timerRef.current = setTimeout(() => {
        setVisible(false)
      }, 3400)
    }
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [outcome?.id, outcome?.message, outcome?.tone])

  if (!visible || !outcome) return null
  const color: Color =
    outcome.tone === "danger"
      ? palette.danger
      : outcome.tone === "muted"
        ? palette.muted
        : palette.success

  return (
    <Button
      action={() => setExpanded((prev) => !prev)}
      buttonStyle="plain"
      frame={{ maxWidth: "infinity", alignment: "leading" }}
    >
      <Text
        font={13}
        fontWeight="bold"
        foregroundStyle={color}
        lineLimit={expanded ? undefined : 2}
        padding={{ top: topSpacing }}
      >
        {outcome.message}
      </Text>
    </Button>
  )
}

function YoursSubPageBar({
  title,
  palette,
  onBack,
}: {
  title: string
  palette: YoursPalette
  onBack: () => void
}) {
  return (
    <HStack
      padding={{ horizontal: 10, top: 8, bottom: 6 }}
      frame={{ maxWidth: "infinity" }}
      background={palette.bg}
    >
      <Button action={onBack} buttonStyle="plain">
        <Image
          systemName="chevron.left"
          font={20}
          fontWeight="semibold"
          foregroundStyle={palette.fg}
          frame={{ width: 40, height: 40 }}
        />
      </Button>
      <Spacer />
      <Text font={18} fontWeight="heavy" foregroundStyle={palette.fg} lineLimit={1}>
        {title}
      </Text>
      <Spacer />
      <VStack frame={{ width: 40, height: 40 }} />
    </HStack>
  )
}

function YoursDataManagementView({
  dataActions,
  locale,
  palette,
  reduceMotion,
  onOpenSheet,
  onBack,
}: {
  dataActions: ProfileDataActions
  locale: AppLocale
  palette: YoursPalette
  reduceMotion: boolean
  onOpenSheet: (sheet: ProfileSheetKind) => void
  onBack: () => void
}) {
  const [runningOp, setRunningOp] = useState<DataOp>(null)
  const [backupOutcome, setBackupOutcome] = useState<DataActionOutcome | null>(null)
  const [vaultOutcome, setVaultOutcome] = useState<DataActionOutcome | null>(null)
  const [serverOutcome, setServerOutcome] = useState<DataActionOutcome | null>(null)
  const [nudgeX, setNudgeX] = useState(0)
  const counterRef = useRef(0)
  const nudgeTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    return () => {
      for (const id of nudgeTimersRef.current) clearTimeout(id)
    }
  }, [])

  function nextOutcome(
    message: string,
    tone: "success" | "muted" | "danger" = "success"
  ): DataActionOutcome {
    counterRef.current += 1
    return { id: counterRef.current, message, tone }
  }

  function triggerICloudNudge(message: string) {
    if (!reduceMotion) {
      for (const id of nudgeTimersRef.current) clearTimeout(id)
      const seq = [-6, 6, -4, 4, 0]
      nudgeTimersRef.current = seq.map((dx, i) => setTimeout(() => setNudgeX(dx), i * 55))
    }
    setBackupOutcome(nextOutcome(message, "muted"))
  }

  async function runOp(
    op: Exclude<DataOp, null>,
    fn: () => Promise<{ message: string; tone: "success" | "muted" | "danger" }>,
    setOutcome: (o: DataActionOutcome) => void
  ) {
    if (runningOp != null) return
    setRunningOp(op)
    try {
      const res = await fn()
      setOutcome(nextOutcome(res.message, res.tone))
    } catch (err) {
      setOutcome(nextOutcome(err instanceof Error ? err.message : String(err), "danger"))
    } finally {
      setRunningOp(null)
    }
  }

  const anyBusy = runningOp != null
  const iCloudOk = dataActions.iCloudStatus.available
  const iCloudLabel = !iCloudOk
    ? dataActions.iCloudStatus.state === "signedOut"
      ? t(locale, "dataICloudSignedOut")
      : t(locale, "dataICloudUnavailable")
    : dataActions.lastICloudExportedAt
      ? t(locale, "dataICloudAt", { time: formatDataManagementHm(dataActions.lastICloudExportedAt) })
      : t(locale, "dataSaveToICloud")

  const serverConfigured = dataActions.serverUrl.trim().length > 0
  const dividerColor = hairlineColor(palette)
  const backupDateText = dataActions.lastBackupAt
    ? formatDataManagementDate(dataActions.lastBackupAt)
    : ""
  const vaultTrailing = dataActions.lastVaultExportedAt
    ? t(locale, "dataVaultExportedAt", {
        time: formatDataManagementDate(dataActions.lastVaultExportedAt),
      })
    : t(locale, "dataVaultNotExported")

  return (
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={palette.bg}
    >
      <YoursSubPageBar title={t(locale, "dataManagement")} palette={palette} onBack={onBack} />
      <PageScroll palette={palette}>
        <VStack
          alignment="leading"
          spacing={14}
          padding={{
            leading: LAYOUT.pageInset,
            trailing: LAYOUT.pageInset,
            top: 8,
            bottom: 28,
          }}
        >
          {/* _BackupCard */}
          <YoursSurfaceCard padding={16} palette={palette}>
            <HStack spacing={14} frame={{ maxWidth: "infinity" }}>
              <ZStack
                frame={{ width: 52, height: 52 }}
                background={softAccentBg(palette)}
                clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
              >
                <Image systemName="archivebox" font={24} foregroundStyle={palette.accent} />
              </ZStack>
              <VStack alignment="leading" spacing={3}>
                <Text font={12} fontWeight="heavy" foregroundStyle={palette.muted}>
                  {t(locale, "dataLastBackupLabel")}
                </Text>
                {backupDateText ? (
                  <Text
                    font={30}
                    fontWeight="heavy"
                    fontWidth="condensed"
                    monospacedDigit={true}
                    foregroundStyle={palette.fg}
                    lineLimit={1}
                  >
                    {backupDateText}
                  </Text>
                ) : (
                  <Text font={20} fontWeight="heavy" foregroundStyle={palette.muted} lineLimit={1}>
                    {t(locale, "dataNoBackupYet")}
                  </Text>
                )}
              </VStack>
              <Spacer />
            </HStack>

            <VStack frame={{ height: 16 }} />
            <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
              <YoursDataActionButton
                icon="square.and.arrow.up"
                label={t(locale, "dataBackupAndShare")}
                running={runningOp === "backup"}
                dimmed={anyBusy && runningOp !== "backup"}
                palette={palette}
                onTap={() => void runOp("backup", dataActions.onBackupAndShare, setBackupOutcome)}
              />
              <VStack
                frame={{ maxWidth: "infinity" }}
                offset={{ x: nudgeX, y: 0 }}
                animation={{ animation: Animation.easeOut(0.1), value: nudgeX }}
              >
                <YoursDataActionButton
                  icon="icloud.and.arrow.up"
                  label={iCloudLabel}
                  muted={!iCloudOk}
                  running={runningOp === "icloud"}
                  dimmed={anyBusy && runningOp !== "icloud"}
                  palette={palette}
                  onTap={() => {
                    if (iCloudOk) {
                      void runOp("icloud", dataActions.onExportBackupToICloud, setBackupOutcome)
                    } else {
                      triggerICloudNudge(iCloudLabel)
                    }
                  }}
                />
              </VStack>
            </VStack>

            <Text font={12} foregroundStyle={palette.subtle} padding={{ top: 10 }}>
              {t(locale, "dataBackupPlaintextNote")}
            </Text>

            <YoursOutcomeLine outcome={backupOutcome} palette={palette} />

            <VStack frame={{ height: 14 }} />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <Button
              action={() => {
                if (!anyBusy) onOpenSheet("restore")
              }}
              buttonStyle="plain"
              disabled={anyBusy}
              frame={{ maxWidth: "infinity" }}
              opacity={anyBusy ? 0.42 : 1}
            >
              <HStack
                spacing={10}
                padding={{ top: 14, bottom: 2 }}
                frame={{ maxWidth: "infinity" }}
                background="rgba(0, 0, 0, 0.001)"
              >
                <Image
                  systemName="clock.arrow.circlepath"
                  font={17}
                  foregroundStyle={palette.danger}
                />
                <Text font={15} fontWeight="bold" foregroundStyle={palette.fg}>
                  {t(locale, "dataRestoreFromBackup")}
                </Text>
                <Spacer />
                <Image
                  systemName="chevron.right"
                  font={14}
                  fontWeight="semibold"
                  foregroundStyle={palette.subtle}
                />
              </HStack>
            </Button>
          </YoursSurfaceCard>

          {/* _VaultCard */}
          <YoursSurfaceCard padding={16} palette={palette}>
            <HStack spacing={12} frame={{ maxWidth: "infinity" }}>
              <ZStack
                frame={{ width: 36, height: 36 }}
                background={softAccentBg(palette)}
                clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
              >
                <Image systemName="folder" font={17} foregroundStyle={palette.accent} />
              </ZStack>
              <Text font={16} fontWeight="heavy" foregroundStyle={palette.fg} lineLimit={1}>
                {t(locale, "yoursVaultName")}
              </Text>
              <Spacer />
              <Text font={13} foregroundStyle={palette.muted} lineLimit={1}>
                {vaultTrailing}
              </Text>
            </HStack>
            <VStack frame={{ height: 14 }} />
            <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
              <YoursDataActionButton
                icon="arrow.up.to.line"
                label={t(locale, "dataVaultExportBtn")}
                running={runningOp === "vaultExport"}
                dimmed={anyBusy && runningOp !== "vaultExport"}
                palette={palette}
                onTap={() => void runOp("vaultExport", dataActions.onExportVault, setVaultOutcome)}
              />
              <YoursDataActionButton
                icon="tray.and.arrow.down"
                label={t(locale, "dataVaultImportBtn")}
                running={runningOp === "vaultImport"}
                dimmed={anyBusy && runningOp !== "vaultImport"}
                palette={palette}
                onTap={() =>
                  void runOp("vaultImport", dataActions.onImportVaultInbox, setVaultOutcome)
                }
              />
            </HStack>
            <YoursOutcomeLine outcome={vaultOutcome} palette={palette} />
          </YoursSurfaceCard>

          {/* _ServerCard */}
          {!serverConfigured ? (
            <Button
              action={() => {
                if (!anyBusy) onOpenSheet("serverSettings")
              }}
              buttonStyle="plain"
              disabled={anyBusy}
              frame={{ maxWidth: "infinity" }}
            >
              <HStack
                spacing={12}
                padding={16}
                frame={{ maxWidth: "infinity" }}
                background={palette.surface}
                clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}
                overlay={<CardBorderOverlay radius={24} color={palette.border} />}
              >
                <ZStack
                  frame={{ width: 36, height: 36 }}
                  background={mutedBadgeBg(palette)}
                  clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                >
                  <Image systemName="icloud.slash" font={17} foregroundStyle={palette.subtle} />
                </ZStack>
                <Text font={16} fontWeight="heavy" foregroundStyle={palette.fg}>
                  {t(locale, "serverSync")}
                </Text>
                <Spacer />
                <Text font={13} foregroundStyle={palette.muted}>
                  {t(locale, "dataServerUnconfigured")}
                </Text>
                <Image
                  systemName="chevron.right"
                  font={14}
                  fontWeight="semibold"
                  foregroundStyle={palette.subtle}
                />
              </HStack>
            </Button>
          ) : (
            <YoursSurfaceCard padding={16} palette={palette}>
              <HStack spacing={12} frame={{ maxWidth: "infinity" }}>
                <ZStack
                  frame={{ width: 36, height: 36 }}
                  background={softAccentBg(palette)}
                  clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                >
                  <Image systemName="checkmark.icloud" font={17} foregroundStyle={palette.accent} />
                </ZStack>
                <Text font={16} fontWeight="heavy" foregroundStyle={palette.fg}>
                  {t(locale, "serverSync")}
                </Text>
                <Spacer />
                <Button
                  action={() => {
                    if (!anyBusy) onOpenSheet("serverSettings")
                  }}
                  buttonStyle="plain"
                  disabled={anyBusy}
                  accessibilityLabel={t(locale, "dataServerSettingsTooltip")}
                >
                  <Image
                    systemName="slider.horizontal.3"
                    font={17}
                    foregroundStyle={palette.muted}
                    frame={{ width: 32, height: 32 }}
                  />
                </Button>
              </HStack>

              <VStack frame={{ height: 14 }} />
              <HStack spacing={12} frame={{ maxWidth: "infinity" }}>
                <VStack alignment="leading" spacing={5}>
                  <YoursRollingNumber
                    value={dataActions.pendingSyncCount}
                    fontSize={30}
                    lineHeight={30}
                    color={palette.fg}
                    reduceMotion={reduceMotion}
                  />
                  <Text font={12} fontWeight="heavy" foregroundStyle={palette.muted}>
                    {dataActions.pendingSyncCount > 0
                      ? t(locale, "dataServerPendingCount")
                      : t(locale, "dataServerAllSynced")}
                  </Text>
                </VStack>
                <Spacer />
                <YoursDataActionButton
                  icon="arrow.triangle.2.circlepath"
                  label={t(locale, "dataServerSyncNow")}
                  primary={true}
                  expand={false}
                  running={runningOp === "serverSync"}
                  dimmed={anyBusy && runningOp !== "serverSync"}
                  palette={palette}
                  onTap={() => void runOp("serverSync", dataActions.onSyncServer, setServerOutcome)}
                />
              </HStack>

              <Text
                font={13}
                foregroundStyle={dataActions.serverStatusError ? palette.danger : palette.muted}
                padding={{ top: 12 }}
              >
                {dataActions.serverStatusError ??
                  (dataActions.serverLatestBackupAt
                    ? t(locale, "dataServerLatestSnapshot", {
                        time: formatDataManagementDate(dataActions.serverLatestBackupAt),
                      })
                    : t(locale, "dataServerNoSnapshot"))}
              </Text>
              <YoursOutcomeLine outcome={serverOutcome} palette={palette} />
            </YoursSurfaceCard>
          )}
        </VStack>
      </PageScroll>
    </VStack>
  )
}

function AppendixSection({
  number,
  heading,
  subheading,
  palette,
  children,
}: {
  number: string
  heading: string
  subheading: string
  palette: YoursPalette
  children: VirtualNode | VirtualNode[]
}) {
  return (
    <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity" }}>
      <Rectangle fill={palette.border} frame={{ maxWidth: "infinity", height: 1 }} />
      <VStack frame={{ height: 18 }} />
      <Text
        font={12}
        fontWeight="bold"
        fontDesign="monospaced"
        kerning={1.44}
        foregroundStyle={palette.accent}
      >
        {number}
      </Text>
      <Text
        font={18}
        fontWeight="heavy"
        kerning={0.54}
        foregroundStyle={palette.fg}
        padding={{ top: 7 }}
      >
        {heading}
      </Text>
      <Text
        font={11}
        fontWeight="medium"
        fontDesign="monospaced"
        kerning={1.98}
        foregroundStyle={palette.muted}
        padding={{ top: 3, bottom: 8 }}
      >
        {subheading}
      </Text>
      {children}
    </VStack>
  )
}

function CapabilityRow({
  index,
  title,
  desc,
  palette,
}: {
  index: string
  title: string
  desc: string
  palette: YoursPalette
}) {
  return (
    <HStack alignment="top" spacing={0} padding={{ vertical: 9 }} frame={{ maxWidth: "infinity" }}>
      <Text
        font={11}
        fontWeight="medium"
        fontDesign="monospaced"
        foregroundStyle={palette.subtle}
        frame={{ width: 42, alignment: "topLeading" }}
        padding={{ top: 3 }}
      >
        {index}
      </Text>
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={15} fontWeight="heavy" foregroundStyle={palette.fg}>
          {title}
        </Text>
        <Text font={13.5} foregroundStyle={palette.muted} lineSpacing={3}>
          {desc}
        </Text>
      </VStack>
    </HStack>
  )
}

function StepRow({
  index,
  title,
  descText,
  descNode,
  statusText,
  statusError = false,
  actionLabel,
  done,
  isNext,
  busy = false,
  palette,
  onAction,
  extra,
}: {
  index: string
  title: string
  descText?: string
  descNode?: VirtualNode
  statusText?: string | null
  statusError?: boolean
  actionLabel: string
  done: boolean
  isNext: boolean
  busy?: boolean
  palette: YoursPalette
  onAction: () => void
  extra?: VirtualNode
}) {
  const pillColor: Color = isNext ? palette.accent : palette.fg
  const pillBorder: Color = isNext ? palette.accent : palette.border

  return (
    <VStack alignment="leading" spacing={0} padding={{ vertical: 9 }} frame={{ maxWidth: "infinity" }}>
      <HStack alignment="top" spacing={8} frame={{ maxWidth: "infinity" }}>
        <Text
          font={11}
          fontWeight="medium"
          fontDesign="monospaced"
          foregroundStyle={done ? palette.fg : palette.subtle}
          frame={{ width: 34, alignment: "topLeading" }}
          padding={{ top: 3 }}
        >
          {index}
        </Text>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={15} fontWeight="heavy" foregroundStyle={palette.fg}>
            {title}
          </Text>
          {descNode ? (
            descNode
          ) : descText ? (
            <Text font={13.5} foregroundStyle={palette.muted} lineSpacing={3}>
              {descText}
            </Text>
          ) : null}
          {statusText ? (
            <Text
              font={11}
              fontWeight="medium"
              fontDesign="monospaced"
              kerning={0.66}
              foregroundStyle={statusError ? palette.danger : palette.subtle}
              padding={{ top: 2 }}
            >
              {statusText}
            </Text>
          ) : null}
        </VStack>
        <Button
          action={() => {
            if (!busy) onAction()
          }}
          buttonStyle="plain"
          disabled={busy}
          opacity={busy ? 0.45 : 1}
        >
          <HStack
            padding={{ horizontal: 13 }}
            frame={{ height: 28 }}
            clipShape={{ type: "capsule", style: "continuous" }}
            overlay={
              <RoundedRectangle
                cornerRadius={14}
                style="continuous"
                fill="clear"
                stroke={{ shapeStyle: pillBorder, strokeStyle: { lineWidth: 1 } }}
                allowsHitTesting={false}
              />
            }
          >
            <Text
              font={12}
              fontWeight="bold"
              fontDesign="monospaced"
              kerning={0.48}
              foregroundStyle={pillColor}
              lineLimit={1}
            >
              {actionLabel}
            </Text>
          </HStack>
        </Button>
      </HStack>
      {extra ? (
        <VStack alignment="leading" padding={{ leading: 42 }} frame={{ maxWidth: "infinity" }}>
          {extra}
        </VStack>
      ) : null}
    </VStack>
  )
}

function YoursSkillsView({
  dataActions,
  locale,
  palette,
  onBack,
}: {
  dataActions: ProfileDataActions
  locale: AppLocale
  palette: YoursPalette
  onBack: () => void
}) {
  const [linkCopied, setLinkCopied] = useState<boolean>(() => {
    try {
      return Boolean(Storage.get<boolean>(PREF_KEYS.skillsLinkCopied))
    } catch {
      return false
    }
  })
  const [exportedThisVisit, setExportedThisVisit] = useState(false)
  const [promptCopied, setPromptCopied] = useState(false)
  const [importedThisVisit, setImportedThisVisit] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)
  const [importBusy, setImportBusy] = useState(false)
  const [flashLink, setFlashLink] = useState(false)
  const [flashPrompt, setFlashPrompt] = useState(false)
  const [importStatus, setImportStatus] = useState<string | null>(null)
  const [importError, setImportError] = useState(false)
  const [activePreset, setActivePreset] = useState<number | null>(0)
  const [promptText, setPromptText] = useState(() => t(locale, "skillsPresetCycleText"))
  const linkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const promptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (linkTimerRef.current) clearTimeout(linkTimerRef.current)
      if (promptTimerRef.current) clearTimeout(promptTimerRef.current)
    }
  }, [])

  const step1Done = linkCopied
  const step2Done = exportedThisVisit || Boolean(dataActions.lastVaultExportedAt)
  const step3Done = promptCopied
  const step4Done = importedThisVisit
  const nextIndex = [step1Done, step2Done, step3Done, step4Done].indexOf(false)

  const exportStatus = exportedThisVisit
    ? t(locale, "skillsStep2Status", { when: t(locale, "skillsJustNow") })
    : dataActions.lastVaultExportedAt
      ? t(locale, "skillsStep2Status", { when: formatMonthDay(dataActions.lastVaultExportedAt) })
      : null

  const dividerColor = hairlineColor(palette)
  const presets: readonly { label: string; text: string }[] = [
    { label: t(locale, "skillsPresetCycle"), text: t(locale, "skillsPresetCycleText") },
    { label: t(locale, "skillsPresetLib"), text: t(locale, "skillsPresetLibText") },
    { label: t(locale, "skillsPresetBench"), text: t(locale, "skillsPresetBenchText") },
  ]

  async function copyLink() {
    await Pasteboard.setString(SKILLS_REPO_URL)
    try {
      Storage.set(PREF_KEYS.skillsLinkCopied, true)
    } catch {
      // ignore
    }
    setLinkCopied(true)
    setFlashLink(true)
    if (linkTimerRef.current) clearTimeout(linkTimerRef.current)
    linkTimerRef.current = setTimeout(() => setFlashLink(false), 1500)
  }

  async function handleExport() {
    if (exportBusy) return
    setExportBusy(true)
    try {
      const res = await dataActions.onExportVault()
      if (res.tone !== "danger") setExportedThisVisit(true)
    } finally {
      setExportBusy(false)
    }
  }

  async function copyPrompt() {
    const full = buildSkillsFullPrompt(promptText, locale)
    await Pasteboard.setString(full)
    setPromptCopied(true)
    setFlashPrompt(true)
    if (promptTimerRef.current) clearTimeout(promptTimerRef.current)
    promptTimerRef.current = setTimeout(() => setFlashPrompt(false), 1500)
  }

  async function handleImport() {
    if (importBusy) return
    setImportBusy(true)
    try {
      const res = await dataActions.onImportVaultInbox()
      setImportStatus(res.message)
      setImportError(res.tone === "danger")
      if (res.tone === "success") setImportedThisVisit(true)
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : String(err))
      setImportError(true)
    } finally {
      setImportBusy(false)
    }
  }

  return (
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={palette.bg}
    >
      {/* _AppendixTopBar */}
      <HStack
        spacing={4}
        padding={{ leading: 6, trailing: 18 }}
        frame={{ maxWidth: "infinity", height: 50 }}
        background={palette.bg}
      >
        <Button action={onBack} buttonStyle="plain">
          <Image
            systemName="chevron.left"
            font={18}
            fontWeight="semibold"
            foregroundStyle={palette.fg}
            frame={{ width: 34, height: 34 }}
          />
        </Button>
        <Text
          font={11}
          fontWeight="bold"
          fontDesign="monospaced"
          kerning={2.2}
          foregroundStyle={palette.fg}
        >
          YOURS / APPENDIX
        </Text>
        <Spacer />
        <Text
          font={11}
          fontWeight="medium"
          fontDesign="monospaced"
          kerning={1.76}
          foregroundStyle={palette.muted}
        >
          SKILLS
        </Text>
      </HStack>
      <Rectangle fill={palette.border} frame={{ maxWidth: "infinity", height: 1 }} />

      <PageScroll palette={palette}>
        <VStack
          alignment="leading"
          spacing={0}
          padding={{
            leading: LAYOUT.pageInset,
            trailing: LAYOUT.pageInset,
            top: 26,
            bottom: 36,
          }}
        >
          <Text font={34} fontWeight="heavy" kerning={-0.68} foregroundStyle={palette.fg}>
            {t(locale, "skillsTitle")}
          </Text>
          <Rectangle
            fill={palette.accent}
            frame={{ width: 26, height: 2 }}
            padding={{ top: 14, bottom: 12 }}
          />
          <Text font={16} foregroundStyle={palette.fg} lineSpacing={4}>
            {t(locale, "skillsLead")}
          </Text>
          <Text
            font={11}
            fontWeight="medium"
            fontDesign="monospaced"
            kerning={1.54}
            foregroundStyle={palette.subtle}
            padding={{ top: 10, bottom: 22 }}
          >
            SKILL  yours-agent
          </Text>

          <AppendixSection
            number="01"
            heading="WHAT IT DOES"
            subheading={t(locale, "skillsSec1Sub")}
            palette={palette}
          >
            <CapabilityRow
              index="1.1"
              title={t(locale, "skillsCap1Title")}
              desc={t(locale, "skillsCap1Desc")}
              palette={palette}
            />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <CapabilityRow
              index="1.2"
              title={t(locale, "skillsCap2Title")}
              desc={t(locale, "skillsCap2Desc")}
              palette={palette}
            />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <CapabilityRow
              index="1.3"
              title={t(locale, "skillsCap3Title")}
              desc={t(locale, "skillsCap3Desc")}
              palette={palette}
            />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <CapabilityRow
              index="1.4"
              title={t(locale, "skillsCap4Title")}
              desc={t(locale, "skillsCap4Desc")}
              palette={palette}
            />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <CapabilityRow
              index="1.5"
              title={t(locale, "skillsCap5Title")}
              desc={t(locale, "skillsCap5Desc")}
              palette={palette}
            />
            <Text
              font={12.5}
              foregroundStyle={palette.muted}
              lineSpacing={3}
              padding={{ top: 8, bottom: 22 }}
            >
              {t(locale, "skillsFineNote")}
            </Text>
          </AppendixSection>

          <AppendixSection
            number="02"
            heading="HOW TO USE"
            subheading={t(locale, "skillsSec2Sub")}
            palette={palette}
          >
            <StepRow
              index="2.1"
              title={t(locale, "skillsStep1Title")}
              descNode={
                <Text
                  font={13.5}
                  foregroundStyle={palette.muted}
                  styledText={{
                    content: [
                      t(locale, "skillsStep1DescPrefix"),
                      {
                        content: "skills/yours-agent",
                        fontDesign: "monospaced",
                        fontWeight: "semibold",
                        foregroundColor: palette.fg,
                      },
                      t(locale, "skillsStep1DescSuffix"),
                    ],
                  }}
                />
              }
              statusText={step1Done ? t(locale, "skillsStep1Status") : null}
              actionLabel={flashLink ? t(locale, "serverCopied") : t(locale, "skillsStep1Action")}
              done={step1Done}
              isNext={nextIndex === 0}
              palette={palette}
              onAction={() => void copyLink()}
            />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <StepRow
              index="2.2"
              title={t(locale, "skillsStep2Title")}
              descText={t(locale, "skillsStep2Desc")}
              statusText={exportStatus}
              actionLabel={t(locale, "skillsStep2Action")}
              done={step2Done}
              isNext={nextIndex === 1}
              busy={exportBusy}
              palette={palette}
              onAction={() => void handleExport()}
            />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <StepRow
              index="2.3"
              title={t(locale, "skillsStep3Title")}
              descText={t(locale, "skillsStep3Desc")}
              statusText={step3Done ? t(locale, "skillsStep3Status") : null}
              actionLabel={flashPrompt ? t(locale, "serverCopied") : t(locale, "skillsStep3Action")}
              done={step3Done}
              isNext={nextIndex === 2}
              palette={palette}
              onAction={() => void copyPrompt()}
              extra={
                <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity" }}>
                  <HStack
                    alignment="top"
                    spacing={10}
                    padding={{ top: 9 }}
                    frame={{ maxWidth: "infinity" }}
                  >
                    <Rectangle fill={palette.fg} frame={{ width: 2, minHeight: 54, maxHeight: "infinity" }} />
                    <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity" }}>
                      <Text
                        font={14}
                        foregroundStyle={palette.fg}
                        styledText={{
                          content: [
                            t(locale, "skillsPromptPrefix"),
                            {
                              content: "$yours-agent",
                              fontDesign: "monospaced",
                              fontWeight: "semibold",
                              foregroundColor: palette.fg,
                            },
                            t(locale, "skillsPromptMiddle"),
                          ],
                        }}
                      />
                      <TextField
                        title={t(locale, "skillsStep3Title")}
                        value={promptText}
                        onChanged={(v) => {
                          setPromptText(v)
                          setActivePreset(null)
                        }}
                        axis="vertical"
                        lineLimit={{ min: 1, max: 4 }}
                        font={14}
                        foregroundStyle={palette.fg}
                        tint={palette.fg}
                      />
                      <Rectangle fill={palette.subtle} frame={{ maxWidth: "infinity", height: 1 }} />
                    </VStack>
                  </HStack>

                  <FlowLayout spacing={12} padding={{ top: 8 }}>
                    {presets.map((preset, i) => {
                      const active = activePreset === i
                      return (
                        <Button
                          key={preset.label}
                          action={() => {
                            setActivePreset(i)
                            setPromptText(preset.text)
                          }}
                          buttonStyle="plain"
                        >
                          <VStack spacing={3}>
                            <Text
                              font={12}
                              fontWeight="medium"
                              fontDesign="monospaced"
                              kerning={0.48}
                              foregroundStyle={active ? palette.fg : palette.subtle}
                            >
                              {preset.label}
                            </Text>
                            <Rectangle
                              fill={active ? palette.fg : "clear"}
                              frame={{ height: 1, maxWidth: "infinity" }}
                            />
                          </VStack>
                        </Button>
                      )
                    })}
                  </FlowLayout>
                </VStack>
              }
            />
            <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
            <StepRow
              index="2.4"
              title={t(locale, "skillsStep4Title")}
              descText={t(locale, "skillsStep4Desc")}
              statusText={importStatus}
              statusError={importError}
              actionLabel={t(locale, "skillsStep4Action")}
              done={step4Done}
              isNext={nextIndex === 3}
              busy={importBusy}
              palette={palette}
              onAction={() => void handleImport()}
            />
          </AppendixSection>

          <VStack frame={{ height: 24 }} />
          <Rectangle fill={palette.border} frame={{ maxWidth: "infinity", height: 1 }} />
          <Text
            font={11}
            fontWeight="medium"
            fontDesign="monospaced"
            kerning={1.76}
            foregroundStyle={palette.subtle}
            lineSpacing={6}
            padding={{ top: 14, bottom: 6 }}
          >
            {"AI PLANS AND ANALYZES.\nYOURS RECORDS REALITY."}
          </Text>
        </VStack>
      </PageScroll>
    </VStack>
  )
}

function AppearanceSegmentedControl({
  mode,
  locale,
  palette,
  onChanged,
}: {
  mode: ThemeModeSetting
  locale: AppLocale
  palette: YoursPalette
  onChanged: (next: ThemeModeSetting) => void
}) {
  const options: { value: ThemeModeSetting; label: string }[] = [
    { value: "light", label: t(locale, "themeLight") },
    { value: "dark", label: t(locale, "themeDark") },
    { value: "system", label: t(locale, "settingsAppearanceSystem") },
  ]
  return (
    <HStack
      spacing={0}
      padding={3}
      frame={{ width: 162, height: 34 }}
      background={palette.bg}
      clipShape={{ type: "capsule", style: "continuous" }}
      overlay={
        <RoundedRectangle
          cornerRadius={17}
          style="continuous"
          fill="clear"
          stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
          allowsHitTesting={false}
        />
      }
    >
      {options.map((opt) => {
        const active = opt.value === mode
        return (
          <Button
            key={opt.value}
            action={() => {
              HapticFeedback.selection()
              onChanged(opt.value)
            }}
            buttonStyle="plain"
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          >
            <HStack
              frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
              background={active ? palette.elevated : "clear"}
              clipShape={{ type: "capsule", style: "continuous" }}
              overlay={
                active ? (
                  <RoundedRectangle
                    cornerRadius={14}
                    style="continuous"
                    fill="clear"
                    stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                    allowsHitTesting={false}
                  />
                ) : undefined
              }
            >
              <Spacer />
              <Text
                font={12.5}
                fontWeight={active ? "heavy" : "semibold"}
                foregroundStyle={active ? palette.fg : palette.muted}
                lineLimit={1}
              >
                {opt.label}
              </Text>
              <Spacer />
            </HStack>
          </Button>
        )
      })}
    </HStack>
  )
}

export function ProfilePage({
  onExit,
  summary,
  volumeRange,
  onChangeVolumeRange,
  themeMode,
  onChangeThemeMode,
  localeSetting,
  locale: resolvedLocaleProp,
  onChangeLocale,
  reduceMotion,
  dataActions,
  palette,
  onOpenSheet,
}: {
  onExit: () => void
  summary: ProfileSummary
  volumeRange: VolumeRange
  onChangeVolumeRange: (range: VolumeRange) => void
  themeMode: ThemeModeSetting
  onChangeThemeMode: (mode: ThemeModeSetting) => void
  localeSetting: LocaleSetting
  locale?: AppLocale
  onChangeLocale: (locale: LocaleSetting) => void
  reduceMotion: boolean
  onChangeReduceMotion?: (val: boolean) => void
  dataActions: ProfileDataActions
  palette: YoursPalette
  onOpenSheet: (sheet: ProfileSheetKind) => void
}) {
  const [subView, setSubView] = useState<ProfileSubView>("main")
  const locale = resolvedLocaleProp ?? resolveLocale(localeSetting)

  if (subView === "data") {
    return (
      <YoursDataManagementView
        dataActions={dataActions}
        locale={locale}
        palette={palette}
        reduceMotion={reduceMotion}
        onOpenSheet={onOpenSheet}
        onBack={() => setSubView("main")}
      />
    )
  }

  if (subView === "skills") {
    return (
      <YoursSkillsView
        dataActions={dataActions}
        locale={locale}
        palette={palette}
        onBack={() => setSubView("main")}
      />
    )
  }

  if (subView === "language") {
    const langOptions: { value: LocaleSetting; label: string }[] = [
      { value: "system", label: t(locale, "languageSystem") },
      { value: "zh", label: "简体中文" },
      { value: "en", label: "English" },
      { value: "ja", label: "日本語" },
    ]
    return (
      <VStack
        spacing={0}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
      >
        <YoursSubPageBar
          title={t(locale, "language")}
          palette={palette}
          onBack={() => setSubView("settings")}
        />
        <PageScroll palette={palette}>
          <VStack
            alignment="leading"
            spacing={0}
            padding={{
              leading: LAYOUT.pageInset,
              trailing: LAYOUT.pageInset,
              top: 8,
              bottom: 28,
            }}
          >
            <YoursSurfaceCard padding={0} palette={palette}>
              {langOptions.map((opt, idx) => {
                const selected = localeSetting === opt.value
                return (
                  <VStack key={opt.value} spacing={0} frame={{ maxWidth: "infinity" }}>
                    <Button
                      action={() => {
                        HapticFeedback.selection()
                        onChangeLocale(opt.value)
                      }}
                      buttonStyle="plain"
                      frame={{ maxWidth: "infinity" }}
                    >
                      <HStack
                        spacing={12}
                        padding={{ horizontal: 16, vertical: 14 }}
                        frame={{ maxWidth: "infinity", minHeight: 54 }}
                        background="rgba(0, 0, 0, 0.001)"
                      >
                        <Text font={15} foregroundStyle={palette.fg}>
                          {opt.label}
                        </Text>
                        <Spacer />
                        <Image
                          systemName={selected ? "largecircle.fill.circle" : "circle"}
                          font={19}
                          foregroundStyle={selected ? palette.accent : palette.subtle}
                        />
                      </HStack>
                    </Button>
                    {idx < langOptions.length - 1 ? (
                      <HStack padding={{ horizontal: 16 }} frame={{ maxWidth: "infinity" }}>
                        <Rectangle fill={palette.border} frame={{ maxWidth: "infinity", height: 1 }} />
                      </HStack>
                    ) : null}
                  </VStack>
                )
              })}
            </YoursSurfaceCard>
          </VStack>
        </PageScroll>
      </VStack>
    )
  }

  if (subView === "settings") {
    const currentLangLabel =
      localeSetting === "system"
        ? t(locale, "languageSystem")
        : localeSetting === "zh"
          ? "简体中文"
          : localeSetting === "en"
            ? "English"
            : "日本語"
    const dividerColor = hairlineColor(palette)

    return (
      <VStack
        spacing={0}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
      >
        <YoursSubPageBar
          title={t(locale, "settingsTitle")}
          palette={palette}
          onBack={() => setSubView("main")}
        />
        <PageScroll palette={palette}>
          <VStack
            alignment="leading"
            spacing={0}
            padding={{
              leading: LAYOUT.pageInset,
              trailing: LAYOUT.pageInset,
              top: 8,
              bottom: 28,
            }}
          >
            <YoursSurfaceCard padding={0} palette={palette}>
              <YoursProfileRow
                icon="moon"
                title={t(locale, "appearanceTitle")}
                showChevron={false}
                trailing={
                  <AppearanceSegmentedControl
                    mode={themeMode}
                    locale={locale}
                    palette={palette}
                    onChanged={onChangeThemeMode}
                  />
                }
                palette={palette}
              />
              <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
              <YoursProfileRow
                icon="globe"
                title={t(locale, "language")}
                trailingValue={currentLangLabel}
                palette={palette}
                onTap={() => setSubView("language")}
              />
            </YoursSurfaceCard>
          </VStack>
        </PageScroll>
      </VStack>
    )
  }

  // Main Profile Tab
  const sinceText = formatProfileSinceText(
    summary.firstWorkoutDayKey,
    summary.totalWorkoutDays,
    locale
  )
  const backupTrailing = formatShortBackupTrailing(dataActions.lastBackupAt, new Date(), locale)
  const dividerColor = hairlineColor(palette)

  return (
    <PageScroll palette={palette}>
      <VStack
        alignment="leading"
        spacing={0}
        padding={{
          leading: LAYOUT.pageInset,
          trailing: LAYOUT.pageInset,
          top: 12,
          bottom: 28,
        }}
      >
        {/* YoursPageHeader */}
        <HStack padding={{ bottom: 14 }}>
          <Text font={28} fontWeight="bold" foregroundStyle={palette.fg}>
            {t(locale, "profileTitle")}
          </Text>
          <Spacer />
        </HStack>

        {/* YoursProfileCompanionCard */}
        <YoursSurfaceCard padding={18} palette={palette}>
          <HStack alignment="bottom" spacing={12} frame={{ maxWidth: "infinity" }}>
            <Text
              font={14}
              fontWeight="bold"
              foregroundStyle={palette.muted}
              padding={{ bottom: 4 }}
            >
              {t(locale, "profileCompanionPrefix")}
            </Text>
            <Spacer />
            <HStack alignment="bottom" spacing={4}>
              <YoursRollingNumber
                value={summary.totalWorkoutDays}
                fontSize={34}
                lineHeight={34}
                color={palette.fg}
                reduceMotion={reduceMotion}
              />
              <Text
                font={13}
                fontWeight="heavy"
                foregroundStyle={palette.muted}
                padding={{ bottom: 3 }}
              >
                {t(locale, "profileDaysUnit")}
              </Text>
            </HStack>
          </HStack>
          {sinceText ? (
            <Text
              font={12}
              fontWeight="bold"
              foregroundStyle={palette.subtle}
              padding={{ top: 6 }}
            >
              {sinceText}
            </Text>
          ) : null}
        </YoursSurfaceCard>

        <VStack frame={{ height: 14 }} />

        {/* YoursProfileVolumeCard */}
        <VStack
          alignment="center"
          spacing={0}
          padding={{ leading: 16, trailing: 16, top: 16, bottom: 18 }}
          frame={{ maxWidth: "infinity" }}
          background={palette.surface}
          clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}
          overlay={<CardBorderOverlay radius={24} color={palette.border} />}
        >
          <Text
            font={12}
            fontWeight="heavy"
            kerning={0.48}
            foregroundStyle={palette.muted}
          >
            {t(locale, "profileVolumeTitle")}
          </Text>
          <VStack frame={{ height: 12 }} />
          <HStack alignment="bottom" spacing={6}>
            <YoursRollingNumber
              value={summary.volumeByRange[volumeRange]}
              fontSize={58}
              lineHeight={58}
              letterSpacing={-0.58}
              color={palette.fg}
              reduceMotion={reduceMotion}
            />
            <Text
              font={20}
              fontWeight="heavy"
              fontWidth="condensed"
              foregroundStyle={palette.muted}
              padding={{ bottom: 6 }}
            >
              {t(locale, "workoutUnitKg")}
            </Text>
          </HStack>
          <VStack frame={{ height: 18 }} />
          <VStack frame={{ width: 238 }}>
            <YoursGlassTabs
              options={[
                { value: "day", label: t(locale, "profileRangeDay") },
                { value: "week", label: t(locale, "profileRangeWeek") },
                { value: "month", label: t(locale, "profileRangeMonth") },
                { value: "year", label: t(locale, "profileRangeYear") },
              ]}
              selected={volumeRange}
              onSelect={onChangeVolumeRange}
            />
          </VStack>
        </VStack>

        <VStack frame={{ height: 14 }} />

        {/* Group 1: Data Management, Skills, About Yours */}
        <YoursSurfaceCard padding={0} palette={palette}>
          <YoursProfileRow
            icon="externaldrive"
            title={t(locale, "dataManagement")}
            trailingValue={backupTrailing}
            palette={palette}
            onTap={() => setSubView("data")}
          />
          <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
          <YoursProfileRow
            icon="folder.badge.plus"
            title={t(locale, "profileSkillsTitle")}
            palette={palette}
            onTap={() => setSubView("skills")}
          />
          <Rectangle fill={dividerColor} frame={{ maxWidth: "infinity", height: 1 }} />
          <YoursProfileRow
            icon="info.circle"
            title={t(locale, "aboutYours")}
            trailingValue={APP_VERSION}
            trailingNumeric={true}
            palette={palette}
            onTap={() => onOpenSheet("about")}
          />
        </YoursSurfaceCard>

        <VStack frame={{ height: 14 }} />

        {/* Group 2: Settings */}
        <YoursSurfaceCard padding={0} palette={palette}>
          <YoursProfileRow
            icon="gearshape"
            title={t(locale, "settingsTitle")}
            palette={palette}
            onTap={() => setSubView("settings")}
          />
        </YoursSurfaceCard>

        <Button action={onExit} buttonStyle="plain" padding={{ top: 20 }}>
          <Text font={16} fontWeight="semibold" foregroundStyle={palette.fg}
            frame={{ maxWidth: "infinity", minHeight: 48 }}
            glassEffect={{ glass: UIGlass.regular().interactive(true), shape: { type: "capsule", style: "continuous" } }}
          >
            {uiText(locale, "退出有思", "Exit Yours", "Yoursを終了")}
          </Text>
        </Button>
      </VStack>
    </PageScroll>
  )
}
