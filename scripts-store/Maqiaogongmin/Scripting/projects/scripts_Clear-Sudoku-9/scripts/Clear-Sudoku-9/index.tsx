import {
  Capsule,
  HStack,
  Image,
  Navigation,
  NavigationStack,
  RoundedRectangle,
  Script,
  Spacer,
  Text,
  VStack,
  ZStack,
  useColorScheme,
  useEffect,
  useState,
} from "scripting"
import { Board } from "./components/Board"
import {
  AchievementsModal,
  DailyChallengeModal,
  NewGameModal,
  SettingsModal,
  StatisticsModal,
} from "./components/Modals"
import {
  loadCurrentGame,
  loadDailyCompletions,
  loadSettings,
  loadStats,
  loadUnlockedAchievements,
  saveCurrentGame,
  saveDailyCompletions,
  saveSettings,
  saveStats,
  saveUnlockedAchievements,
} from "./storage"
import {
  countEmptyCells,
  countRemainingByDigit,
  findHintIndex,
  generateDailyPuzzle,
  generatePuzzle,
  getRelatedIndices,
  isBoardSolved,
} from "./sudoku"
import {
  DIFFICULTY_META,
  Difficulty,
  GameSettings,
  GameStats,
  SavedGame,
  UndoEntry,
  formatTime,
  getPalette,
  isZh,
} from "./types"

function createFreshGame(
  difficulty: Difficulty,
  opts?: {
    isDaily?: boolean
    dailyKey?: string | null
    puzzle?: number[]
    solution?: number[]
  }
): SavedGame {
  const generated =
    opts?.puzzle && opts?.solution
      ? { puzzle: opts.puzzle, solution: opts.solution }
      : generatePuzzle(difficulty)
  return {
    difficulty,
    puzzle: generated.puzzle,
    solution: generated.solution,
    board: generated.puzzle.slice(),
    notes: Array.from({ length: 81 }, () => []),
    elapsedSeconds: 0,
    mistakes: 0,
    hintsUsed: 0,
    usedNotes: false,
    isCompleted: false,
    isDaily: Boolean(opts?.isDaily),
    dailyKey: opts?.dailyKey ?? null,
    undoStack: [],
  }
}

function getScreenWidth(): number {
  try {
    if (
      typeof Device !== "undefined" &&
      Device.screen &&
      typeof Device.screen.width === "number" &&
      Device.screen.width > 0
    ) {
      return Device.screen.width
    }
  } catch {
    // fallback below
  }
  return 390
}

function ClearSudokuApp() {
  const dismiss = Navigation.useDismiss()
  const systemScheme = useColorScheme()
  const systemIsDark = systemScheme !== "light"

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings())
  const [stats, setStats] = useState<GameStats>(() => loadStats())
  const [unlockedIds, setUnlockedIds] = useState<string[]>(() =>
    loadUnlockedAchievements()
  )
  const [dailyCompletions, setDailyCompletions] = useState<
    Record<string, boolean>
  >(() => loadDailyCompletions())
  const [game, setGame] = useState<SavedGame>(() => {
    const existing = loadCurrentGame()
    if (existing) return existing
    const fresh = createFreshGame("medium")
    saveCurrentGame(fresh)
    return fresh
  })
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [notesMode, setNotesMode] = useState(false)

  const palette = getPalette(settings.theme, systemIsDark)
  const zh = isZh(settings.language)
  const diffMeta = DIFFICULTY_META[game.difficulty]

  const screenWidth = getScreenWidth()
  const horizontalPadding = 12
  const contentWidth = Math.min(
    430,
    Math.max(280, screenWidth - horizontalPadding * 2)
  )
  const boardSize = contentWidth
  const progressTrackWidth = Math.max(120, contentWidth - 42)
  const keyWidth = Math.min(64, Math.floor((contentWidth - 32) / 5))
  const keyHeight = Math.min(64, keyWidth + 2)
  const actionBtnWidth = Math.floor((contentWidth - 24) / 4)

  const remainingByDigit = countRemainingByDigit(game.board)
  const emptyCount = countEmptyCells(game.board)
  const totalEmptyStart = countEmptyCells(game.puzzle)
  const filledProgress =
    totalEmptyStart > 0
      ? Math.max(
          0,
          Math.min(1, (totalEmptyStart - emptyCount) / totalEmptyStart)
        )
      : 1

  const triggerHaptic = (
    kind: "selection" | "light" | "warning" | "error" | "success"
  ) => {
    if (settings.muteSounds) return
    try {
      if (kind === "selection") HapticFeedback.selection()
      else if (kind === "light") HapticFeedback.lightImpact()
      else if (kind === "warning") HapticFeedback.notificationWarning()
      else if (kind === "error") HapticFeedback.notificationError()
      else if (kind === "success") HapticFeedback.notificationSuccess()
    } catch {
      // ignore if unavailable
    }
  }

  // Timer tick every second while game is active
  useEffect(() => {
    if (game.isCompleted) return
    const timer = setInterval(() => {
      setGame((prev) => {
        if (prev.isCompleted) return prev
        const next = { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }
        if (next.elapsedSeconds % 5 === 0) {
          saveCurrentGame(next)
        }
        return next
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [game.isCompleted])

  const commitGame = (next: SavedGame) => {
    setGame(next)
    saveCurrentGame(next)
  }

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next)
    saveSettings(next)
  }

  const recordNewGamePlayed = (difficulty: Difficulty) => {
    setStats((prev) => {
      const next: GameStats = {
        ...prev,
        totalGames: prev.totalGames + 1,
        byDifficulty: {
          ...prev.byDifficulty,
          [difficulty]: {
            ...prev.byDifficulty[difficulty],
            played: prev.byDifficulty[difficulty].played + 1,
          },
        },
      }
      saveStats(next)
      return next
    })
  }

  const startNewGame = (difficulty: Difficulty) => {
    triggerHaptic("light")
    const fresh = createFreshGame(difficulty)
    commitGame(fresh)
    recordNewGamePlayed(difficulty)
    setSelectedIndex(null)
    setNotesMode(false)
  }

  const startDailyChallenge = (dateKey: string) => {
    triggerHaptic("light")
    const { difficulty, puzzle, solution } = generateDailyPuzzle(dateKey)
    const fresh = createFreshGame(difficulty, {
      isDaily: true,
      dailyKey: dateKey,
      puzzle,
      solution,
    })
    commitGame(fresh)
    recordNewGamePlayed(difficulty)
    setSelectedIndex(null)
    setNotesMode(false)
  }

  const handleWin = async (finishedGame: SavedGame) => {
    triggerHaptic("success")
    const isPerfect =
      finishedGame.mistakes === 0 && finishedGame.hintsUsed === 0
    const earnedStars = isPerfect ? 3 : finishedGame.mistakes <= 2 ? 2 : 1

    const prevDiff = stats.byDifficulty[finishedGame.difficulty]
    const nextDiffWins = prevDiff.wins + 1
    const nextDiffPlayed = Math.max(prevDiff.played, nextDiffWins)
    const nextTotalWins = stats.wins + 1
    const nextTotalGames = Math.max(stats.totalGames, nextTotalWins)

    const nextStats: GameStats = {
      ...stats,
      totalGames: nextTotalGames,
      wins: nextTotalWins,
      perfectWins: stats.perfectWins + (isPerfect ? 1 : 0),
      stars: stats.stars + earnedStars,
      byDifficulty: {
        ...stats.byDifficulty,
        [finishedGame.difficulty]: {
          ...prevDiff,
          played: nextDiffPlayed,
          wins: nextDiffWins,
          perfectWins: prevDiff.perfectWins + (isPerfect ? 1 : 0),
          totalTime: prevDiff.totalTime + finishedGame.elapsedSeconds,
          bestTime:
            prevDiff.bestTime === null
              ? finishedGame.elapsedSeconds
              : Math.min(prevDiff.bestTime, finishedGame.elapsedSeconds),
        },
      },
    }
    setStats(nextStats)
    saveStats(nextStats)

    let nextDaily = dailyCompletions
    if (finishedGame.isDaily && finishedGame.dailyKey) {
      nextDaily = { ...dailyCompletions, [finishedGame.dailyKey]: true }
      setDailyCompletions(nextDaily)
      saveDailyCompletions(nextDaily)
    }

    const nextUnlocked = new Set(unlockedIds)
    nextUnlocked.add("first_win")
    if (
      finishedGame.difficulty === "easy" &&
      finishedGame.elapsedSeconds < 180
    ) {
      nextUnlocked.add("speed_demon")
    }
    if (isPerfect) nextUnlocked.add("flawless")
    if (finishedGame.difficulty === "hard" && finishedGame.usedNotes) {
      nextUnlocked.add("note_master")
    }
    if (nextStats.wins >= 10) nextUnlocked.add("marathon")
    if (finishedGame.difficulty === "expert") {
      nextUnlocked.add("expert_explorer")
    }
    const dailyCount = Object.values(nextDaily).filter(Boolean).length
    if (dailyCount >= 1) nextUnlocked.add("daily_starter")
    if (dailyCount >= 7) nextUnlocked.add("perfect_week")
    if (nextStats.stars >= 15) nextUnlocked.add("star_collector")
    if (
      nextStats.byDifficulty.easy.wins > 0 &&
      nextStats.byDifficulty.medium.wins > 0 &&
      nextStats.byDifficulty.hard.wins > 0
    ) {
      nextUnlocked.add("triple_crown")
    }
    const mergedUnlocked = Array.from(nextUnlocked)
    setUnlockedIds(mergedUnlocked)
    saveUnlockedAchievements(mergedUnlocked)

    const title = zh ? "🎉 恭喜通关！" : "🎉 Puzzle Solved!"
    const msg = zh
      ? `难度：${diffMeta.labelZh}\n用时：${formatTime(
          finishedGame.elapsedSeconds
        )}\n错误：${finishedGame.mistakes}  提示：${
          finishedGame.hintsUsed
        }\n获得 ${earnedStars} 颗星星`
      : `Difficulty: ${diffMeta.labelEn}\nTime: ${formatTime(
          finishedGame.elapsedSeconds
        )}\nMistakes: ${finishedGame.mistakes}  Hints: ${
          finishedGame.hintsUsed
        }\nEarned ${earnedStars} star(s)`

    try {
      await Dialog.alert({ title, message: msg })
    } catch {
      // ignore if alert dismissed
    }
  }

  const handleDigitInput = (digit: number) => {
    if (game.isCompleted || selectedIndex === null) {
      triggerHaptic("selection")
      return
    }
    if (game.puzzle[selectedIndex] !== 0) return

    const prevValue = game.board[selectedIndex]
    const prevNotes = (game.notes[selectedIndex] || []).slice()

    if (notesMode) {
      if (prevValue !== 0) return
      const hasNote = prevNotes.includes(digit)
      const newNotes = hasNote
        ? prevNotes.filter((n) => n !== digit)
        : [...prevNotes, digit].sort((a, b) => a - b)

      const nextNotes = game.notes.map((arr, i) =>
        i === selectedIndex ? newNotes : arr
      )
      const undoEntry: UndoEntry = {
        index: selectedIndex,
        prevValue,
        prevNotes,
        newValue: 0,
        newNotes,
      }
      triggerHaptic("selection")
      commitGame({
        ...game,
        notes: nextNotes,
        usedNotes: true,
        undoStack: [...game.undoStack.slice(-59), undoEntry],
      })
      return
    }

    if (prevValue === digit) return

    const nextBoard = game.board.slice()
    nextBoard[selectedIndex] = digit

    const nextNotes = game.notes.map((arr, i) =>
      i === selectedIndex ? [] : arr.slice()
    )
    const affectedNoteIndices: Array<{ index: number; removed: number }> = []

    const isCorrect = digit === game.solution[selectedIndex]
    if (isCorrect && settings.autoRemoveNotes) {
      const related = getRelatedIndices(selectedIndex)
      for (const rIdx of related) {
        if (nextNotes[rIdx].includes(digit)) {
          nextNotes[rIdx] = nextNotes[rIdx].filter((n) => n !== digit)
          affectedNoteIndices.push({ index: rIdx, removed: digit })
        }
      }
    }

    const undoEntry: UndoEntry = {
      index: selectedIndex,
      prevValue,
      prevNotes,
      newValue: digit,
      newNotes: [],
      affectedNoteIndices,
    }

    const nextGame: SavedGame = {
      ...game,
      board: nextBoard,
      notes: nextNotes,
      mistakes: isCorrect ? game.mistakes : game.mistakes + 1,
      undoStack: [...game.undoStack.slice(-59), undoEntry],
    }

    if (isCorrect) {
      triggerHaptic("light")
    } else {
      triggerHaptic("error")
    }

    if (isBoardSolved(nextBoard, game.solution)) {
      const finished = { ...nextGame, isCompleted: true }
      commitGame(finished)
      void handleWin(finished)
    } else {
      commitGame(nextGame)
    }
  }

  const handleUndo = () => {
    if (game.undoStack.length === 0 || game.isCompleted) return
    const last = game.undoStack[game.undoStack.length - 1]
    const nextBoard = game.board.slice()
    nextBoard[last.index] = last.prevValue
    const nextNotes = game.notes.map((arr) => arr.slice())
    nextNotes[last.index] = last.prevNotes.slice()
    if (last.affectedNoteIndices) {
      for (const item of last.affectedNoteIndices) {
        if (!nextNotes[item.index].includes(item.removed)) {
          nextNotes[item.index].push(item.removed)
          nextNotes[item.index].sort((a, b) => a - b)
        }
      }
    }
    triggerHaptic("selection")
    setSelectedIndex(last.index)
    commitGame({
      ...game,
      board: nextBoard,
      notes: nextNotes,
      undoStack: game.undoStack.slice(0, -1),
    })
  }

  const handleClear = () => {
    if (game.isCompleted || selectedIndex === null) return
    if (game.puzzle[selectedIndex] !== 0) return
    const prevValue = game.board[selectedIndex]
    const prevNotes = (game.notes[selectedIndex] || []).slice()
    if (prevValue === 0 && prevNotes.length === 0) return

    const nextBoard = game.board.slice()
    nextBoard[selectedIndex] = 0
    const nextNotes = game.notes.map((arr, i) =>
      i === selectedIndex ? [] : arr
    )
    const undoEntry: UndoEntry = {
      index: selectedIndex,
      prevValue,
      prevNotes,
      newValue: 0,
      newNotes: [],
    }
    triggerHaptic("light")
    commitGame({
      ...game,
      board: nextBoard,
      notes: nextNotes,
      undoStack: [...game.undoStack.slice(-59), undoEntry],
    })
  }

  const handleHint = () => {
    if (game.isCompleted) return
    const targetIdx = findHintIndex(game.board, game.solution, selectedIndex)
    if (targetIdx === null) return

    const prevValue = game.board[targetIdx]
    const prevNotes = (game.notes[targetIdx] || []).slice()
    const correctDigit = game.solution[targetIdx]

    const nextBoard = game.board.slice()
    nextBoard[targetIdx] = correctDigit
    const nextNotes = game.notes.map((arr, i) =>
      i === targetIdx ? [] : arr.slice()
    )
    const affectedNoteIndices: Array<{ index: number; removed: number }> = []
    if (settings.autoRemoveNotes) {
      const related = getRelatedIndices(targetIdx)
      for (const rIdx of related) {
        if (nextNotes[rIdx].includes(correctDigit)) {
          nextNotes[rIdx] = nextNotes[rIdx].filter((n) => n !== correctDigit)
          affectedNoteIndices.push({ index: rIdx, removed: correctDigit })
        }
      }
    }

    const nextGame: SavedGame = {
      ...game,
      board: nextBoard,
      notes: nextNotes,
      hintsUsed: game.hintsUsed + 1,
      undoStack: [
        ...game.undoStack.slice(-59),
        {
          index: targetIdx,
          prevValue,
          prevNotes,
          newValue: correctDigit,
          newNotes: [],
          affectedNoteIndices,
        },
      ],
    }

    setSelectedIndex(targetIdx)
    triggerHaptic("warning")

    if (isBoardSolved(nextBoard, game.solution)) {
      const finished = { ...nextGame, isCompleted: true }
      commitGame(finished)
      void handleWin(finished)
    } else {
      commitGame(nextGame)
    }
  }

  const openNewGame = () => {
    void Navigation.present({
      element: (
        <NewGameModal
          palette={palette}
          theme={settings.theme}
          zh={zh}
          onSelect={startNewGame}
        />
      ),
    })
  }

  const openDaily = () => {
    void Navigation.present({
      element: (
        <DailyChallengeModal
          palette={palette}
          theme={settings.theme}
          zh={zh}
          completions={dailyCompletions}
          onPlayDaily={startDailyChallenge}
        />
      ),
    })
  }

  const openAchievements = () => {
    void Navigation.present({
      element: (
        <AchievementsModal
          palette={palette}
          theme={settings.theme}
          zh={zh}
          unlockedIds={unlockedIds}
        />
      ),
    })
  }

  const openSettings = () => {
    void Navigation.present({
      element: (
        <SettingsModal
          initialSettings={settings}
          onChange={handleSettingsChange}
        />
      ),
    })
  }

  const openStats = () => {
    void Navigation.present({
      element: (
        <StatisticsModal
          palette={palette}
          theme={settings.theme}
          zh={zh}
          stats={stats}
        />
      ),
    })
  }

  const badgeBg = palette.isDark ? diffMeta.badgeBgDark : diffMeta.badgeBgLight
  const badgeBorder = palette.isDark
    ? diffMeta.borderDark
    : diffMeta.borderLight
  const badgeText = diffMeta.color

  const renderNumberKey = (digit: number) => {
    const rem = remainingByDigit[digit]
    const exhausted = rem <= 0
    return (
      <ZStack
        key={`k-${digit}`}
        frame={{ width: keyWidth, height: keyHeight }}
        background={palette.keyBg}
        clipShape={{ type: "rect", cornerRadius: 14 }}
        opacity={exhausted ? 0.34 : 1}
        overlay={
          <RoundedRectangle
            cornerRadius={14}
            stroke={{
              shapeStyle: notesMode ? palette.accentBlue : palette.keyBorder,
              strokeStyle: { lineWidth: notesMode ? 1.4 : 1 },
            }}
          />
        }
        onTapGesture={() => handleDigitInput(digit)}
      >
        <VStack spacing={2}>
          <Text font={24} fontWeight="bold" foregroundStyle={palette.keyText}>
            {String(digit)}
          </Text>
          <Text
            font={11}
            fontWeight="semibold"
            foregroundStyle={palette.keyCount}
          >
            {String(rem)}
          </Text>
        </VStack>
      </ZStack>
    )
  }

  const renderActionBtn = (
    icon: string,
    iconColor: string,
    label: string,
    active: boolean,
    action: () => void
  ) => (
    <ZStack
      frame={{ width: actionBtnWidth, height: 62 }}
      background={active ? palette.actionActiveBg : palette.actionBg}
      clipShape={{ type: "rect", cornerRadius: 14 }}
      overlay={
        <RoundedRectangle
          cornerRadius={14}
          stroke={{
            shapeStyle: active ? palette.accentBlue : palette.actionBorder,
            strokeStyle: { lineWidth: active ? 1.5 : 1 },
          }}
        />
      }
      onTapGesture={action}
    >
      <VStack spacing={4}>
        <Image systemName={icon} foregroundStyle={iconColor} font={20} />
        <Text
          font={12}
          fontWeight={active ? "semibold" : "medium"}
          foregroundStyle={active ? palette.accentBlue : palette.textMuted}
        >
          {label}
        </Text>
      </VStack>
    </ZStack>
  )

  return (
    <NavigationStack
      preferredColorScheme={
        settings.theme === "system"
          ? undefined
          : palette.isDark
            ? "dark"
            : "light"
      }
    >
      <VStack
        spacing={12}
        padding={{ horizontal: horizontalPadding, top: 8, bottom: 16 }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
      >
        {/* Header: Difficulty Pill + Timer + Minimal Close */}
        <HStack
          padding={{ horizontal: 4, top: 2 }}
          frame={{ maxWidth: "infinity" }}
        >
          <ZStack
            padding={{ horizontal: 16, vertical: 7 }}
            background={badgeBg}
            clipShape="capsule"
            overlay={
              <Capsule
                stroke={{
                  shapeStyle: badgeBorder,
                  strokeStyle: { lineWidth: 1 },
                }}
              />
            }
            onTapGesture={openNewGame}
          >
            <Text font={17} fontWeight="bold" foregroundStyle={badgeText}>
              {zh ? diffMeta.labelZh : diffMeta.labelEn}
            </Text>
          </ZStack>
          <Spacer />
          <HStack spacing={12}>
            {settings.showTimer ? (
              <HStack spacing={6}>
                <Image
                  systemName="clock"
                  foregroundStyle={palette.textMuted}
                  font={16}
                />
                <Text
                  font={17}
                  fontWeight="semibold"
                  monospacedDigit={true}
                  foregroundStyle={palette.text}
                >
                  {formatTime(game.elapsedSeconds)}
                </Text>
              </HStack>
            ) : null}
            <ZStack
              frame={{ width: 28, height: 28 }}
              onTapGesture={() => dismiss()}
            >
              <Image
                systemName="xmark.circle.fill"
                foregroundStyle={palette.textMuted}
                font={20}
                opacity={0.75}
              />
            </ZStack>
          </HStack>
        </HStack>

        {/* 5-Icon Toolbar Row (evenly spaced across full width) */}
        <HStack
          padding={{ horizontal: 4, vertical: 4 }}
          frame={{ maxWidth: "infinity" }}
        >
          <ZStack
            frame={{ maxWidth: "infinity", minHeight: 36, maxHeight: 36 }}
            onTapGesture={openDaily}
          >
            <Image
              systemName="calendar"
              foregroundStyle={palette.textMuted}
              font={22}
            />
          </ZStack>
          <ZStack
            frame={{ maxWidth: "infinity", minHeight: 36, maxHeight: 36 }}
            onTapGesture={openAchievements}
          >
            <Image
              systemName="trophy.fill"
              foregroundStyle={palette.accentYellow}
              font={22}
            />
          </ZStack>
          <ZStack
            frame={{ maxWidth: "infinity", minHeight: 36, maxHeight: 36 }}
            onTapGesture={openSettings}
          >
            <Image
              systemName="gearshape.fill"
              foregroundStyle={palette.textMuted}
              font={22}
            />
          </ZStack>
          <ZStack
            frame={{ maxWidth: "infinity", minHeight: 36, maxHeight: 36 }}
            onTapGesture={openStats}
          >
            <Image
              systemName="chart.bar.fill"
              foregroundStyle={palette.textMuted}
              font={22}
            />
          </ZStack>
          <ZStack
            frame={{ maxWidth: "infinity", minHeight: 36, maxHeight: 36 }}
            onTapGesture={openNewGame}
          >
            <Image
              systemName="plus.circle.fill"
              foregroundStyle={palette.accentBlue}
              font={24}
            />
          </ZStack>
        </HStack>

        {/* Progress Bar + Remaining Count */}
        <HStack spacing={10} frame={{ width: contentWidth }}>
          <ZStack
            alignment="leading"
            frame={{ width: progressTrackWidth, height: 7 }}
            background={palette.progressTrack}
            clipShape="capsule"
          >
            <ZStack
              frame={{
                width: Math.max(
                  0,
                  Math.round(progressTrackWidth * filledProgress)
                ),
                height: 7,
              }}
              background={palette.progressFill}
              clipShape="capsule"
            />
          </ZStack>
          <Text
            font={14}
            fontWeight="semibold"
            monospacedDigit={true}
            foregroundStyle={palette.textMuted}
            frame={{ width: 28, alignment: "trailing" }}
          >
            {String(emptyCount)}
          </Text>
        </HStack>

        {/* 9x9 Sudoku Board */}
        <Board
          puzzle={game.puzzle}
          solution={game.solution}
          board={game.board}
          notes={game.notes}
          selectedIndex={selectedIndex}
          settings={settings}
          palette={palette}
          boardSize={boardSize}
          onSelectCell={(idx) => {
            triggerHaptic("selection")
            setSelectedIndex(idx)
          }}
        />

        <Spacer />

        {/* Staggered 2-Row Number Pad (1-5 / 6-9) */}
        <VStack spacing={10}>
          <HStack spacing={8}>{[1, 2, 3, 4, 5].map(renderNumberKey)}</HStack>
          <HStack spacing={8}>{[6, 7, 8, 9].map(renderNumberKey)}</HStack>
        </VStack>

        {/* Bottom 4 Action Buttons */}
        <HStack spacing={8} padding={{ top: 6 }}>
          {renderActionBtn(
            "arrow.uturn.backward",
            game.undoStack.length > 0 ? palette.text : palette.textMuted,
            zh ? "撤销" : "Undo",
            false,
            handleUndo
          )}
          {renderActionBtn(
            "eraser.fill",
            palette.accentOrange,
            zh ? "清除" : "Clear",
            false,
            handleClear
          )}
          {renderActionBtn(
            "pencil",
            palette.accentBlue,
            zh ? "笔记" : "Notes",
            notesMode,
            () => {
              triggerHaptic("selection")
              setNotesMode((m) => !m)
            }
          )}
          {renderActionBtn(
            "lightbulb.fill",
            palette.accentYellow,
            zh ? "提示" : "Hint",
            false,
            handleHint
          )}
        </HStack>
      </VStack>
    </NavigationStack>
  )
}

async function run() {
  await Navigation.present({
    element: <ClearSudokuApp />,
    modalPresentationStyle: "fullScreen",
  })
  Script.exit()
}

run()
