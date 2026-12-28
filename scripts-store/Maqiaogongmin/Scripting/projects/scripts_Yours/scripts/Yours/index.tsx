// 有思 Yours for Scripting — Root Shell & Entrypoint
// Preserves tab state, hosts the in-progress floating workout bubble, handles
// staged restore before opening SQLite, daily backup check, and 5-min auto-sync.

import {
  Button,
  Device,
  HStack,
  Image,
  Label,
  Navigation,
  GeometryReader,
  Script,
  Spacer,
  Tab,
  TabView,
  Text,
  VStack,
  ZStack,
  useEffect,
  useMemo,
  useObservable,
  useState,
} from "scripting"
import { EXERCISE_SEED_ITEMS } from "./assets/exercise-seed"
import { CustomExerciseRepository } from "./data/exercise-repo"
import {
  formatLocalDateKey,
  nowUnixSeconds,
  type CustomExercise,
  type ProfileSummary,
  type VolumeRange,
} from "./data/models"
import { formatDuration } from "./data/stats"
import { LocalTrainingRepository } from "./data/training-repo"
import { resolveLocale, t, uiText, type LocaleSetting } from "./l10n/index"
import {
  ExerciseLibraryPage,
  ExerciseSheetModal,
  type ExerciseSavedEvent,
  type ExerciseSheetRequest,
} from "./pages/exercises"
import { HomePage } from "./pages/home"
import { PlanPage } from "./pages/plan"
import { ProfilePage, type ProfileDataActions, type ProfileSheetKind } from "./pages/profile"
import {
  ProfileAboutSheet,
  ProfileRestoreSheet,
  ProfileServerSettingsSheet,
  type PickedBackupInfo,
} from "./pages/profile-sheets"
import { WorkoutModePage } from "./pages/workout"
import {
  clearServerToken,
  createBackupFsAdapter,
  createStorageAdapter,
  createVaultFsAdapter,
  getICloudBackupStatus,
  getServerToken,
  getYoursDataDir,
  getYoursTempDir,
  openYoursDatabases,
  setServerToken,
} from "./runtime/scripting-adapters"
import {
  applyStagedRestoreIfPending,
  createBackupZip,
  joinPath,
  activeDataDir,
  restoreLive,
  TRAINING_DB_FILENAME,
} from "./transfer/backup-v1"
import {
  getOrCreateDeviceId,
  PREF_KEYS,
  shouldRunDailyBackup,
  type ThemeModeSetting,
} from "./transfer/preferences"
import {
  createFetchSyncTransport,
  runServerSync,
  shouldAutoSync,
} from "./transfer/server-sync-v2"
import { exportVault, importVaultInbox } from "./transfer/vault-v1"
import { useClock } from "./ui/workout-components"
import { YoursBrandMark, YoursSideRail, YoursTabIcon } from "./ui/glass"
import { getPalette, LAYOUT, TYPOGRAPHY } from "./ui/theme"
import { evaluateRestTimer, formatRestCountdown, OVERTIME_HAPTIC_GAP_MS } from "./workout/rest-timer"
import { WorkoutSessionController } from "./workout/session-controller"


function emptySummary(): ProfileSummary {
  return {
    firstWorkoutDayKey: null,
    totalWorkoutDays: 0,
    volumeByRange: { day: 0, week: 0, month: 0, year: 0 },
  }
}

function WorkoutBubble({ controller, locale, palette, isLandscapeTablet, onOpen }: {
  controller: WorkoutSessionController
  locale: ReturnType<typeof resolveLocale>
  palette: ReturnType<typeof getPalette>
  isLandscapeTablet: boolean
  onOpen: () => void
}) {
  const restEval = controller.restTimer.active
    ? evaluateRestTimer(controller.restTimer, Date.now()).snapshot
    : null

  const isRestingBubble = Boolean(restEval?.active && !controller.finished)
  const isOvertimeBubble = Boolean(isRestingBubble && restEval?.isOvertime)
  const bubbleColor = isOvertimeBubble ? palette.success : palette.accent
  const bubbleLabel = isOvertimeBubble
    ? t(locale, "workoutRestBubbleOver")
    : isRestingBubble && restEval
      ? t(locale, "workoutRestBubble", { time: formatRestCountdown(restEval.remainingSeconds) })
      : formatDuration(controller.elapsedSeconds)

  useClock(!isOvertimeBubble)
  return (
    <HStack
      frame={{ maxWidth: "infinity" }}
      padding={{
        trailing: 18,
        bottom: isLandscapeTablet ? 18 : 88,
      }}
    >
      <Spacer />
      <Button action={onOpen} buttonStyle="plain">
        <HStack
          spacing={7}
          padding={{ horizontal: 14, vertical: 10 }}
          glassEffect={{
            glass: UIGlass.regular().tint(bubbleColor).interactive(true),
            shape: { type: "capsule", style: "continuous" },
          }}
          shadow={{ color: "rgba(0, 0, 0, 0.25)", radius: 10, y: 4 }}
        >
          <Image
            systemName={isOvertimeBubble ? "bolt.fill" : "timer"}
            font={16}
            foregroundStyle="#FFFFFF"
          />
          <Text
            font={TYPOGRAPHY.body}
            fontWeight="black"
            foregroundStyle="#FFFFFF"
            monospacedDigit={true}
          >
            {bubbleLabel}
          </Text>
        </HStack>
      </Button>
    </HStack>
  )
}

function YoursRoot({ wide }: { wide: boolean }) {
  const [dir, setDir] = useState(() => activeDataDir(getYoursDataDir(), createStorageAdapter()))
  return <YoursApp key={dir} dataDir={dir} isLandscapeTablet={wide} reload={setDir} />
}

function YoursApp({ isLandscapeTablet, dataDir, reload }: { isLandscapeTablet: boolean; dataDir: string; reload: (dir: string) => void }) {
  const store = useMemo(() => createStorageAdapter(), [])
  const backupFs = useMemo(() => createBackupFsAdapter(), [])
  const vaultFs = useMemo(() => createVaultFsAdapter(), [])
  const dismiss = Navigation.useDismiss()
  const tempDir = useMemo(() => getYoursTempDir(), [])

  const [ready, setReady] = useState(false)
  const [initError, setInitError] = useState<string | null>(null)
  const tab = useObservable("home")
  const [workoutPresented, setWorkoutPresented] = useState(false)

  const [themeMode, setThemeMode] = useState<ThemeModeSetting>(
    () => (store.get<ThemeModeSetting>(PREF_KEYS.themeMode) ?? "system")
  )
  const [localeSetting, setLocaleSetting] = useState<LocaleSetting>(
    () => (store.get<LocaleSetting>(PREF_KEYS.locale) ?? "system")
  )
  const [reduceMotion, setReduceMotion] = useState<boolean>(
    () => Boolean(store.get<boolean>(PREF_KEYS.reduceMotion) ?? false)
  )
  const [showCalendar, setShowCalendar] = useState<boolean>(
    () => store.get<boolean>(PREF_KEYS.homeShowCalendar) ?? true
  )
  const [volumeRange, setVolumeRange] = useState<VolumeRange>(
    () => (store.get<VolumeRange>(PREF_KEYS.volumeRange) ?? "week")
  )

  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    formatLocalDateKey(nowUnixSeconds())
  )
  const [openPosterOnHome, setOpenPosterOnHome] = useState(false)
  const [routines, setRoutines] = useState<Awaited<ReturnType<LocalTrainingRepository["listRoutines"]>>>([])
  const [exercises, setExercises] = useState<CustomExercise[]>([])
  const [dataRevision, setDataRevision] = useState(0)
  const [summary, setSummary] = useState<ProfileSummary>(() => emptySummary())
  const [pendingSyncCount, setPendingSyncCount] = useState(0)
  const [exerciseSheet, setExerciseSheet] = useState<ExerciseSheetRequest | null>(null)
  const [lastSavedExercise, setLastSavedExercise] = useState<ExerciseSavedEvent | null>(null)
  const [deletingExerciseId, setDeletingExerciseId] = useState<number | null>(null)
  const [profileSheet, setProfileSheet] = useState<ProfileSheetKind | null>(null)
  const [serverInitialToken, setServerInitialToken] = useState("")
  const [serverStatusError, setServerStatusError] = useState<string | null>(null)
  const [, setPrefsRevision] = useState(0)
  const [, setSessionRevision] = useState(0)

  const [repos, setRepos] = useState<{
    trainingRepo: LocalTrainingRepository
    exerciseRepo: CustomExerciseRepository
    controller: WorkoutSessionController
  } | null>(null)

  const systemLang = (Device as unknown as { systemLanguage?: string }).systemLanguage
  const locale = resolveLocale(localeSetting, systemLang)
  const isDarkSystem = Device.colorScheme === "dark"
  const palette = getPalette(themeMode, isDarkSystem)

  async function refreshAll(
    trainingRepo: LocalTrainingRepository,
    exerciseRepo: CustomExerciseRepository,
  ) {
    const [rList, eList, pending] = await Promise.all([
      trainingRepo.listRoutines({ includeArchived: true }),
      exerciseRepo.listExercises(),
      trainingRepo.countPendingSyncEvents(),
    ])
    setRoutines(rList)
    setExercises(eList)
    setDataRevision(n => n + 1)
    setPendingSyncCount(pending)
    return pending
  }

  useEffect(() => {
    let mounted = true
    void (async () => {
      try {
        // Apply any staged backup restore BEFORE opening SQLite connections
        const restore = await applyStagedRestoreIfPending(backupFs, dataDir, tempDir, store)
        if (restore.error) throw new Error(restore.error)
        if (restore.applied) {
          setThemeMode(store.get<ThemeModeSetting>(PREF_KEYS.themeMode) ?? themeMode)
          setLocaleSetting(store.get<LocaleSetting>(PREF_KEYS.locale) ?? localeSetting)
          setVolumeRange(store.get<VolumeRange>(PREF_KEYS.volumeRange) ?? volumeRange)
          setShowCalendar(store.get<boolean>(PREF_KEYS.homeShowCalendar) ?? showCalendar)
          setReduceMotion(store.get<boolean>(PREF_KEYS.reduceMotion) ?? reduceMotion)
        }

        const { trainingDb, exerciseDb } = await openYoursDatabases(dataDir)
        const deviceId = getOrCreateDeviceId(store)
        const trainingRepo = new LocalTrainingRepository(trainingDb, () => deviceId)
        const exerciseRepo = new CustomExerciseRepository(exerciseDb)
        await exerciseRepo.seedIfEmpty(EXERCISE_SEED_ITEMS)

        const controller = new WorkoutSessionController({
          repo: trainingRepo,
          onRestOvertimeHaptic: () => {
            HapticFeedback.heavyImpact()
            setTimeout(() => HapticFeedback.heavyImpact(), OVERTIME_HAPTIC_GAP_MS)
          },
          onChange: () => {
            if (mounted) setSessionRevision((n) => n + 1)
          },
        })

        // Resume last in-progress session if it has logs or drafts
        const resumable = await trainingRepo.findResumableSession()
        if (resumable) {
          controller.load(resumable.session, resumable.logs, resumable.drafts)
        }

        if (!mounted) return
        setRepos({ trainingRepo, exerciseRepo, controller })
        const pending = await refreshAll(trainingRepo, exerciseRepo)
        setReady(true)

        // Daily backup check (non-blocking)
        const todayKey = formatLocalDateKey(nowUnixSeconds())
        if (shouldRunDailyBackup(store, todayKey, pending > 0)) {
          const autoZip = joinPath(dataDir, "yours-daily-backup.zip")
          void createBackupZip({
            fs: backupFs,
            dataDir,
            tempDir,
            outputZipPath: autoZip,
            store,
            vacuumSnapshot: async (dbName, targetPath) => {
              const db = dbName === TRAINING_DB_FILENAME ? trainingDb : exerciseDb
              await db.execute(`VACUUM INTO '${targetPath.replace(/'/g, "''")}'`)
            },
          }).catch(() => {})
        }

        // 5-min throttled auto-sync check (non-blocking)
        if (shouldAutoSync(store)) {
          void runServerSync({
            store,
            trainingRepo,
            exerciseRepo,
            transport: createFetchSyncTransport(),
            getToken: getServerToken,
          }).then(async (res) => {
            if (mounted && res.appliedCount > 0) {
              await refreshAll(trainingRepo, exerciseRepo)
            }
          })
        }
      } catch (err) {
        if (mounted) {
          setInitError(err instanceof Error ? err.message : String(err))
        }
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  const [summaryError, setSummaryError] = useState("")
  const [summaryRevision, setSummaryRevision] = useState(-1)
  useEffect(() => {
    if (!repos || tab.value !== "profile" || summaryRevision === dataRevision) return
    let active = true
    setSummaryError("")
    void repos.trainingRepo.getProfileSummary(nowUnixSeconds()).then(result => {
      if (active) {
        setSummary(result)
        setSummaryRevision(dataRevision)
      }
    }).catch(err => { if (active) setSummaryError(String(err)) })
    return () => { active = false }
  }, [repos, tab.value, dataRevision, summaryRevision])

  if (initError) {
    return (
      <VStack
        spacing={12}
        padding={24}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
      >
        <Text font="headline" foregroundStyle={palette.danger}>
          {uiText(locale, "启动失败", "Failed to launch", "起動に失敗しました")}
        </Text>
        <Text font="caption" foregroundStyle={palette.muted}>
          {initError}
        </Text>
        <Button
          title={uiText(locale, "退出", "Exit", "終了")}
          action={() => dismiss()}
          buttonStyle="bordered"
        />
      </VStack>
    )
  }

  if (!ready || !repos) {
    return (
      <VStack
        spacing={12}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
      >
        <YoursBrandMark size={64} palette={palette} />
        <Text font={TYPOGRAPHY.cardTitle} fontWeight="heavy" foregroundStyle={palette.fg}>
          {t(locale, "appName")}
        </Text>
        <Text font={TYPOGRAPHY.bodyMuted} foregroundStyle={palette.muted}>
          {uiText(locale, "正在加载本地数据…", "Loading local data…", "ローカルデータを読み込み中…")}
        </Text>
      </VStack>
    )
  }

  const { trainingRepo, exerciseRepo, controller } = repos

  const activeSummary = controller.isActive
    ? (() => {
        const s = controller.getSummaryCounts()
        return {
          dayName:
            controller.session?.dayNameSnapshot ||
            uiText(locale, "训练中", "In Progress", "トレーニング中"),
          doneSets: s.doneStandardSets + s.doneFreeRecords,
          totalSets: controller.flatSets.length,
        }
      })()
    : null

  const iCloudStatus = getICloudBackupStatus()

  function fileNameOf(p: string): string {
    const clean = p.replace(/\\/g, "/")
    const idx = clean.lastIndexOf("/")
    return idx >= 0 ? clean.slice(idx + 1) : clean
  }

  function fileModifiedMs(p: string): number | null {
    try {
      const stat = FileManager.statSync(p)
      const mod = (stat as unknown as { modificationDate?: Date | number }).modificationDate
      if (mod instanceof Date) return mod.getTime()
      if (typeof mod === "number") return mod
      return null
    } catch {
      return null
    }
  }

  async function ensureVaultPath(): Promise<string | null> {
    let bmId = store.get<string>(PREF_KEYS.vaultBookmarkId)
    if (!bmId) {
      const bm = await DocumentPicker.pickDirectoryBookmark()
      if (!bm) return null
      store.set(PREF_KEYS.vaultBookmarkId, bm.bookmarkName)
      store.set(PREF_KEYS.vaultDisplayName, bm.bookmarkName || bm.path)
      bmId = bm.bookmarkName
      setPrefsRevision((n) => n + 1)
    }
    return FileManager.bookmarkedPath(bmId) ?? null
  }

  const dataActions: ProfileDataActions = {
    lastBackupAt: store.get<string>(PREF_KEYS.lastBackupAt) ?? null,
    lastICloudExportedAt: store.get<string>(PREF_KEYS.lastICloudExportedAt) ?? null,
    lastVaultExportedAt: store.get<string>(PREF_KEYS.lastVaultExportedAt) ?? null,
    iCloudStatus,
    pendingSyncCount,
    serverUrl: store.get<string>(PREF_KEYS.serverUrl) ?? "",
    serverLatestBackupAt: store.get<string>(PREF_KEYS.serverLastBackupAt) ?? null,
    serverStatusError,
    async onBackupAndShare() {
      const zipPath = joinPath(dataDir, `yours-backup-${Date.now()}.zip`)
      await createBackupZip({
        fs: backupFs,
        dataDir,
        tempDir,
        outputZipPath: zipPath,
        store,
      })
      store.set(PREF_KEYS.lastBackupAt, new Date().toISOString())
      setPrefsRevision((n) => n + 1)
      await ShareSheet.present([zipPath])
      return {
        message: t(locale, "profileBackupCreated", { name: fileNameOf(zipPath) }),
        tone: "success",
      }
    },
    async onExportBackupToICloud() {
      const status = getICloudBackupStatus()
      if (!status.available || !status.dirPath) {
        return {
          message:
            status.state === "signedOut"
              ? t(locale, "profileICloudSignedOut")
              : t(locale, "profileICloudContainerUnavailable"),
          tone: "muted",
        }
      }
      await FileManager.createDirectory(status.dirPath, true)
      const fileName = `yours-backup-${Date.now()}.zip`
      const zipPath = joinPath(status.dirPath, fileName)
      await createBackupZip({
        fs: backupFs,
        dataDir,
        tempDir,
        outputZipPath: zipPath,
        store,
      })
      const nowIso = new Date().toISOString()
      store.set(PREF_KEYS.lastBackupAt, nowIso)
      store.set(PREF_KEYS.lastICloudExportedAt, nowIso)
      setPrefsRevision((n) => n + 1)
      return {
        message: t(locale, "profileBackupExportedICloud", { name: fileName }),
        tone: "success",
      }
    },
    async onPickBackupFile(): Promise<PickedBackupInfo | null> {
      const picked = await DocumentPicker.pickFiles({
        types: ["public.zip-archive"],
      })
      if (!picked || picked.length === 0) return null
      const p = picked[0]
      return {
        path: p,
        name: fileNameOf(p),
        modifiedAtMs: fileModifiedMs(p),
        fromICloud: false,
      }
    },
    async onPickICloudBackup(): Promise<PickedBackupInfo | null> {
      const status = getICloudBackupStatus()
      if (!status.available || !status.dirPath || !FileManager.existsSync(status.dirPath)) {
        return null
      }
      const entries = await FileManager.readDirectory(status.dirPath)
      const zips = entries
        .filter((f) => f.toLowerCase().endsWith(".zip"))
        .map((f) => {
          const full = joinPath(status.dirPath!, f)
          return { path: full, name: f, modifiedAtMs: fileModifiedMs(full), fromICloud: true }
        })
        .sort((a, b) => (b.modifiedAtMs ?? 0) - (a.modifiedAtMs ?? 0))
      return zips[0] ?? null
    },
    async onRestoreBackupFile(picked) {
      const safetyName = `yours-safety-${Date.now()}.zip`
      const safetyZip = joinPath(dataDir, safetyName)
      await createBackupZip({
        fs: backupFs,
        dataDir,
        tempDir,
        outputZipPath: safetyZip,
        store,
      })
      await restoreLive(backupFs, getYoursDataDir(), tempDir, picked.path, store, async dir => {
        const { trainingDb, exerciseDb } = await openYoursDatabases(dir)
        const training = new LocalTrainingRepository(trainingDb, () => getOrCreateDeviceId(store))
        await training.getDailyRecords(0, nowUnixSeconds() + 86400)
        await new CustomExerciseRepository(exerciseDb).listExercises()
      })
      return { safetyBackupName: safetyName }
    },
    async onExportVault() {
      const vaultPath = await ensureVaultPath()
      if (!vaultPath) {
        return {
          message: t(locale, "profileVaultExportFailed", {
            error: uiText(locale, "未选择目录", "No folder selected", "フォルダ未選択"),
          }),
          tone: "muted",
        }
      }
      const res = await exportVault(vaultFs, vaultPath, trainingRepo, exerciseRepo)
      store.set(PREF_KEYS.lastVaultExportedAt, new Date().toISOString())
      setPrefsRevision((n) => n + 1)
      return {
        message: t(locale, "profileVaultExportSummary", {
          plans: res.planCount,
          workouts: res.workoutCount,
          exercises: res.exerciseCount,
        }),
        tone: "success",
      }
    },
    async onImportVaultInbox() {
      const vaultPath = await ensureVaultPath()
      if (!vaultPath) {
        return {
          message: t(locale, "profileVaultImportFailed", {
            error: uiText(locale, "未选择目录", "No folder selected", "フォルダ未選択"),
          }),
          tone: "muted",
        }
      }
      const res = await importVaultInbox(vaultFs, vaultPath, trainingRepo, exerciseRepo)
      await refreshAll(trainingRepo, exerciseRepo)
      const failed = res.fileResults.filter((f) => f.status === "failed").length
      if (res.importedPlans === 0 && res.importedExercises === 0 && failed === 0) {
        return {
          message: t(locale, "profileVaultImportNoFiles", { sources: "inbox/" }),
          tone: "muted",
        }
      }
      const skippedText = failed > 0 ? t(locale, "profileSkippedFiles", { count: failed }) : ""
      return {
        message: t(locale, "profileVaultImportSummary", {
          plans: res.importedPlans,
          exercises: res.importedExercises,
          skipped: skippedText,
        }),
        tone: failed > 0 && res.importedPlans === 0 && res.importedExercises === 0 ? "danger" : "success",
      }
    },
    async onTestServerConnection(draft) {
      try {
        const status = await createFetchSyncTransport().getStatus(draft.baseUrl, draft.apiToken)
        setServerStatusError(null)
        return {
          available: true,
          eventCount: status.latestSeq,
          protocolVersion: status.protocolVersion,
          latestBackupAt: null,
        }
      } catch (err) {
        return {
          available: false,
          eventCount: 0,
          errorMessage: err instanceof Error ? err.message : String(err),
        }
      }
    },
    async onCopyServerDiagnostics(draft) {
      const lines = [
        "Yours server sync diagnostics",
        `generatedAt: ${new Date().toISOString()}`,
        `baseUrl: ${draft.baseUrl || "(empty)"}`,
        `hasToken: ${Boolean(draft.apiToken.trim())}`,
        `pendingSyncCount: ${pendingSyncCount}`,
        `lastSyncAt: ${store.get<string>(PREF_KEYS.serverLastSyncAt) ?? "(none)"}`,
      ]
      await Pasteboard.setString(lines.join("\n"))
    },
    async onSaveServerSettings(draft, tested) {
      const cleanUrl = draft.baseUrl.trim()
      store.set(PREF_KEYS.serverUrl, cleanUrl)
      store.set(PREF_KEYS.serverEnabled, cleanUrl.length > 0)
      if (!cleanUrl) {
        await clearServerToken()
        store.remove(PREF_KEYS.serverLastBackupAt)
        setServerStatusError(null)
      } else {
        if (draft.apiToken.trim()) {
          await setServerToken(draft.apiToken)
        }
        if (tested?.available) {
          setServerStatusError(null)
        }
      }
      setPrefsRevision((n) => n + 1)
    },
    async onSyncServer() {
      const res = await runServerSync({
        store,
        trainingRepo,
        exerciseRepo,
        transport: createFetchSyncTransport(),
        getToken: getServerToken,
      })
      await refreshAll(trainingRepo, exerciseRepo)
      setPrefsRevision((n) => n + 1)
      return {
        message: res.message,
        tone:
          res.status === "synced"
            ? "success"
            : res.status === "skipped"
              ? "muted"
              : "danger",
      }
    },
  }

  const workoutVisible = workoutPresented && controller.isActive
  const tabs = [
    { key: "home", title: t(locale, "tabHome") },
    { key: "plan", title: t(locale, "tabPlan") },
    { key: "exercises", title: t(locale, "tabExercises") },
    { key: "profile", title: t(locale, "tabProfile") },
  ] as const
  const pages = {
    home: (
          <HomePage
            dataRevision={dataRevision}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            openPosterRequested={openPosterOnHome}
            onOpenPosterRequestHandled={() => setOpenPosterOnHome(false)}
            activeSessionSummary={activeSummary}
            showCalendar={showCalendar}
            onToggleShowCalendar={(v) => {
              setShowCalendar(v)
              store.set(PREF_KEYS.homeShowCalendar, v)
            }}
            repo={trainingRepo}
            exercises={exercises}
            locale={locale}
            palette={palette}
            weatherPaused={reduceMotion || tab.value !== "home" || Boolean(exerciseSheet || profileSheet)}
            onOpenActiveWorkout={() => setWorkoutPresented(true)}
            onDataChanged={async () => { await refreshAll(trainingRepo, exerciseRepo) }}
          />
    ),
    plan: (
          <PlanPage
            routines={routines}
            repo={trainingRepo}
            exercises={exercises}
            locale={locale}
            palette={palette}
            onStartDay={async (routineId, dayId) => {
              const session = await trainingRepo.startSessionFromDay(routineId, dayId)
              controller.load(session, [], [])
              setWorkoutPresented(true)
            }}
            onChanged={async () => { await refreshAll(trainingRepo, exerciseRepo) }}
          />
    ),
    exercises: (
          <ExerciseLibraryPage
            exercises={exercises}
            repo={exerciseRepo}
            locale={locale}
            palette={palette}
            dataImagesDir={joinPath(dataDir, "images/exercises")}
            lastSavedEvent={lastSavedExercise}
            deletingExerciseId={deletingExerciseId}
            onOpenSheet={setExerciseSheet}
            onChanged={async () => { await refreshAll(trainingRepo, exerciseRepo) }}
          />
    ),
    profile: summaryError ? (
      <Button title={`${summaryError} ↻`} action={() => setDataRevision(n => n + 1)} />
    ) : (
          <ProfilePage
            onExit={() => dismiss()}
            summary={summary}
            volumeRange={volumeRange}
            onChangeVolumeRange={(r) => {
              setVolumeRange(r)
              store.set(PREF_KEYS.volumeRange, r)
            }}
            themeMode={themeMode}
            onChangeThemeMode={(m) => {
              setThemeMode(m)
              store.set(PREF_KEYS.themeMode, m)
            }}
            localeSetting={localeSetting}
            locale={locale}
            onChangeLocale={(l) => {
              setLocaleSetting(l)
              store.set(PREF_KEYS.locale, l)
            }}
            reduceMotion={reduceMotion}
            onChangeReduceMotion={(v) => {
              setReduceMotion(v)
              store.set(PREF_KEYS.reduceMotion, v)
            }}
            dataActions={dataActions}
            palette={palette}
            onOpenSheet={(sheet) => {
              if (sheet === "serverSettings") {
                void getServerToken().then((tok) => {
                  setServerInitialToken(tok)
                  setProfileSheet("serverSettings")
                })
                return
              }
              setProfileSheet(sheet)
            }}
          />
    ),
  }
  const content = workoutVisible ? (
    <WorkoutModePage
      controller={controller}
      exercises={exercises}
      locale={locale}
      palette={palette}
      reduceMotion={reduceMotion}
      onMinimize={() => setWorkoutPresented(false)}
      onFinished={async (options) => {
        controller.clear()
        setWorkoutPresented(false)
        await refreshAll(trainingRepo, exerciseRepo)
        if (options?.openPoster) {
          setSelectedDateKey(formatLocalDateKey(nowUnixSeconds()))
          setOpenPosterOnHome(true)
        }
        tab.setValue("home")
      }}
    />
  ) : (
    <HStack spacing={0}>
      {isLandscapeTablet ? (
        <YoursSideRail
          tabs={tabs}
          selected={tab.value}
          onSelect={key => { if (tab.value !== key) tab.setValue(key) }}
          palette={palette}
          reduceMotion={reduceMotion}
        />
      ) : null}
      <TabView selection={tab} tabViewStyle="tabBarOnly" tabBarMinimizeBehavior="never" tint={palette.accent}>
        {tabs.map(({ key, title }) => (
          <Tab key={key} value={key} label={<Label title={title} icon={<YoursTabIcon tabKey={key} />} />}>
            <ZStack toolbarVisibility={{ visibility: isLandscapeTablet ? "hidden" : "visible", bars: ["tabBar"] }}>
              <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
                background={palette.bg} ignoresSafeArea={{ regions: "container", edges: "all" }}
                allowsHitTesting={false} />
              {pages[key]}
            </ZStack>
          </Tab>
        ))}
      </TabView>
    </HStack>
  )

  return (
      <ZStack
        alignment="bottom"
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
        preferredColorScheme={themeMode === "system" ? undefined : themeMode}
      >
        <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background={palette.bg} ignoresSafeArea={{ regions: "container", edges: "all" }} />
        {content}

        {/* Minimized in-progress workout floating bubble positioned clear of tab bar */}
        {!workoutVisible && controller.isActive ? (
          <WorkoutBubble controller={controller} locale={locale} palette={palette}
            isLandscapeTablet={isLandscapeTablet} onOpen={() => setWorkoutPresented(true)} />
        ) : null}

        {/* Root-level floating exercise detail/editor sheet */}
        {exerciseSheet ? (
          <ExerciseSheetModal
            exercise={exerciseSheet.exercise}
            initialName={exerciseSheet.initialName}
            repo={exerciseRepo}
            dataImagesDir={joinPath(dataDir, "images/exercises")}
            locale={locale}
            palette={palette}
            isLandscapeTablet={isLandscapeTablet}
            onDismiss={() => setExerciseSheet(null)}
            onSaved={async (saved) => {
              setExerciseSheet(null)
              await refreshAll(trainingRepo, exerciseRepo)
              setLastSavedExercise({
                id: saved.id,
                bodyPart: saved.bodyPart.trim(),
                token: Date.now(),
              })
            }}
            onDelete={async (ex) => {
              setExerciseSheet(null)
              if (!reduceMotion) {
                setDeletingExerciseId(ex.id)
                await new Promise<void>((r) => setTimeout(() => r(), 320))
              }
              await exerciseRepo.deleteExercise(ex.id)
              setDeletingExerciseId(null)
              await refreshAll(trainingRepo, exerciseRepo)
            }}
          />
        ) : null}

        {/* Root-level Profile floating sheets (cover sidebar / floating tab bar) */}
        {profileSheet === "about" ? (
          <ProfileAboutSheet
            locale={locale}
            palette={palette}
            isLandscapeTablet={isLandscapeTablet}
            onDismiss={() => setProfileSheet(null)}
          />
        ) : profileSheet === "restore" ? (
          <ProfileRestoreSheet
            iCloudStatus={iCloudStatus}
            latestICloudExportedAt={dataActions.lastICloudExportedAt}
            locale={locale}
            palette={palette}
            isLandscapeTablet={isLandscapeTablet}
            onPickFile={dataActions.onPickBackupFile}
            onPickICloud={dataActions.onPickICloudBackup}
            onRestoreFile={dataActions.onRestoreBackupFile}
            onDismiss={() => {
              const next = activeDataDir(getYoursDataDir(), store)
              if (next !== dataDir) reload(next)
              else setProfileSheet(null)
            }}
          />
        ) : profileSheet === "serverSettings" ? (
          <ProfileServerSettingsSheet
            initialUrl={dataActions.serverUrl}
            initialToken={serverInitialToken}
            locale={locale}
            palette={palette}
            isLandscapeTablet={isLandscapeTablet}
            onTestConnection={dataActions.onTestServerConnection}
            onCopyDiagnostics={dataActions.onCopyServerDiagnostics}
            onSave={dataActions.onSaveServerSettings}
            onDismiss={() => setProfileSheet(null)}
          />
        ) : null}
      </ZStack>
  )
}

void (async () => {
  try {
    await Navigation.present({
      element: (
        <GeometryReader>
          {({ size }) => <YoursRoot wide={size.width > size.height && size.height >= LAYOUT.tabletShortestSide} />}
        </GeometryReader>
      ),
      modalPresentationStyle: "fullScreen",
    })
  } finally {
    Script.exit()
  }
})()
