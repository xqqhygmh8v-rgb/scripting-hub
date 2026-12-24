import { Difficulty, DIFFICULTY_META } from "./types"

type RNG = () => number

function createRng(seed: number): RNG {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashString(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function shuffle<T>(arr: T[], rng: RNG): T[] {
  const out = arr.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

function isSafe(grid: number[], row: number, col: number, num: number): boolean {
  const rowStart = row * 9
  for (let c = 0; c < 9; c++) {
    if (grid[rowStart + c] === num) return false
  }
  for (let r = 0; r < 9; r++) {
    if (grid[r * 9 + col] === num) return false
  }
  const br = Math.floor(row / 3) * 3
  const bc = Math.floor(col / 3) * 3
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (grid[r * 9 + c] === num) return false
    }
  }
  return true
}

function fillBoard(grid: number[], rng: RNG): boolean {
  for (let idx = 0; idx < 81; idx++) {
    if (grid[idx] !== 0) continue
    const row = Math.floor(idx / 9)
    const col = idx % 9
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)
    for (let i = 0; i < 9; i++) {
      const n = nums[i]
      if (isSafe(grid, row, col, n)) {
        grid[idx] = n
        if (fillBoard(grid, rng)) return true
        grid[idx] = 0
      }
    }
    return false
  }
  return true
}

function countSolutions(grid: number[], limit: number): number {
  let bestIdx = -1
  let bestCandidates: number[] | null = null

  for (let idx = 0; idx < 81; idx++) {
    if (grid[idx] !== 0) continue
    const row = Math.floor(idx / 9)
    const col = idx % 9
    const candidates: number[] = []
    for (let n = 1; n <= 9; n++) {
      if (isSafe(grid, row, col, n)) candidates.push(n)
    }
    if (candidates.length === 0) return 0
    if (bestCandidates === null || candidates.length < bestCandidates.length) {
      bestCandidates = candidates
      bestIdx = idx
      if (candidates.length === 1) break
    }
  }

  if (bestIdx === -1 || bestCandidates === null) return 1

  let total = 0
  for (let i = 0; i < bestCandidates.length; i++) {
    grid[bestIdx] = bestCandidates[i]
    total += countSolutions(grid, limit - total)
    grid[bestIdx] = 0
    if (total >= limit) return total
  }
  return total
}

export function generatePuzzle(
  difficulty: Difficulty,
  seed?: number
): { puzzle: number[]; solution: number[] } {
  const rng = createRng(
    seed !== undefined ? seed : (Date.now() ^ Math.floor(Math.random() * 1e9))
  )
  const solution = new Array<number>(81).fill(0)
  fillBoard(solution, rng)

  const puzzle = solution.slice()
  const targetGivens = DIFFICULTY_META[difficulty].givens
  const positions = shuffle(
    Array.from({ length: 81 }, (_, i) => i),
    rng
  )

  let currentGivens = 81
  let attemptBudget = difficulty === "expert" ? 81 : 81

  for (let i = 0; i < positions.length && currentGivens > targetGivens; i++) {
    if (attemptBudget <= 0) break
    attemptBudget--
    const idx = positions[i]
    const backup = puzzle[idx]
    puzzle[idx] = 0
    const copy = puzzle.slice()
    const sols = countSolutions(copy, 2)
    if (sols !== 1) {
      puzzle[idx] = backup
    } else {
      currentGivens--
    }
  }

  return { puzzle, solution }
}

export function getDailyDifficulty(dateKey: string): Difficulty {
  const parts = dateKey.split("-")
  const day = Number(parts[2] || "1")
  const dateObj = new Date(
    Number(parts[0] || "2026"),
    Number(parts[1] || "1") - 1,
    day
  )
  const dow = dateObj.getDay()
  if (dow === 0) return "expert"
  if (dow === 5 || dow === 6) return "hard"
  if (dow === 1 || dow === 3) return "easy"
  return "medium"
}

export function generateDailyPuzzle(dateKey: string): {
  difficulty: Difficulty
  puzzle: number[]
  solution: number[]
} {
  const difficulty = getDailyDifficulty(dateKey)
  const seed = hashString(`ClearSudoku9-Daily-${dateKey}`)
  const { puzzle, solution } = generatePuzzle(difficulty, seed)
  return { difficulty, puzzle, solution }
}

export function isRelatedCell(a: number, b: number): boolean {
  if (a < 0 || b < 0 || a === b) return false
  const ra = Math.floor(a / 9)
  const ca = a % 9
  const rb = Math.floor(b / 9)
  const cb = b % 9
  if (ra === rb || ca === cb) return true
  return (
    Math.floor(ra / 3) === Math.floor(rb / 3) &&
    Math.floor(ca / 3) === Math.floor(cb / 3)
  )
}

export function getRelatedIndices(idx: number): number[] {
  const result: number[] = []
  for (let i = 0; i < 81; i++) {
    if (isRelatedCell(idx, i)) result.push(i)
  }
  return result
}

export function countRemainingByDigit(board: number[]): number[] {
  const counts = [0, 9, 9, 9, 9, 9, 9, 9, 9, 9]
  for (let i = 0; i < 81; i++) {
    const v = board[i]
    if (v >= 1 && v <= 9) {
      counts[v] = Math.max(0, counts[v] - 1)
    }
  }
  return counts
}

export function countEmptyCells(board: number[]): number {
  let empty = 0
  for (let i = 0; i < 81; i++) {
    if (board[i] === 0) empty++
  }
  return empty
}

export function isBoardSolved(board: number[], solution: number[]): boolean {
  for (let i = 0; i < 81; i++) {
    if (board[i] !== solution[i]) return false
  }
  return true
}

export function findHintIndex(
  board: number[],
  solution: number[],
  selectedIndex: number | null
): number | null {
  if (
    selectedIndex !== null &&
    selectedIndex >= 0 &&
    selectedIndex < 81 &&
    board[selectedIndex] !== solution[selectedIndex]
  ) {
    return selectedIndex
  }
  const wrongIndices: number[] = []
  for (let i = 0; i < 81; i++) {
    if (board[i] !== solution[i]) wrongIndices.push(i)
  }
  if (wrongIndices.length === 0) return null
  return wrongIndices[Math.floor(Math.random() * wrongIndices.length)]
}
