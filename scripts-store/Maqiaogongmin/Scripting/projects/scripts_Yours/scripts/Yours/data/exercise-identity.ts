// Exercise identity, built-in localization, grouping, and search highlighting
// matching Flutter Yours:
// - lib/redesign/pages/exercises/exercise_library_page.dart
// - lib/redesign/pages/exercises/exercise_library_detail.dart
// - lib/redesign/localization/built_in_exercise_localizations.dart
// - lib/redesign/localization/generated_built_in_exercises.dart

import type { CustomExercise, TrainingAction } from "./models"

export const EXERCISE_BODY_PART_PRESETS = ["胸", "背", "腿", "肩", "手臂", "核心", "全身"] as const
export const EXERCISE_EQUIPMENT_PRESETS = ["杠铃", "哑铃", "绳索", "器械", "自重", "壶铃"] as const

// Kept for legacy callers
export const BODY_PART_ORDER: readonly string[] = EXERCISE_BODY_PART_PRESETS

export interface BuiltInExerciseText {
  name: string
  bodyPart: string
  equipment: string
  primaryMuscles: string
  description: string
}

const BUILT_IN_KEY_BY_REMOTE_ID: Record<number, string> = {
  73: "bench_press",
  184: "deadlift",
  348: "lateral_raise",
  615: "barbell_squat",
  458: "plank",
}

const BUILT_IN_EXERCISE_TEXTS: Record<"zh" | "en" | "ja", Record<string, BuiltInExerciseText>> = {
  zh: {
    bench_press: {
      name: "杠铃卧推",
      bodyPart: "胸",
      equipment: "卧推凳、杠铃",
      primaryMuscles: "胸大肌 · 三头肌 · 三角肌前束",
      description: "仰卧在卧推凳上，稳定肩胛，控制杠铃下降至胸前，再用胸部和三头肌协同推起。",
    },
    deadlift: {
      name: "传统硬拉",
      bodyPart: "背",
      equipment: "杠铃",
      primaryMuscles: "后侧链 · 背部 · 核心",
      description: "靠近杠铃站立，保持背部中立，髋膝协同伸展将杠铃拉起，再有控制地下放。",
    },
    lateral_raise: {
      name: "哑铃侧平举",
      bodyPart: "肩",
      equipment: "哑铃",
      primaryMuscles: "三角肌中束",
      description: "手肘微屈，将哑铃向身体两侧抬起至接近肩高，稍停后有控制地下放。",
    },
    barbell_squat: {
      name: "杠铃深蹲",
      bodyPart: "腿",
      equipment: "杠铃",
      primaryMuscles: "股四头肌 · 臀部 · 核心",
      description: "保持核心收紧，膝盖沿脚尖方向下蹲，再有控制地站起。",
    },
    plank: {
      name: "平板支撑",
      bodyPart: "核心",
      equipment: "自重",
      primaryMuscles: "腹肌 · 腹斜肌 · 核心稳定",
      description: "用前臂支撑，身体保持直线，收紧核心并避免塌腰。",
    },
  },
  en: {
    bench_press: {
      name: "Bench Press",
      bodyPart: "Chest",
      equipment: "Bench · Barbell",
      primaryMuscles: "Pectorals · Triceps · Front deltoids",
      description:
        "Lie on the bench with your shoulder blades set. Lower the bar under control, then press it up using your chest and triceps.",
    },
    deadlift: {
      name: "Deadlift",
      bodyPart: "Back",
      equipment: "Barbell",
      primaryMuscles: "Posterior chain · Back · Core",
      description:
        "Stand close to the bar, keep your back neutral, and extend your hips and knees together before lowering the bar with control.",
    },
    lateral_raise: {
      name: "Lateral Raise",
      bodyPart: "Shoulders",
      equipment: "Dumbbells",
      primaryMuscles: "Lateral deltoids",
      description:
        "Raise the dumbbells out to the sides with a slight bend in the elbows, pause near shoulder height, then lower with control.",
    },
    barbell_squat: {
      name: "Barbell Squat",
      bodyPart: "Legs",
      equipment: "Barbell",
      primaryMuscles: "Quadriceps · Glutes · Core",
      description:
        "Keep your core braced as you squat with your knees tracking over your toes, then stand back up under control.",
    },
    plank: {
      name: "Plank",
      bodyPart: "Core",
      equipment: "Bodyweight",
      primaryMuscles: "Abdominals · Obliques · Core stability",
      description:
        "Support yourself on your forearms, keep your body in a straight line, and brace your core without letting your hips sag.",
    },
  },
  ja: {
    bench_press: {
      name: "ベンチプレス",
      bodyPart: "胸",
      equipment: "ベンチ · バーベル",
      primaryMuscles: "大胸筋 · 上腕三頭筋 · 三角筋前部",
      description:
        "肩甲骨を安定させてベンチに仰向けになり、バーベルを胸元までコントロールして下ろした後、胸と上腕三頭筋を使って押し上げます。",
    },
    deadlift: {
      name: "デッドリフト",
      bodyPart: "背中",
      equipment: "バーベル",
      primaryMuscles: "ポステリアチェーン · 背中 · 体幹",
      description:
        "バーベルの近くに立ち、背中をまっすぐに保ちながら股関節と膝を同時に伸ばし、コントロールして下ろします。",
    },
    lateral_raise: {
      name: "ダンベルサイドレイズ",
      bodyPart: "肩",
      equipment: "ダンベル",
      primaryMuscles: "三角筋中部",
      description: "肘を軽く曲げ、ダンベルを肩の高さ付近まで横に上げてから、コントロールして下ろします。",
    },
    barbell_squat: {
      name: "バーベルスクワット",
      bodyPart: "脚",
      equipment: "バーベル",
      primaryMuscles: "大腿四頭筋 · 臀筋 · 体幹",
      description: "体幹を安定させ、膝をつま先の方向に合わせてしゃがみ、コントロールして立ち上がります。",
    },
    plank: {
      name: "プランク",
      bodyPart: "体幹",
      equipment: "自重",
      primaryMuscles: "腹筋 · 腹斜筋 · 体幹安定",
      description: "前腕で体を支えて一直線を保ち、腰が落ちないように体幹を引き締めます。",
    },
  },
}

const EXTRA_CATEGORY_LABELS: Record<"zh" | "en" | "ja", Record<string, string>> = {
  zh: {},
  en: {
    手臂: "Arms",
    全身: "Full Body",
    绳索: "Cable",
    器械: "Machine",
    壶铃: "Kettlebell",
  },
  ja: {
    手臂: "腕",
    全身: "全身",
    绳索: "ケーブル",
    器械: "マシン",
    壶铃: "ケトルベル",
  },
}

const BODY_PART_SYNONYMS: Record<string, string> = {
  chest: "胸",
  pectorals: "胸",
  胸: "胸",
  胸部: "胸部",
  back: "背",
  lats: "背",
  traps: "背",
  背: "背",
  背部: "背部",
  shoulders: "肩",
  shoulder: "肩",
  delts: "肩",
  肩: "肩",
  肩部: "肩部",
  legs: "腿",
  quads: "腿",
  hamstrings: "腿",
  calves: "腿",
  腿: "腿",
  腿部: "腿部",
  arms: "手臂",
  biceps: "手臂",
  triceps: "手臂",
  forearms: "手臂",
  手臂: "手臂",
  abs: "核心",
  core: "核心",
  waist: "核心",
  abdominals: "核心",
  核心: "核心",
  "full body": "全身",
  fullbody: "全身",
  全身: "全身",
  cardio: "有氧",
  有氧: "有氧",
}

export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase()
}

// Map each library entry to its last block. Name-only legacy rows must be unambiguous.
export function selectedExerciseBlocks(actions: readonly TrainingAction[], exercises: readonly CustomExercise[]) {
  const selected = new Map<number, number>()
  const legacy = new Map<string, number | null>()
  if (actions.some(a => !a.exerciseSyncId && a.exerciseId == null)) {
    for (const ex of exercises) {
      for (const name of [ex.chineseName, ex.englishName]) {
        const key = normalizeExerciseName(name)
        if (key) legacy.set(key, legacy.has(key) && legacy.get(key) !== ex.id ? null : ex.id)
      }
    }
  }
  actions.forEach((a, index) => {
    const id = a.exerciseSyncId
      ? exercises.find(ex => ex.syncId === a.exerciseSyncId)?.id
      : a.exerciseId ?? legacy.get(normalizeExerciseName(a.exerciseName))
    if (id != null) selected.set(id, index)
  })
  return selected
}

export function standardizeBodyPart(raw: string | null | undefined): string {
  if (!raw) return ""
  const trimmed = raw.trim()
  if (!trimmed) return ""
  const key = trimmed.toLowerCase()
  return BODY_PART_SYNONYMS[key] ?? trimmed
}

export function localizedBuiltInExercise(
  exercise: Pick<CustomExercise, "isCustom" | "remoteId">,
  locale: "zh" | "en" | "ja" = "zh"
): BuiltInExerciseText | null {
  if (exercise.isCustom || exercise.remoteId == null) return null
  const key = BUILT_IN_KEY_BY_REMOTE_ID[exercise.remoteId]
  if (!key) return null
  return BUILT_IN_EXERCISE_TEXTS[locale]?.[key] ?? BUILT_IN_EXERCISE_TEXTS.zh[key] ?? null
}

export function localizedExerciseCategory(
  category: string,
  locale: "zh" | "en" | "ja" = "zh"
): string {
  const source = BUILT_IN_EXERCISE_TEXTS.zh
  const target = BUILT_IN_EXERCISE_TEXTS[locale] ?? source
  for (const key of Object.keys(source)) {
    const zhEntry = source[key]
    const localized = target[key]
    if (!localized) continue
    if (zhEntry.bodyPart === category) return localized.bodyPart
    if (zhEntry.equipment === category) return localized.equipment
  }
  return EXTRA_CATEGORY_LABELS[locale]?.[category] ?? category
}

export function resolveExerciseDisplayName(
  exercise: Pick<CustomExercise, "chineseName" | "englishName" | "isCustom" | "remoteId">,
  locale: "zh" | "en" | "ja" = "zh"
): string {
  const builtIn = localizedBuiltInExercise(exercise, locale)
  if (builtIn) return builtIn.name
  return exercise.chineseName.trim() || exercise.englishName.trim()
}

export function resolveExerciseEquipment(
  exercise: Pick<CustomExercise, "equipment" | "isCustom" | "remoteId">,
  locale: "zh" | "en" | "ja" = "zh"
): string {
  const rawEq = exercise.equipment.trim()
  if (!rawEq) return ""
  const builtIn = localizedBuiltInExercise(exercise, locale)
  return builtIn?.equipment ?? localizedExerciseCategory(rawEq, locale)
}

export function resolveExerciseCategoryText(
  exercise: Pick<CustomExercise, "bodyPart" | "equipment" | "isCustom" | "remoteId">,
  locale: "zh" | "en" | "ja" = "zh"
): string {
  const builtIn = localizedBuiltInExercise(exercise, locale)
  const partRaw = exercise.bodyPart.trim()
  const equipRaw = exercise.equipment.trim()
  const parts: string[] = []
  if (partRaw) parts.push(builtIn?.bodyPart ?? localizedExerciseCategory(partRaw, locale))
  if (equipRaw) parts.push(builtIn?.equipment ?? localizedExerciseCategory(equipRaw, locale))
  return parts.filter((s) => s.trim().length > 0).join(" · ")
}

export function resolveExerciseSummaryText(
  exercise: Pick<CustomExercise, "description" | "primaryMuscles" | "isCustom" | "remoteId">,
  locale: "zh" | "en" | "ja" = "zh"
): string {
  const builtIn = localizedBuiltInExercise(exercise, locale)
  if (builtIn && builtIn.description.trim().length > 0) return builtIn.description.trim()
  const desc = exercise.description.trim()
  if (desc.length > 0) return desc
  return exercise.primaryMuscles.trim()
}

export function resolveExerciseAbbr(
  exercise: Pick<CustomExercise, "chineseName" | "englishName" | "bodyPart" | "isCustom" | "remoteId">,
  locale: "zh" | "en" | "ja" = "zh"
): string {
  const builtIn = localizedBuiltInExercise(exercise, locale)
  const localizedName = builtIn?.name.trim() ?? ""
  if (localizedName.length > 0) {
    return Array.from(localizedName)[0].toUpperCase()
  }
  const source = exercise.chineseName.trim() || exercise.bodyPart.trim()
  if (!source) return "动"
  return Array.from(source)[0]
}

export function matchesExerciseQuery(
  exercise: Pick<
    CustomExercise,
    "chineseName" | "englishName" | "bodyPart" | "equipment" | "primaryMuscles" | "description" | "isCustom" | "remoteId"
  >,
  rawQuery: string,
  locale: "zh" | "en" | "ja" = "zh"
): boolean {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return true
  const builtIn = localizedBuiltInExercise(exercise, locale)
  const localizedPart = localizedExerciseCategory(exercise.bodyPart.trim(), locale)
  const localizedEquip = localizedExerciseCategory(exercise.equipment.trim(), locale)
  const haystack = [
    exercise.chineseName,
    exercise.englishName,
    exercise.bodyPart,
    exercise.equipment,
    exercise.primaryMuscles,
    exercise.description ?? "",
    builtIn?.name ?? "",
    builtIn?.description ?? "",
    localizedPart,
    localizedEquip,
  ]
    .join(" ")
    .toLowerCase()
  return q.split(/\s+/).every(term => haystack.includes(term))
}

export interface ExercisePartGroup<T> {
  partKey: string
  exercises: T[]
}

export function groupExercisesByPart<
  T extends Pick<
    CustomExercise,
    "chineseName" | "englishName" | "bodyPart" | "equipment" | "primaryMuscles" | "description" | "isCustom" | "remoteId"
  >,
>(
  exercises: readonly T[],
  query = "",
  locale: "zh" | "en" | "ja" = "zh"
): ExercisePartGroup<T>[] {
  const q = query.trim().toLowerCase()
  const buckets = new Map<string, T[]>()

  for (const exercise of exercises) {
    if (q.length > 0 && !matchesExerciseQuery(exercise, q, locale)) {
      continue
    }
    const key = exercise.bodyPart.trim()
    const list = buckets.get(key)
    if (list) list.push(exercise)
    else buckets.set(key, [exercise])
  }

  const groups: ExercisePartGroup<T>[] = []
  for (const preset of EXERCISE_BODY_PART_PRESETS) {
    const items = buckets.get(preset)
    if (items && items.length > 0) {
      groups.push({ partKey: preset, exercises: items })
      buckets.delete(preset)
    }
  }

  const customKeys = [...buckets.keys()]
    .filter((k) => k.length > 0)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  for (const customKey of customKeys) {
    const items = buckets.get(customKey)
    if (items && items.length > 0) {
      groups.push({ partKey: customKey, exercises: items })
      buckets.delete(customKey)
    }
  }

  const uncategorized = buckets.get("")
  if (uncategorized && uncategorized.length > 0) {
    groups.push({ partKey: "", exercises: uncategorized })
  }

  return groups
}

// Legacy wrapper for tests/yours-data.test.mjs backward compatibility
export function groupExercisesByBodyPart<
  T extends Pick<
    CustomExercise,
    "chineseName" | "englishName" | "bodyPart" | "equipment" | "primaryMuscles" | "description" | "isCustom" | "remoteId"
  >,
>(exercises: readonly T[]): { bodyPart: string; items: T[] }[] {
  return groupExercisesByPart(exercises, "", "zh").map((g) => ({
    bodyPart: g.partKey,
    items: g.exercises,
  }))
}

export function hasExactExerciseNameMatch(
  exercises: readonly Pick<CustomExercise, "chineseName" | "englishName" | "isCustom" | "remoteId">[],
  query: string,
  locale: "zh" | "en" | "ja" = "zh"
): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  for (const exercise of exercises) {
    if (
      exercise.chineseName.trim().toLowerCase() === q ||
      exercise.englishName.trim().toLowerCase() === q
    ) {
      return true
    }
    const localized = localizedBuiltInExercise(exercise, locale)?.name.trim().toLowerCase()
    if (localized && localized === q) {
      return true
    }
  }
  return false
}

export interface HighlightRun {
  text: string
  matched: boolean
}

export function splitHighlightRuns(text: string, query: string): HighlightRun[] {
  const q = query.trim()
  if (!q || !text) return [{ text, matched: false }]
  const lowerText = text.toLowerCase()
  const lowerQ = q.toLowerCase()
  const runs: HighlightRun[] = []
  let start = 0
  while (start < text.length) {
    const idx = lowerText.indexOf(lowerQ, start)
    if (idx < 0) {
      runs.push({ text: text.slice(start), matched: false })
      break
    }
    if (idx > start) {
      runs.push({ text: text.slice(start, idx), matched: false })
    }
    runs.push({ text: text.slice(idx, idx + q.length), matched: true })
    start = idx + q.length
  }
  return runs.length > 0 ? runs : [{ text, matched: false }]
}
