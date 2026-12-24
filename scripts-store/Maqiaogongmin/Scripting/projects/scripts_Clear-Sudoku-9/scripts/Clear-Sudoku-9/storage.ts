import {
  Difficulty,
  DifficultyStats,
  GameSettings,
  GameStats,
  SavedGame,
} from "./types"

const KEY_SETTINGS = "clear_sudoku_9_settings_v1"
const KEY_STATS = "clear_sudoku_9_stats_v1"
const KEY_GAME = "clear_sudoku_9_current_game_v1"
const KEY_ACHIEVEMENTS = "clear_sudoku_9_achievements_v1"
const KEY_DAILY = "clear_sudoku_9_daily_done_v1"

export const DEFAULT_SETTINGS: GameSettings = {
  theme: "dark",
  language: "system",
  highlightSame: true,
  highlightRelated: true,
  showMistakes: true,
  autoRemoveNotes: true,
  showTimer: true,
  muteSounds: false,
}

function emptyDiffStats(): DifficultyStats {
  return {
    played: 0,
    wins: 0,
    perfectWins: 0,
    bestTime: null,
    totalTime: 0,
  }
}

export function defaultStats(): GameStats {
  return {
    totalGames: 0,
    wins: 0,
    perfectWins: 0,
    stars: 0,
    byDifficulty: {
      easy: emptyDiffStats(),
      medium: emptyDiffStats(),
      hard: emptyDiffStats(),
      expert: emptyDiffStats(),
    },
  }
}

export function loadSettings(): GameSettings {
  try {
    const saved = Storage.get<Partial<GameSettings>>(KEY_SETTINGS)
    if (saved && typeof saved === "object") {
      return { ...DEFAULT_SETTINGS, ...saved }
    }
  } catch {
    // ignore storage read error
  }
  return { ...DEFAULT_SETTINGS }
}

export function saveSettings(settings: GameSettings): void {
  try {
    Storage.set(KEY_SETTINGS, settings)
  } catch {
    // ignore
  }
}

export function loadStats(): GameStats {
  try {
    const saved = Storage.get<GameStats>(KEY_STATS)
    if (saved && saved.byDifficulty) {
      const base = defaultStats()
      const diffs: Difficulty[] = ["easy", "medium", "hard", "expert"]
      for (const d of diffs) {
        if (saved.byDifficulty[d]) {
          base.byDifficulty[d] = { ...emptyDiffStats(), ...saved.byDifficulty[d] }
        }
      }
      return {
        totalGames: saved.totalGames ?? 0,
        wins: saved.wins ?? 0,
        perfectWins: saved.perfectWins ?? 0,
        stars: saved.stars ?? 0,
        byDifficulty: base.byDifficulty,
      }
    }
  } catch {
    // ignore
  }
  return defaultStats()
}

export function saveStats(stats: GameStats): void {
  try {
    Storage.set(KEY_STATS, stats)
  } catch {
    // ignore
  }
}

export function loadCurrentGame(): SavedGame | null {
  try {
    const saved = Storage.get<SavedGame>(KEY_GAME)
    if (
      saved &&
      Array.isArray(saved.puzzle) &&
      saved.puzzle.length === 81 &&
      Array.isArray(saved.solution) &&
      saved.solution.length === 81 &&
      Array.isArray(saved.board) &&
      saved.board.length === 81
    ) {
      return {
        ...saved,
        notes:
          Array.isArray(saved.notes) && saved.notes.length === 81
            ? saved.notes
            : Array.from({ length: 81 }, () => []),
        undoStack: Array.isArray(saved.undoStack) ? saved.undoStack : [],
      }
    }
  } catch {
    // ignore
  }
  return null
}

export function saveCurrentGame(game: SavedGame): void {
  try {
    Storage.set(KEY_GAME, game)
  } catch {
    // ignore
  }
}

export function loadUnlockedAchievements(): string[] {
  try {
    const saved = Storage.get<string[]>(KEY_ACHIEVEMENTS)
    if (Array.isArray(saved)) return saved
  } catch {
    // ignore
  }
  return []
}

export function saveUnlockedAchievements(ids: string[]): void {
  try {
    Storage.set(KEY_ACHIEVEMENTS, ids)
  } catch {
    // ignore
  }
}

export function loadDailyCompletions(): Record<string, boolean> {
  try {
    const saved = Storage.get<Record<string, boolean>>(KEY_DAILY)
    if (saved && typeof saved === "object") return saved
  } catch {
    // ignore
  }
  return {}
}

export function saveDailyCompletions(map: Record<string, boolean>): void {
  try {
    Storage.set(KEY_DAILY, map)
  } catch {
    // ignore
  }
}
