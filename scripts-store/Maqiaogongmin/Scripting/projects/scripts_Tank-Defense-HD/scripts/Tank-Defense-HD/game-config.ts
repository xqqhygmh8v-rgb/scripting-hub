export type WeaponId = "ap" | "he"
export type SkillId = "emp" | "shield" | "airstrike" | "nuke"

export interface WeaponDef {
  id: WeaponId
  name: string
  shortLabel: string
  cooldown: number
  damage: number
  speed: number
  splashRadius: number
  color: string
  accent: string
  antiAirBonus: number
}

export interface SkillDef {
  id: SkillId
  name: string
  shortLabel: string
  energyCost: number
  cooldown: number
  unlockLevel: number
  goldUnlockCost: number
  color: string
  description: string
}

export interface SaveState {
  version: number
  level: number
  maxUnlockedLevel: number
  silver: number
  gold: number
  upgrades: {
    firepower: number
    fireRate: number
    shieldMax: number
    baseHp: number
    energyRegen: number
    heMastery: number
  }
  auxSlots: number[]
  buildingRatios: number[]
  bestStars: Record<string, number>
  bossFirstClear: Record<string, boolean>
  unlockedSkills: Record<SkillId, boolean>
  soundEnabled: boolean
  bgmEnabled: boolean
  bestScore: number
}

export const SAVE_STORAGE_KEY = "tank-defense-hd-save-v1"

export const DEFAULT_SAVE: SaveState = {
  version: 1,
  level: 1,
  maxUnlockedLevel: 1,
  silver: 120,
  gold: 1,
  upgrades: {
    firepower: 1,
    fireRate: 1,
    shieldMax: 1,
    baseHp: 1,
    energyRegen: 1,
    heMastery: 1,
  },
  auxSlots: [0, 0, 0, 0],
  buildingRatios: [1, 1, 1, 1],
  bestStars: {},
  bossFirstClear: {},
  unlockedSkills: {
    emp: true,
    shield: false,
    airstrike: false,
    nuke: false,
  },
  soundEnabled: true,
  bgmEnabled: true,
  bestScore: 0,
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  ap: {
    id: "ap",
    name: "速射穿甲炮",
    shortLabel: "AP",
    cooldown: 0.22,
    damage: 17,
    speed: 700,
    splashRadius: 0,
    color: "#38BDF8",
    accent: "#E0F2FE",
    antiAirBonus: 1.45,
  },
  he: {
    id: "he",
    name: "重型高爆炮",
    shortLabel: "HE",
    cooldown: 0.65,
    damage: 46,
    speed: 470,
    splashRadius: 74,
    color: "#FB923C",
    accent: "#FEF08A",
    antiAirBonus: 0.85,
  },
}

export const SKILLS: SkillDef[] = [
  {
    id: "emp",
    name: "电磁震荡",
    shortLabel: "EMP",
    energyCost: 20,
    cooldown: 6,
    unlockLevel: 1,
    goldUnlockCost: 0,
    color: "#38BDF8",
    description: "对战场释放电磁冲击波，造成伤害、击碎装甲盾车护盾并麻痹减速 3.5 秒。",
  },
  {
    id: "shield",
    name: "护盾过载",
    shortLabel: "盾+",
    energyCost: 30,
    cooldown: 10,
    unlockLevel: 2,
    goldUnlockCost: 2,
    color: "#22D3EE",
    description: "立即补满前沿防护罩并进入 4.5 秒强化扩宽态，吸收全部导弹。",
  },
  {
    id: "airstrike",
    name: "地毯空袭",
    shortLabel: "空袭",
    energyCost: 50,
    cooldown: 14,
    unlockLevel: 3,
    goldUnlockCost: 4,
    color: "#F97316",
    description: "呼叫 6 枚重磅航弹横扫战场，造成大范围高爆溅射伤害。",
  },
  {
    id: "nuke",
    name: "核弹清屏",
    shortLabel: "核弹",
    energyCost: 80,
    cooldown: 22,
    unlockLevel: 4,
    goldUnlockCost: 6,
    color: "#F43F5E",
    description: "战术核弹引爆全屏冲击波，秒杀常规敌军并重创 Boss。",
  },
]

export const GAME_CONFIG = {
  defaultSave: DEFAULT_SAVE,
  weapons: WEAPONS,
  skills: SKILLS,
}
