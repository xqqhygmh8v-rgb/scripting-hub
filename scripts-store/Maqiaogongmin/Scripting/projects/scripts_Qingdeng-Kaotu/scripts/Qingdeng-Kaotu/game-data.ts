// Game data for 《青灯考途》 Chapter 1: 暮雨兰若 (Class: 儒生 · 沈青崖)
// Cleanly separated from engine for future chapters and classes.

export type CardType = "attack" | "action" | "equip" | "counter" | "special" | "curse"

export interface CardDef {
  id: string
  name: string
  type: CardType
  art: string
  starter?: boolean
  unlockable?: boolean
  maxStar: number
  cost: [number, number, number]
  values: [number, number, number]
  secondary?: [number, number, number]
  removeOnPlay?: boolean
  price: number
  descTemplate: string
  effectKey: string
}

export interface BlessingDef {
  id: string
  name: string
  art: string
  desc: string
  price: number
  source: "shop" | "event" | "alignment"
}

export interface EnemyIntent {
  type: "attack" | "multi_attack" | "armor" | "curse" | "buff" | "heal"
  value: number
  hits?: number
  label: string
}

export interface EnemyDef {
  id: string
  name: string
  title: string
  art: string
  artPhase2?: string
  namePhase2?: string
  hp: number
  xp: number
  coins: number
  isElite?: boolean
  isBoss?: boolean
  introLine: string
  phase2Line?: string
  defeatLine: string
  intents: EnemyIntent[]
  phase2Intents?: EnemyIntent[]
  postBattleEventId?: string
}

export interface DialogueChoice {
  id: string
  text: string
  classTag?: string
  hint: string
  renxin?: number
  zhinian?: number
  coins?: number
  heal?: number
  addCard?: string
  addBlessing?: string
  triggerBattle?: string
  flag?: string
  reply: string
}

export interface StoryEventDef {
  id: string
  title: string
  speaker: string
  art: string
  body: string
  choices: DialogueChoice[]
}

export const GAME_DATA = {
  meta: {
    title: "青灯考途",
    chapter: "第一章 · 暮雨兰若",
    protagonist: {
      name: "沈青崖",
      className: "儒生",
      art: "char_scholar",
      skillName: "温故知新",
      skillDesc: "每经历 3 场战斗可施展一次：从 3 张随机儒生牌中择一加入牌库。",
      skillCooldown: 3,
      initHp: 35,
      initAp: 2,
      initDraw: 3,
      initMaxHand: 6,
      initEquipSlots: 2,
      initCoins: 20,
      xpTable: [0, 12, 26, 44, 68, 99],
    },
    totalPages: 12,
  },

  starterDeck: [
    "jiechi_ji",
    "jiechi_ji",
    "jiechi_ji",
    "jiechi_ji",
    "zheng_yiguan",
    "zheng_yiguan",
    "jiu_langhao",
    "fanshu",
    "haoran_qishou",
    "yili_xiangdai",
  ],

  cards: [
    {
      id: "jiechi_ji",
      name: "戒尺击",
      type: "attack",
      art: "card_ruler",
      starter: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [2, 4, 6],
      price: 12,
      descTemplate: "造成 {v} 点伤害。",
      effectKey: "dmg",
    },
    {
      id: "zheng_yiguan",
      name: "正衣冠",
      type: "action",
      art: "card_righteous",
      starter: true,
      maxStar: 3,
      cost: [1, 1, 1],
      values: [4, 7, 10],
      price: 14,
      descTemplate: "获得 {v} 点浩然气（护甲）。",
      effectKey: "armor",
    },
    {
      id: "jiu_langhao",
      name: "旧狼毫",
      type: "equip",
      art: "card_brush",
      starter: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [2, 3, 5],
      price: 18,
      descTemplate: "装备：每回合开始时造成 {v} 点伤害。",
      effectKey: "equip_turn_dmg",
    },
    {
      id: "fanshu",
      name: "翻书",
      type: "action",
      art: "card_scroll",
      starter: true,
      maxStar: 3,
      cost: [1, 1, 1],
      values: [2, 3, 3],
      secondary: [0, 0, 1],
      price: 16,
      descTemplate: "抽 {v} 张牌{s_ap}。",
      effectKey: "draw_ap",
    },
    {
      id: "haoran_qishou",
      name: "浩然起手",
      type: "action",
      art: "card_righteous",
      starter: true,
      maxStar: 3,
      cost: [1, 1, 1],
      values: [3, 5, 7],
      secondary: [1, 1, 1],
      price: 18,
      descTemplate: "获得 {v} 点浩然气，并抽 1 张牌。",
      effectKey: "armor_draw",
    },
    {
      id: "yili_xiangdai",
      name: "以礼相待",
      type: "counter",
      art: "card_counter",
      starter: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [3, 5, 7],
      price: 18,
      descTemplate: "反制：抵消敌方下一次攻击，并反击 {v} 点伤害。",
      effectKey: "counter_negate",
    },
    {
      id: "duanxi_yan",
      name: "端溪砚",
      type: "equip",
      art: "card_inkstone",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [3, 5, 7],
      price: 22,
      descTemplate: "装备：每回合开始时获得 {v} 点浩然气。",
      effectKey: "equip_turn_armor",
    },
    {
      id: "huizhou_mo",
      name: "徽州墨",
      type: "equip",
      art: "card_ink",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [2, 3, 5],
      price: 24,
      descTemplate: "装备：本场战斗每次打出攻击牌额外 +{v} 伤害。",
      effectKey: "equip_atk_buff",
    },
    {
      id: "xuanzhi_juan",
      name: "宣纸卷",
      type: "equip",
      art: "card_scroll",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [2, 3, 4],
      price: 24,
      descTemplate: "装备：每回合开始时，每件已装备器物造成 {v} 点伤害。",
      effectKey: "equip_turn_per_equip",
    },
    {
      id: "qingtong_zhenzhi",
      name: "青铜镇纸",
      type: "equip",
      art: "card_paperweight",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [2, 4, 6],
      price: 22,
      descTemplate: "装备：受到伤害时反弹 {v} 点穿刺伤害。",
      effectKey: "equip_thorns",
    },
    {
      id: "kouzhu",
      name: "口诛",
      type: "attack",
      art: "card_ruler",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [3, 5, 7],
      price: 18,
      descTemplate: "造成 {v} 点伤害；若本回合已打出 ≥2 张攻击牌，抽 1 张牌。",
      effectKey: "atk_combo_draw",
    },
    {
      id: "bifa",
      name: "笔伐",
      type: "attack",
      art: "card_brush",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [2, 3, 5],
      secondary: [2, 2, 2],
      price: 20,
      descTemplate: "连续造成 {v} 点伤害 ×2 次（均可受徽州墨加成）。",
      effectKey: "atk_multi",
    },
    {
      id: "yiqi_zaidao",
      name: "以器载道",
      type: "attack",
      art: "card_paperweight",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [4, 6, 8],
      price: 24,
      descTemplate: "每装备 1 件器物，造成 {v} 点伤害。",
      effectKey: "atk_per_equip",
    },
    {
      id: "zhengqi_fanzhen",
      name: "正气反震",
      type: "attack",
      art: "card_righteous",
      unlockable: true,
      maxStar: 3,
      cost: [0, 0, 0],
      values: [1, 1, 2],
      price: 26,
      descTemplate: "造成等同当前浩然气×{v} 的伤害，且不消耗浩然气。",
      effectKey: "atk_armor_slam",
    },
    {
      id: "huihao_chongwen",
      name: "挥毫重温",
      type: "action",
      art: "card_brush",
      unlockable: true,
      maxStar: 3,
      cost: [1, 1, 1],
      values: [1, 1, 2],
      secondary: [0, 1, 1],
      price: 24,
      descTemplate: "立即触发所有已装备器物的回合开始效果 {v} 次{s_draw}。",
      effectKey: "retrigger_equips",
    },
    {
      id: "bolan_qunshu",
      name: "博览群书",
      type: "action",
      art: "card_scroll",
      unlockable: true,
      maxStar: 3,
      cost: [1, 1, 1],
      values: [4, 7, 10],
      removeOnPlay: true,
      price: 22,
      descTemplate: "获得 {v} 点浩然气，临时生成 1 张随机装备牌置入手牌。（移除）",
      effectKey: "armor_temp_equip",
    },
    {
      id: "lishen_shouzheng",
      name: "立身守正",
      type: "action",
      art: "card_inkstone",
      unlockable: true,
      maxStar: 3,
      cost: [1, 1, 0],
      values: [2, 2, 2],
      removeOnPlay: true,
      price: 24,
      descTemplate: "使当前浩然气翻倍。（移除）",
      effectKey: "double_armor",
    },
    {
      id: "mingxin_jianxing",
      name: "明心见性",
      type: "action",
      art: "card_counter",
      unlockable: true,
      maxStar: 3,
      cost: [1, 1, 0],
      values: [2, 3, 3],
      price: 20,
      descTemplate: "抽 {v} 张牌，并净化手牌中最多 2 张「妄念」。",
      effectKey: "draw_cleanse",
    },
    {
      id: "chiyan_fu",
      name: "赤焰符",
      type: "special",
      art: "card_talisman",
      maxStar: 1,
      cost: [0, 0, 0],
      values: [12, 12, 12],
      removeOnPlay: true,
      price: 0,
      descTemplate: "玄尘子所赠：造成 12 点穿刺伤害。（移除）",
      effectKey: "pierce_dmg",
    },
    {
      id: "wangnian",
      name: "妄念",
      type: "curse",
      art: "card_delusion",
      maxStar: 1,
      cost: [1, 1, 1],
      values: [3, 3, 3],
      removeOnPlay: true,
      price: 0,
      descTemplate: "消耗 1 点行动力方能祛除；若回合结束仍在手中，失去 3 点生命。",
      effectKey: "curse_wangnian",
    },
  ] as CardDef[],

  blessings: [
    {
      id: "wenfang_sibao",
      name: "文房四宝",
      art: "card_inkstone",
      desc: "每场战斗第 1 回合，所有已装备器物的回合开始效果额外触发 1 次。",
      price: 36,
      source: "shop",
    },
    {
      id: "haoran_buqin",
      name: "浩然不侵",
      art: "card_righteous",
      desc: "每回合首次获得浩然气时，额外 +50%（向上取整）。",
      price: 34,
      source: "shop",
    },
    {
      id: "gudeng_zhaoying",
      name: "孤灯照影",
      art: "card_talisman",
      desc: "每场战斗开始时，直接对敌方造成 6 点穿刺伤害。",
      price: 32,
      source: "shop",
    },
    {
      id: "huxian_canxiang",
      name: "狐仙残香",
      art: "char_fox",
      desc: "苏小青所赠：每回合打出的第 1 张牌，回复 2 点生命并抽 1 张牌。",
      price: 0,
      source: "event",
    },
    {
      id: "qingtong_ling",
      name: "青铜镇妖铃",
      art: "char_taoist",
      desc: "玄尘子所赐：敌方每回合的第一次攻击伤害减半。",
      price: 0,
      source: "event",
    },
    {
      id: "canpo_liandeng",
      name: "残破莲灯",
      art: "node_incense",
      desc: "仁心感召（仁心 ≥ 4）：手牌上限 +1，且每回合初始行动力 +1。",
      price: 0,
      source: "alignment",
    },
  ] as BlessingDef[],

  enemies: {
    weasel: {
      id: "weasel",
      name: "讨封黄皮子",
      title: "破庙怪谈",
      art: "char_weasel",
      hp: 24,
      xp: 10,
      coins: 12,
      introLine: "「书生，你看我这身旧袍，像人，还是像仙？」",
      defeatLine: "「读书人好硬的嘴骨头……算我今夜走眼！」",
      intents: [
        { type: "attack", value: 5, label: "爪击 5" },
        { type: "armor", value: 5, label: "缩身 5甲" },
        { type: "attack", value: 7, label: "厉啸 7" },
      ],
    },
    paperman: {
      id: "paperman",
      name: "纸扎挑夫",
      title: "阴雨行脚",
      art: "char_paperman",
      hp: 30,
      xp: 12,
      coins: 15,
      introLine: "「吉时已到，公子这副皮囊，借小人扛进城去罢……」",
      defeatLine: "纸灯骤灭，残纸随雨散作一地灰烬。",
      intents: [
        { type: "multi_attack", value: 3, hits: 2, label: "纸镰 3×2" },
        { type: "curse", value: 1, label: "阴风 置入1妄念" },
        { type: "attack", value: 8, label: "压肩 8" },
      ],
    },
    weasel_elder: {
      id: "weasel_elder",
      name: "雨夜灰狐魅",
      title: "荒檐妖影",
      art: "char_weasel",
      hp: 34,
      xp: 14,
      coins: 18,
      introLine: "「讨封不成，便借公子三年文运一用！」",
      defeatLine: "灰影哀鸣一声，蹿入廊外大雨不见踪影。",
      intents: [
        { type: "attack", value: 6, label: "鬼火 6" },
        { type: "armor", value: 6, label: "妖雾 6甲" },
        { type: "multi_attack", value: 4, hits: 2, label: "乱抓 4×2" },
      ],
    },
    taoist: {
      id: "taoist",
      name: "游方道士 · 玄尘子",
      title: "斩妖除魔",
      art: "char_taoist",
      hp: 44,
      xp: 20,
      coins: 26,
      isElite: true,
      introLine: "「既不识贫道好意，那便让我掂掂你这身浩然正气！」",
      defeatLine: "「咳……好一个刚直书生。这破庙里的水，比你想的深得多。」",
      intents: [
        { type: "attack", value: 7, label: "桃木剑 7" },
        { type: "armor", value: 8, label: "八卦阵 8甲" },
        { type: "multi_attack", value: 5, hits: 2, label: "双符连击 5×2" },
      ],
    },
    fox: {
      id: "fox",
      name: "檐下狐女 · 苏小青",
      title: "残灯孤影",
      art: "char_fox",
      hp: 40,
      xp: 18,
      coins: 20,
      isElite: true,
      introLine: "「你袖中藏着那牛鼻子的赤焰符……果真天底下读书人都一样薄情！」",
      defeatLine: "她跌坐石阶，发间青灯摇曳欲灭，却仍抬眸望着你。",
      intents: [
        { type: "attack", value: 6, label: "青焰 6" },
        { type: "curse", value: 1, label: "魅影 置入1妄念" },
        { type: "multi_attack", value: 4, hits: 2, label: "狐尾抽击 4×2" },
      ],
      postBattleEventId: "evt_fox_aftermath",
    },
    monk_boss: {
      id: "monk_boss",
      name: "无相老僧",
      title: "第一章首领 · 兰若古刹",
      art: "char_monk_p1",
      artPhase2: "char_monk_p2",
      namePhase2: "枯槐诡僧",
      hp: 76,
      xp: 40,
      coins: 50,
      isBoss: true,
      introLine: "「施主既入兰若，何必再赴京城功名场？留下三魂，听老衲诵经罢。」",
      phase2Line: "袈裟崩裂，千年枯槐破体而出！「伪善书生，今日便化作老衲槐下养料！」",
      defeatLine: "枯枝寸寸化灰，残月穿云照进破殿。兰若寺的雨，终于停了。",
      intents: [
        { type: "attack", value: 8, label: "佛珠镇压 8" },
        { type: "curse", value: 1, label: "梵音惑心 1妄念" },
        { type: "armor", value: 10, label: "金钟护体 10甲" },
        { type: "attack", value: 11, label: "禅杖重击 11" },
      ],
      phase2Intents: [
        { type: "multi_attack", value: 6, hits: 2, label: "枯藤绞杀 6×2" },
        { type: "curse", value: 2, label: "槐魅噬魂 2妄念" },
        { type: "attack", value: 13, label: "幽冥鬼爪 13" },
        { type: "heal", value: 8, label: "汲取阴气 回8血" },
      ],
      postBattleEventId: "evt_chapter1_ending",
    },
  } as Record<string, EnemyDef>,

  events: {
    evt_taoist_camp: {
      id: "evt_taoist_camp",
      title: "破庙篝火 · 游方道士",
      speaker: "玄尘子",
      art: "char_taoist",
      body: "大殿偏廊燃着一堆将熄的干柴。独眼道士玄尘子擦拭着桃木剑，瞥了你一眼：「书生，后院槐树下藏着一只狐妖。这张赤焰符你且收好，见了妖物不必手软。」",
      choices: [
        {
          id: "taoist_accept",
          text: "拱手收下赤焰符",
          hint: "执念 +1 · 获得特殊牌「赤焰符」",
          zhinian: 1,
          addCard: "chiyan_fu",
          flag: "took_talisman",
          reply: "「识时务者为俊杰。」玄尘子冷笑一声，将烫手符箓拍入你掌心。",
        },
        {
          id: "taoist_decline",
          text: "婉言谢绝，道君子不妄杀",
          classTag: "儒生",
          hint: "仁心 +1 · 回复 6 点生命",
          renxin: 1,
          heal: 6,
          reply: "「迂腐！」玄尘子拂袖冷哼，却也未再相逼，你在火堆旁稍歇片刻。",
        },
        {
          id: "taoist_fight",
          text: "察觉其气息诡异，拔尺试探",
          hint: "触发精英战：游方道士 · 玄尘子（高额奖励）",
          triggerBattle: "taoist",
          reply: "「好胆！竟敢怀疑贫道！」桃木剑凌空劈来！",
        },
      ],
    },
    evt_fox_encounter: {
      id: "evt_fox_encounter",
      title: "廊下孤灯 · 苏小青",
      speaker: "苏小青",
      art: "char_fox",
      body: "雨幕深处，一名提着青灯的白衣女子轻步走来，袖口隐约露出焦黑的符伤。她凝视着你的衣襟，声音微颤：「公子，你也是替那道士来取我性命的么？」",
      choices: [
        {
          id: "fox_mercy_direct",
          text: "收起戒尺，分她半盏避雨暖火",
          classTag: "儒生",
          hint: "仁心 +2 · 获机缘「狐仙残香」· 得知第二章秘闻",
          renxin: 2,
          addBlessing: "huxian_canxiang",
          flag: "spared_fox",
          reply: "苏小青眼眶微红，摘下一缕清香放入你书箧：「兰若寺的老僧早已不是活人……公子若能活过今夜，千万莫宿前路荒野的柳家绣楼，那里的大小姐与丫鬟，皆非善类。」",
        },
        {
          id: "fox_battle_choice",
          text: "心存戒备，厉声逼退狐妖",
          hint: "触发精英战：檐下狐女 · 苏小青",
          triggerBattle: "fox",
          reply: "「果然……世间再无不惧妖邪的读书人。」青灯暴涨，妖火扑面而来！",
        },
      ],
    },
    evt_fox_aftermath: {
      id: "evt_fox_aftermath",
      title: "残灯抉择 · 狐女去留",
      speaker: "苏小青",
      art: "char_fox",
      body: "苏小青力竭跪倒在青石板上，青灯滚落一旁。远处传来玄尘子的脚步声与铜铃微响。",
      choices: [
        {
          id: "fox_spare",
          text: "遮掩行迹放她离去，并赠还青灯",
          classTag: "儒生",
          hint: "仁心 +2 · 获机缘「狐仙残香」· 揭示第二章伏笔",
          renxin: 2,
          addBlessing: "huxian_canxiang",
          flag: "spared_fox",
          reply: "她深深一福，化作白影遁入雨夜，耳畔留下一句轻语：「多谢公子不杀之恩……前路荒野柳家大宅，绣楼小姐与丫鬟皆是妖物，切记提防！」",
        },
        {
          id: "fox_handover",
          text: "高声唤来玄尘子将其收伏",
          hint: "仁心 -2 · 执念 +2 · 盘缠 +25 · 获「青铜镇妖铃」",
          renxin: -2,
          zhinian: 2,
          coins: 25,
          addBlessing: "qingtong_ling",
          flag: "betrayed_fox",
          reply: "玄尘子大喜过望，收走狐女并抛给你一枚镇妖铜铃与一袋碎银。苏小青临去前的目光，却如冰锥般刺心。",
        },
      ],
    },
    evt_chapter1_ending: {
      id: "evt_chapter1_ending",
      title: "雨霁兰若 · 第一章终",
      speaker: "残月荒寺",
      art: "bg_03_boss_shrine",
      body: "千年槐魅终于伏诛，破殿梁间透下一束清冷月光。你整了整湿透的青衫，背起书箧踏出山门。远方官道尽头，一座灯火通明的荒野大宅正隐约浮现在薄雾之中……",
      choices: [
        {
          id: "ch1_finish_ren",
          text: "秉持仁心，持灯赴前路",
          classTag: "儒生",
          hint: "结算第一章《暮雨兰若》通关记录",
          renxin: 1,
          reply: "你心念澄明，怀中书卷微暖。第二章《荒野绣楼》的帷幕，正待来日揭晓。",
        },
        {
          id: "ch1_finish_zhi",
          text: "斩尽妖邪，唯求功名大道",
          hint: "结算第一章《暮雨兰若》通关记录",
          zhinian: 1,
          reply: "你收紧腰间戒尺，眼中寒芒更盛。无论前方绣楼藏着何等妖魅，皆难阻你赴京之路。",
        },
      ],
    },
  } as Record<string, StoryEventDef>,

  levelUpChoices: [
    { id: "equip_slot", title: "器物槽位 +1", desc: "可同时装备更多文房器物（上限 4 格）", icon: "🪶" },
    { id: "max_ap", title: "初始行动力 +1", desc: "每回合开始时获得额外 1 点行动力", icon: "🏮" },
    { id: "draw_plus", title: "每回合抽牌 +1", desc: "每回合多抽 1 张牌，运转更加流畅", icon: "📜" },
    { id: "max_hp", title: "生命上限 +8", desc: "立刻提升 8 点最大生命并回满血量", icon: "❤️" },
  ],
} as const
