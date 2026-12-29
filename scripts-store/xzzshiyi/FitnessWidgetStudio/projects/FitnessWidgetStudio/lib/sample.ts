import { DEFAULT_GOALS } from "./goals"
import type { DisplayData } from "./goals"

// Only selected by an explicit script launch parameter; no HealthKit, clock,
// Storage, wallpaper access, cache writes or timeline reloads on this path.
export function sampleData(): DisplayData {
  return {
    goals: DEFAULT_GOALS,
    days: Array.from({ length: 7 }, (_, i) => ({
      date: new Date(2030, 4, 6 + i), steps: 3000 + 620 * i,
      sleepMinutes: 396 + 7 * i, waterMl: 800 + 150 * i,
    })),
    bins: {
      // Each timeline adds up to the corresponding last-day reading.
      steps: [
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 24, 98, 320, 841, 239, 41, 22, 81, 110, 0, 36,
        280, 741, 354, 69, 32, 13, 87, 35, 170, 132, 29, 55,
        625, 661, 850, 592, 88, 6, 71, 18, 0, 0, 0, 0,
      ],
      sleepMinutes: Array.from({ length: 48 }, (_, i) => i < 12 || i > 45 ? 30 : i === 45 ? 18 : 0),
      waterMl: [0, 0, 0, 0, 0, 0, 0, 200, 0, 250, 0, 150, 0, 300, 0, 0, 250, 0, 300, 0, 0, 250, 0, 0],
    },
    source: "empty", updatedAt: 0,
  }
}
