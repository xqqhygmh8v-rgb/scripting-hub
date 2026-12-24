export type Difficulty = "easy" | "medium" | "hard" | "expert"
export type ThemeMode = "system" | "light" | "dark" | "sepia"
export type LanguageMode = "system" | "en" | "zh"

export interface GameSettings {
  theme: ThemeMode
  language: LanguageMode
  highlightSame: boolean
  highlightRelated: boolean
  showMistakes: boolean
  autoRemoveNotes: boolean
  showTimer: boolean
  muteSounds: boolean
}

export interface DifficultyStats {
  played: number
  wins: number
  perfectWins: number
  bestTime: number | null
  totalTime: number
}

export interface GameStats {
  totalGames: number
  wins: number
  perfectWins: number
  stars: number
  byDifficulty: Record<Difficulty, DifficultyStats>
}

export interface UndoEntry {
  index: number
  prevValue: number
  prevNotes: number[]
  newValue: number
  newNotes: number[]
  affectedNoteIndices?: Array<{ index: number; removed: number }>
}

export interface SavedGame {
  difficulty: Difficulty
  puzzle: number[]
  solution: number[]
  board: number[]
  notes: number[][]
  elapsedSeconds: number
  mistakes: number
  hintsUsed: number
  usedNotes: boolean
  isCompleted: boolean
  isDaily: boolean
  dailyKey: string | null
  undoStack: UndoEntry[]
}

export interface AchievementDef {
  id: string
  icon: string
  titleEn: string
  titleZh: string
  descEn: string
  descZh: string
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_win",
    icon: "trophy.fill",
    titleEn: "First Win",
    titleZh: "首次胜利",
    descEn: "Complete your first puzzle",
    descZh: "完成你的第一局数独",
  },
  {
    id: "speed_demon",
    icon: "bolt.fill",
    titleEn: "Speed Demon",
    titleZh: "极速先锋",
    descEn: "Finish Easy in under 3 minutes",
    descZh: "3 分钟内完成简单难度",
  },
  {
    id: "flawless",
    icon: "sparkles",
    titleEn: "Flawless",
    titleZh: "零失误",
    descEn: "Win with zero mistakes and no hints",
    descZh: "零错误且不用提示通关",
  },
  {
    id: "note_master",
    icon: "pencil.and.outline",
    titleEn: "Note Master",
    titleZh: "笔记大师",
    descEn: "Complete a Hard puzzle using notes",
    descZh: "使用笔记完成困难难度",
  },
  {
    id: "marathon",
    icon: "figure.run",
    titleEn: "Marathon",
    titleZh: "马拉松",
    descEn: "Win 10 puzzles total",
    descZh: "累计通关 10 局数独",
  },
  {
    id: "expert_explorer",
    icon: "star.circle.fill",
    titleEn: "Expert Explorer",
    titleZh: "专家探索者",
    descEn: "Complete an Expert puzzle",
    descZh: "完成一局专家难度",
  },
  {
    id: "perfect_week",
    icon: "flame.fill",
    titleEn: "Perfect Week",
    titleZh: "完美一周",
    descEn: "Complete 7 daily challenges",
    descZh: "累计完成 7 次每日挑战",
  },
  {
    id: "star_collector",
    icon: "star.fill",
    titleEn: "Star Collector",
    titleZh: "星星收藏家",
    descEn: "Earn 15 stars total",
    descZh: "累计获得 15 颗星星",
  },
  {
    id: "daily_starter",
    icon: "calendar.badge.checkmark",
    titleEn: "Daily Starter",
    titleZh: "每日打卡",
    descEn: "Complete your first daily challenge",
    descZh: "完成首次每日挑战",
  },
  {
    id: "triple_crown",
    icon: "crown.fill",
    titleEn: "Triple Crown",
    titleZh: "三冠王",
    descEn: "Win Easy, Medium, and Hard",
    descZh: "通关简单、中等、困难",
  },
]

export const DIFFICULTY_META: Record<
  Difficulty,
  {
    labelEn: string
    labelZh: string
    descEn: string
    descZh: string
    color: string
    badgeBgDark: string
    badgeBgLight: string
    borderDark: string
    borderLight: string
    givens: number
  }
> = {
  easy: {
    labelEn: "Easy",
    labelZh: "简单",
    descEn: "Perfect for beginners.",
    descZh: "适合初学者热身。",
    color: "#32D74B",
    badgeBgDark: "#122B18",
    badgeBgLight: "#E6F8EA",
    borderDark: "#1F5B2C",
    borderLight: "#98DFA6",
    givens: 38,
  },
  medium: {
    labelEn: "Medium",
    labelZh: "中等",
    descEn: "A moderate challenge.",
    descZh: "适中的逻辑挑战。",
    color: "#0A84FF",
    badgeBgDark: "#0D223D",
    badgeBgLight: "#E6F2FF",
    borderDark: "#174B85",
    borderLight: "#8DC4FF",
    givens: 32,
  },
  hard: {
    labelEn: "Hard",
    labelZh: "困难",
    descEn: "For experienced players.",
    descZh: "适合有经验的玩家。",
    color: "#FF9F0A",
    badgeBgDark: "#2E1F09",
    badgeBgLight: "#FFF4E3",
    borderDark: "#6E4711",
    borderLight: "#FFCC80",
    givens: 27,
  },
  expert: {
    labelEn: "Expert",
    labelZh: "专家",
    descEn: "Requires techniques beyond singles.",
    descZh: "需要进阶数独技巧。",
    color: "#FF453A",
    badgeBgDark: "#311211",
    badgeBgLight: "#FFE9E8",
    borderDark: "#6D2320",
    borderLight: "#FFA39E",
    givens: 24,
  },
}

export interface Palette {
  isDark: boolean
  bg: string
  card: string
  cardElevated: string
  cardBorder: string
  text: string
  textMuted: string
  givenCellBg: string
  emptyCellBg: string
  relatedCellBg: string
  sameNumCellBg: string
  selectedCellBg: string
  selectedCellBorder: string
  mistakeCellBg: string
  cellLine: string
  boxLine: string
  boardBorder: string
  userText: string
  mistakeText: string
  noteText: string
  keyBg: string
  keyBorder: string
  keyText: string
  keyCount: string
  actionBg: string
  actionBorder: string
  actionActiveBg: string
  progressTrack: string
  progressFill: string
  accentBlue: string
  accentRed: string
  accentYellow: string
  accentOrange: string
  accentGreen: string
  divider: string
}

export function getPalette(theme: ThemeMode, systemIsDark: boolean): Palette {
  const effectiveDark =
    theme === "dark" || (theme === "system" && systemIsDark)

  if (theme === "sepia") {
    return {
      isDark: false,
      bg: "#F3EBD8",
      card: "#FAF4E6",
      cardElevated: "#EFE4CC",
      cardBorder: "#DFD2B7",
      text: "#352A1D",
      textMuted: "#7C6B54",
      givenCellBg: "#E9DEC4",
      emptyCellBg: "#FCF8EE",
      relatedCellBg: "#EDE3CE",
      sameNumCellBg: "#DCCEA9",
      selectedCellBg: "#C5D9EE",
      selectedCellBorder: "#2B6CB0",
      mistakeCellBg: "#F6CFCB",
      cellLine: "#D5C7AA",
      boxLine: "#8D7B5E",
      boardBorder: "#7B694D",
      userText: "#1A5699",
      mistakeText: "#C52828",
      noteText: "#6E5D46",
      keyBg: "#FAF4E6",
      keyBorder: "#D9CAAE",
      keyText: "#352A1D",
      keyCount: "#1A5699",
      actionBg: "#FAF4E6",
      actionBorder: "#D9CAAE",
      actionActiveBg: "#D7E6F5",
      progressTrack: "#E2D6BC",
      progressFill: "#1A5699",
      accentBlue: "#1A5699",
      accentRed: "#C52828",
      accentYellow: "#C68B00",
      accentOrange: "#D96B00",
      accentGreen: "#2B8A3E",
      divider: "#E2D6BC",
    }
  }

  if (effectiveDark) {
    return {
      isDark: true,
      bg: "#000000",
      card: "#17171A",
      cardElevated: "#232327",
      cardBorder: "#2A2A2F",
      text: "#FFFFFF",
      textMuted: "#8E8E93",
      givenCellBg: "#242428",
      emptyCellBg: "#111114",
      relatedCellBg: "#1A2029",
      sameNumCellBg: "#1A3552",
      selectedCellBg: "#1E4976",
      selectedCellBorder: "#4DA3FF",
      mistakeCellBg: "#4B1717",
      cellLine: "#2B2B30",
      boxLine: "#8E8E98",
      boardBorder: "#767680",
      userText: "#4DA3FF",
      mistakeText: "#FF453A",
      noteText: "#A1A1AA",
      keyBg: "#1E1E22",
      keyBorder: "#323238",
      keyText: "#FFFFFF",
      keyCount: "#2E95FF",
      actionBg: "#1A1A1E",
      actionBorder: "#2C2C32",
      actionActiveBg: "#133254",
      progressTrack: "#1C1C20",
      progressFill: "#0A84FF",
      accentBlue: "#0A84FF",
      accentRed: "#FF453A",
      accentYellow: "#FFD60A",
      accentOrange: "#FF9F0A",
      accentGreen: "#32D74B",
      divider: "#2A2A2F",
    }
  }

  return {
    isDark: false,
    bg: "#F2F2F7",
    card: "#FFFFFF",
    cardElevated: "#F5F5FA",
    cardBorder: "#E3E3EA",
    text: "#111114",
    textMuted: "#6C6C70",
    givenCellBg: "#E8E8EF",
    emptyCellBg: "#FFFFFF",
    relatedCellBg: "#ECF3FF",
    sameNumCellBg: "#CCE0FF",
    selectedCellBg: "#B2D2FF",
    selectedCellBorder: "#007AFF",
    mistakeCellBg: "#FFE2E0",
    cellLine: "#D4D4DC",
    boxLine: "#63636A",
    boardBorder: "#48484E",
    userText: "#007AFF",
    mistakeText: "#FF3B30",
    noteText: "#63636A",
    keyBg: "#FFFFFF",
    keyBorder: "#DFDFE6",
    keyText: "#111114",
    keyCount: "#007AFF",
    actionBg: "#FFFFFF",
    actionBorder: "#DFDFE6",
    actionActiveBg: "#DCEBFF",
    progressTrack: "#DCDCE4",
    progressFill: "#007AFF",
    accentBlue: "#007AFF",
    accentRed: "#FF3B30",
    accentYellow: "#E5A000",
    accentOrange: "#FF9500",
    accentGreen: "#28CD41",
    divider: "#E8E8EE",
  }
}

export function isZh(lang: LanguageMode): boolean {
  if (lang === "zh") return true
  if (lang === "en") return false
  try {
    const locale =
      typeof Device !== "undefined" && Device.systemLocale
        ? Device.systemLocale
        : "en"
    return locale.toLowerCase().startsWith("zh")
  } catch {
    return false
  }
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`
}

export function getDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}
