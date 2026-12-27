// Auto-generated from 青灯考途_三大新职业与套牌设计表.xlsx
// Contains 4 playable classes (儒生 / 剑生 / 符生 / 丹生), 90 new cards (+1 dart token), and 24 class-exclusive blessings.

export type ClassId = "rusheng" | "jiansheng" | "fusheng" | "dansheng"

export const GAME_CLASSES = {
  "rusheng": {
    "id": "rusheng",
    "name": "儒生",
    "title": "儒生 · 沈青崖",
    "archetypeLine": "文房器物 / 浩然叠甲 / 狂笔破绽",
    "desc": "攻防兼备的赶考书生，首回合额外 +1 行动力，擅以文房器物、浩然叠甲与破绽爆发克敌。",
    "art": "char_scholar",
    "hurtArt": "char_scholar_hurt",
    "badgeArt": "card_brush",
    "themeColor": "#e0be7c",
    "initHp": 42,
    "initAp": 1,
    "initMana": 0,
    "initDraw": 3,
    "initMaxHand": 6,
    "initEquipSlots": 2,
    "initPouchSlots": 3,
    "initCoins": 28,
    "skillName": "温故知新",
    "skillDesc": "每经历 3 场战斗可施展一次：从 3 张随机儒生牌中择一加入牌库。",
    "skillCooldown": 3,
    "battleSkillName": "挑灯识破",
    "battleSkillDesc": "每 2 回合可用：施加 2 层「破绽」（受伤 +50%），获得 4 点护甲并抽 1 张牌。",
    "battleSkillCd": 2,
    "archetypes": [
      "equip",
      "armor",
      "burst"
    ],
    "starterDeck": [
      "jiechi_ji",
      "jiechi_ji",
      "jiechi_ji",
      "jiechi_ji",
      "zheng_yiguan",
      "zheng_yiguan",
      "jiu_langhao",
      "fanshu",
      "haoran_qishou",
      "yili_xiangdai"
    ],
    "voiceLines": {
      "skillLine": "「青灯照幽，妖祟破绽尽显！」",
      "lowHpLine": "「咳……此灯未灭，我便不能倒在兰若！」",
      "victoryLine": "「邪祟既退，且整衣冠再行前路。」"
    }
  },
  "jiansheng": {
    "id": "jiansheng",
    "name": "剑生",
    "title": "剑生 · 沈青崖",
    "archetypeLine": "惊鸿连击 / 踏雪闪避 / 残锋流血",
    "desc": "灵动敏捷的游侠剑客，首回合额外 +1 行动力，凭 0 费连击、身法闪避与流血穿心制胜。",
    "art": "char_jiansheng",
    "hurtArt": "char_jiansheng_hurt",
    "badgeArt": "icon_class_jiansheng",
    "themeColor": "#79e5b9",
    "initHp": 36,
    "initAp": 1,
    "initMana": 0,
    "initDraw": 3,
    "initMaxHand": 7,
    "initEquipSlots": 2,
    "initPouchSlots": 3,
    "initCoins": 24,
    "skillName": "江湖觅宝",
    "skillDesc": "每经历 3 场战斗可施展一次：获得 10 盘缠，并从 3 张剑生牌中择一收入牌库。",
    "skillCooldown": 3,
    "battleSkillName": "迅捷身法",
    "battleSkillDesc": "每 3 回合可用：抽 2 张牌，且本回合行动力 +1。",
    "battleSkillCd": 3,
    "archetypes": [
      "combo",
      "dodge",
      "bleed"
    ],
    "starterDeck": [
      "js_qingfeng_ci",
      "js_qingfeng_ci",
      "js_qingfeng_ci",
      "js_taxue_bu",
      "js_taxue_bu",
      "js_xiuli_duanren",
      "js_jiefeng_tiqi",
      "js_youxia_jianqiao",
      "js_yiqiao_poli"
    ],
    "voiceLines": {
      "skillLine": "「剑出如风，妖影岂能近身！」",
      "lowHpLine": "「哼，区区皮外伤，还挡不住我手中青锋！」",
      "victoryLine": "「剑归鞘，雨渐歇，前路尚远。」"
    }
  },
  "fusheng": {
    "id": "fusheng",
    "name": "符生",
    "title": "符生 · 沈青崖",
    "archetypeLine": "灵潮天雷 / 离火焚邪 / 玄冰镇煞",
    "desc": "以灵气驱使道门符咒的法修，借聚灵倾泻天雷、离火灼烧与玄冰控场。",
    "art": "char_fusheng",
    "hurtArt": "char_fusheng_hurt",
    "badgeArt": "icon_class_fusheng",
    "themeColor": "#7cc7ff",
    "initHp": 32,
    "initAp": 1,
    "initMana": 10,
    "initDraw": 3,
    "initMaxHand": 7,
    "initEquipSlots": 1,
    "initPouchSlots": 3,
    "initCoins": 22,
    "skillName": "灵泉聚气",
    "skillDesc": "每经历 3 场战斗可施展一次：永久灵气上限 +3，并回复 6 点生命。",
    "skillCooldown": 3,
    "battleSkillName": "借法重施",
    "battleSkillDesc": "每 3 回合可用：回复 4 点灵气，本回合下 1 张符咒牌效果触发 2 次。",
    "battleSkillCd": 3,
    "archetypes": [
      "storm",
      "fire",
      "frost"
    ],
    "starterDeck": [
      "fs_yinling_jue",
      "fs_yinling_jue",
      "fs_yinling_jue",
      "fs_chiyan_fuzhou",
      "fs_chiyan_fuzhou",
      "fs_hanshuang_fu",
      "fs_hanshuang_fu",
      "fs_juling_fuchen",
      "fs_ningshen_zhou",
      "fs_hushen_lingfu"
    ],
    "voiceLines": {
      "skillLine": "「敕令既下，天雷离火听吾号令！」",
      "lowHpLine": "「灵气将竭……且以心血续此残符！」",
      "victoryLine": "「符焚煞散，道心清明。」"
    }
  },
  "dansheng": {
    "id": "dansheng",
    "name": "丹生",
    "title": "丹生 · 沈青崖",
    "archetypeLine": "炼丹调合 / 剧毒腐蚀 / 血祭暗影",
    "desc": "融百草药理与幽冥血炼于一炉，擅药剂调合、剧毒蚀骨与气血淬炼。",
    "art": "char_dansheng",
    "hurtArt": "char_dansheng_hurt",
    "badgeArt": "icon_class_dansheng",
    "themeColor": "#c39bff",
    "initHp": 32,
    "initAp": 1,
    "initMana": 6,
    "initDraw": 3,
    "initMaxHand": 7,
    "initEquipSlots": 1,
    "initPouchSlots": 3,
    "initCoins": 22,
    "skillName": "采药炼丹",
    "skillDesc": "每经历 3 场战斗可施展一次：从 3 张丹生牌中择一加入牌库，或获 1 枚朱砂丹。",
    "skillCooldown": 3,
    "battleSkillName": "药性催化",
    "battleSkillDesc": "每 3 回合可用：立刻结算敌方墨毒与灼烧各 1 次（若无负面状态则回复 4 点生命）。",
    "battleSkillCd": 3,
    "archetypes": [
      "brew",
      "poison",
      "shadow"
    ],
    "starterDeck": [
      "ds_caiyao_juling",
      "ds_caiyao_juling",
      "ds_caiyao_juling",
      "ds_dusha_san",
      "ds_dusha_san",
      "ds_chiyan_yaoping",
      "ds_chiyan_yaoping",
      "ds_liandan_yaoding",
      "ds_huichun_tang",
      "ds_fenyao_dai"
    ],
    "voiceLines": {
      "skillLine": "「丹炉火起，毒煞皆化掌中药引！」",
      "lowHpLine": "「咳……以身试毒，方知生门所在！」",
      "victoryLine": "「药香散尽，邪祟伏诛。」"
    }
  }
} as const

export const NEW_CLASS_CARDS = [
  {
    "id": "js_qingfeng_ci",
    "name": "青锋刺",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_qingfeng",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      3,
      4,
      6
    ],
    "price": 12,
    "descTemplate": "造成 {v} 点伤害。",
    "effectKey": "dmg",
    "starter": true
  },
  {
    "id": "js_taxue_bu",
    "name": "踏雪步",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_taxue",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      1,
      2
    ],
    "price": 14,
    "descTemplate": "获得 {v} 层「闪避」（抵挡下次非蓄力攻击最多 8 伤），并获得 {s} 点护甲。",
    "effectKey": "gain_dodge_armor",
    "archetype": "dodge",
    "starter": true,
    "secondary": [
      2,
      4,
      6
    ]
  },
  {
    "id": "js_xiuli_duanren",
    "name": "袖里短刃",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_dagger",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 14,
    "descTemplate": "造成 {v} 点伤害，并施加 {s} 层「流血」（敌方受击时额外扣血）。",
    "effectKey": "atk_bleed",
    "archetype": "bleed",
    "starter": true,
    "secondary": [
      1,
      2,
      3
    ]
  },
  {
    "id": "js_jiefeng_tiqi",
    "name": "借风提气",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_sprint",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      3
    ],
    "price": 16,
    "descTemplate": "抽 {v} 张牌，并获得 {s} 点行动力。（移除）",
    "effectKey": "draw_gain_ap",
    "exhaust": true,
    "archetype": "combo",
    "starter": true,
    "secondary": [
      1,
      1,
      2
    ]
  },
  {
    "id": "js_youxia_jianqiao",
    "name": "游侠剑鞘",
    "type": "equip",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_scabbard",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 18,
    "descTemplate": "装备：每回合开始额外抽 {v} 张牌{s_ap}。",
    "effectKey": "equip_turn_draw_ap",
    "archetype": "combo",
    "starter": true,
    "secondary": [
      0,
      0,
      1
    ]
  },
  {
    "id": "js_yiqiao_poli",
    "name": "以巧破力",
    "type": "counter",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_parry",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      5,
      7,
      10
    ],
    "price": 18,
    "descTemplate": "反制：敌方下次攻击抵挡最多 10 点伤害，反击 {v} 点伤害并抽 {s} 张牌。",
    "effectKey": "counter_dodge_draw",
    "archetype": "dodge",
    "starter": true,
    "secondary": [
      1,
      1,
      2
    ]
  },
  {
    "id": "js_choumou",
    "name": "蓄势谋定",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_scheme",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 24,
    "descTemplate": "本回合打出的下 {v} 张攻击牌或行动牌效果触发 2 次。（移除）",
    "effectKey": "double_next_n_cards",
    "archetype": "combo",
    "unlockable": true,
    "removeOnPlay": true
  },
  {
    "id": "js_ruodian_zhencha",
    "name": "察微观隙",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_scout",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 22,
    "descTemplate": "施加 {v} 层「破绽」，并抽 {s} 张牌。",
    "effectKey": "apply_vuln_draw",
    "archetype": "combo",
    "unlockable": true,
    "secondary": [
      1,
      2,
      2
    ]
  },
  {
    "id": "js_jinghong_zhuiying",
    "name": "惊鸿追影",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_pursuit",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 24,
    "descTemplate": "造成 {v} 点伤害；本回合此前每打过 1 张行动牌，额外追加 1 次同值伤害。",
    "effectKey": "atk_per_action_played",
    "archetype": "combo",
    "unlockable": true
  },
  {
    "id": "js_lianzhu_kuaijian",
    "name": "连珠快剑",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_rapid_sword",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 24,
    "descTemplate": "连续造成 {v} 点伤害 ×{s} 次。",
    "effectKey": "atk_multi",
    "archetype": "combo",
    "unlockable": true,
    "secondary": [
      3,
      3,
      4
    ]
  },
  {
    "id": "js_shuangji_tonggong",
    "name": "双弦竹弓",
    "type": "equip",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_bow",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 26,
    "descTemplate": "装备：每回合打出的第 1 张攻击牌伤害翻倍（2★起前 {v} 张翻倍）。",
    "effectKey": "equip_double_first_atk",
    "archetype": "combo",
    "unlockable": true
  },
  {
    "id": "js_jifeng_lianzhan",
    "name": "疾风步法",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_agility",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      2,
      3
    ],
    "price": 20,
    "descTemplate": "获得 {v} 点行动力，并抽 {s} 张牌。（移除）",
    "effectKey": "gain_ap_draw",
    "exhaust": true,
    "archetype": "combo",
    "unlockable": true,
    "secondary": [
      1,
      1,
      2
    ]
  },
  {
    "id": "js_tanlu_xunyin",
    "name": "探路寻银",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_coins",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      6,
      9,
      12
    ],
    "price": 20,
    "descTemplate": "获得 {v} 盘缠，并抽 {s} 张牌。（移除）",
    "effectKey": "gain_coins_draw",
    "archetype": "combo",
    "unlockable": true,
    "secondary": [
      1,
      2,
      2
    ],
    "removeOnPlay": true
  },
  {
    "id": "js_jinbi_feibiao",
    "name": "掷钱问路",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_coin_blade",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 22,
    "descTemplate": "造成 {v} 点伤害；本场战斗每获得过 10 盘缠，伤害 +{s}。",
    "effectKey": "atk_scale_coins",
    "archetype": "combo",
    "unlockable": true,
    "secondary": [
      3,
      4,
      6
    ]
  },
  {
    "id": "js_lingqiao_yupei",
    "name": "灵巧玉佩",
    "type": "equip",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_jade_charm",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      1,
      1
    ],
    "secondary": [
      0,
      0,
      2
    ],
    "price": 24,
    "descTemplate": "装备：每回合开始时获得 {v} 层「闪避」{s_turn_arm}。",
    "effectKey": "equip_turn_dodge",
    "archetype": "dodge",
    "unlockable": true
  },
  {
    "id": "js_xiuli_feidao",
    "name": "袖里飞刀",
    "type": "equip",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_throwing_knife",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 26,
    "descTemplate": "装备：每当你成功「闪避」攻击时，对敌方造成 {v} 点穿刺伤害。",
    "effectKey": "equip_dodge_counter",
    "archetype": "dodge",
    "unlockable": true
  },
  {
    "id": "js_canying_shenfa",
    "name": "残影步",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_afterimage",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 22,
    "descTemplate": "获得 {v} 层「闪避」，并抽 {s} 张牌。",
    "effectKey": "gain_dodge_draw",
    "archetype": "dodge",
    "unlockable": true,
    "secondary": [
      1,
      1,
      2
    ]
  },
  {
    "id": "js_xusheng_zhiji",
    "name": "避锋借势",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_riposte",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 22,
    "descTemplate": "造成 {v} 点伤害；若当前拥有「闪避」，额外造成 {s} 点穿刺伤害。",
    "effectKey": "atk_bonus_if_dodge",
    "archetype": "dodge",
    "unlockable": true,
    "secondary": [
      3,
      4,
      6
    ]
  },
  {
    "id": "js_yeyu_doupen",
    "name": "夜雨蓑衣",
    "type": "equip",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_cloak",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 24,
    "descTemplate": "装备：每当你触发「闪避」时，获得 {v} 点护甲并抽 1 张牌（每回合限 2 次）。",
    "effectKey": "equip_dodge_armor_draw",
    "archetype": "dodge",
    "unlockable": true
  },
  {
    "id": "js_huifeng_fanji",
    "name": "回风拂柳",
    "type": "counter",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_willow_counter",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      6,
      9,
      13
    ],
    "price": 22,
    "descTemplate": "反制：敌方下次攻击抵挡最多 10 点伤害，并反击 {v} 点伤害。",
    "effectKey": "counter_dodge_strike",
    "archetype": "dodge",
    "unlockable": true
  },
  {
    "id": "js_bingxi_ningShen",
    "name": "屏息凝神",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_focus_breath",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 22,
    "descTemplate": "获得 {v} 层「闪避」与 {s} 点护甲；下回合开始行动力 +1。（移除）",
    "effectKey": "dodge_armor_next_ap",
    "archetype": "dodge",
    "unlockable": true,
    "secondary": [
      6,
      9,
      12
    ],
    "removeOnPlay": true
  },
  {
    "id": "js_feiyan_fan",
    "name": "飞燕回掠",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_swallow",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      4,
      6,
      8
    ],
    "price": 20,
    "descTemplate": "造成 {v} 点伤害，获得 {s} 层「闪避」。",
    "effectKey": "atk_gain_dodge",
    "archetype": "dodge",
    "unlockable": true,
    "secondary": [
      1,
      2,
      2
    ]
  },
  {
    "id": "js_canfeng_liren",
    "name": "残锋古刃",
    "type": "equip",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_keen_blade",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      3
    ],
    "price": 26,
    "descTemplate": "装备：每次打出攻击牌时，额外施加 {v} 层「流血」并触发 1 次流血伤害。",
    "effectKey": "equip_atk_bleed_proc",
    "archetype": "bleed",
    "unlockable": true
  },
  {
    "id": "js_liren_chuanxin",
    "name": "利刃穿心",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_pierce_heart",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      3,
      4,
      6
    ],
    "price": 26,
    "descTemplate": "造成 {v} 点穿刺伤害 ×{s} 次；每次命中均触发敌方当前「流血」伤害。",
    "effectKey": "atk_multi_trigger_bleed",
    "archetype": "bleed",
    "unlockable": true,
    "secondary": [
      2,
      3,
      3
    ]
  },
  {
    "id": "js_jiandai_beijian",
    "name": "竹筒箭袋",
    "type": "equip",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_quiver",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 24,
    "descTemplate": "装备：每回合开始将 {v} 张 0 费「暗镖」（4 伤 +2 流血，移除）置入手牌。",
    "effectKey": "equip_gen_dart",
    "archetype": "bleed",
    "unlockable": true
  },
  {
    "id": "js_cuidu_duanjian",
    "name": "淬墨毒箭",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_poison_arrow",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      2,
      3,
      5
    ],
    "price": 20,
    "descTemplate": "造成 {v} 点伤害，施加 {s} 层「墨毒」。",
    "effectKey": "atk_poison",
    "archetype": "bleed",
    "unlockable": true,
    "secondary": [
      3,
      5,
      7
    ]
  },
  {
    "id": "js_silie_shangKou",
    "name": "裂创追魂",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_rend",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      2,
      3
    ],
    "price": 24,
    "descTemplate": "使敌方当前「流血」层数翻倍（3★为 ×3），并立刻结算 {s} 次流血伤害。",
    "effectKey": "double_bleed_proc",
    "archetype": "bleed",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "js_gehou_yiji",
    "name": "封喉一剑",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_throat_cut",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      5,
      7,
      10
    ],
    "price": 22,
    "descTemplate": "造成 {v} 点伤害，施加 {s} 层「流血」，并抽 1 张牌。",
    "effectKey": "atk_bleed_draw",
    "archetype": "bleed",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "js_kuxue_jianqi",
    "name": "饮血剑气",
    "type": "action",
    "classId": "jiansheng",
    "costType": "ap",
    "art": "card_js_blood_thirst",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 22,
    "descTemplate": "结算敌方「流血」{v} 次，每触发 1 层回复 1 点生命（上限 {s}）。",
    "effectKey": "proc_bleed_heal",
    "archetype": "bleed",
    "unlockable": true,
    "secondary": [
      3,
      5,
      7
    ]
  },
  {
    "id": "js_san_hua_biao",
    "name": "散花暗镖",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_fan_darts",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      1,
      2,
      3
    ],
    "price": 18,
    "descTemplate": "造成 {v} 点伤害 ×{s} 次，每次附带 1 层「流血」。（移除）",
    "effectKey": "atk_multi_bleed",
    "archetype": "bleed",
    "unlockable": true,
    "secondary": [
      2,
      3,
      3
    ],
    "removeOnPlay": true
  },
  {
    "id": "fs_yinling_jue",
    "name": "引灵诀",
    "type": "mana",
    "classId": "fusheng",
    "costType": "free",
    "art": "card_fs_mana_base",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 12,
    "descTemplate": "获得 {v} 点灵气{s_draw}。",
    "effectKey": "gain_mana_draw",
    "starter": true,
    "secondary": [
      0,
      1,
      1
    ]
  },
  {
    "id": "fs_chiyan_fuzhou",
    "name": "赤焰符咒",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_fireball",
    "maxStar": 3,
    "cost": [
      3,
      3,
      3
    ],
    "values": [
      5,
      8,
      12
    ],
    "price": 14,
    "descTemplate": "造成 {v} 点法术伤害，并施加 {s} 层「灼烧」（回合末穿刺掉血）。",
    "effectKey": "spell_dmg_burn",
    "archetype": "fire",
    "starter": true,
    "secondary": [
      1,
      2,
      3
    ]
  },
  {
    "id": "fs_hanshuang_fu",
    "name": "寒霜符",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_ice_shard",
    "maxStar": 3,
    "cost": [
      3,
      3,
      3
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 14,
    "descTemplate": "造成 {v} 点法术伤害，并施加 {s} 层「寒冷」（敌方下次攻击伤害降低）。",
    "effectKey": "spell_dmg_chill",
    "archetype": "frost",
    "starter": true,
    "secondary": [
      1,
      2,
      3
    ]
  },
  {
    "id": "fs_juling_fuchen",
    "name": "聚灵拂尘",
    "type": "equip",
    "classId": "fusheng",
    "costType": "free",
    "art": "card_fs_whisk",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      1,
      2,
      3
    ],
    "price": 20,
    "descTemplate": "装备：每当你获得灵气时，对敌方造成 {v} 点穿刺伤害。",
    "effectKey": "equip_mana_gain_dmg",
    "archetype": "storm",
    "starter": true
  },
  {
    "id": "fs_ningshen_zhou",
    "name": "凝神观气",
    "type": "action",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_focus",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      3
    ],
    "price": 16,
    "descTemplate": "抽 {v} 张牌，并获得 {s} 点灵气。",
    "effectKey": "draw_gain_mana",
    "starter": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "fs_hushen_lingfu",
    "name": "护身灵符",
    "type": "mana",
    "classId": "fusheng",
    "costType": "free",
    "art": "card_fs_mana_shield",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      4,
      6,
      8
    ],
    "price": 16,
    "descTemplate": "获得 {v} 点灵气与 {s} 点护甲。",
    "effectKey": "gain_mana_armor",
    "archetype": "frost",
    "starter": true,
    "secondary": [
      6,
      9,
      13
    ]
  },
  {
    "id": "fs_hufeng_huanlei",
    "name": "呼风唤雷",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_hurricane",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      1,
      1.5,
      2
    ],
    "price": 26,
    "descTemplate": "消耗所有当前灵气，每消耗 1 点造成 {v} 点法术伤害（向上取整）。",
    "effectKey": "spell_exhaust_mana_dmg",
    "archetype": "storm",
    "unlockable": true,
    "tags": [
      "exhaust_mana"
    ]
  },
  {
    "id": "fs_yinlei_taomuzhang",
    "name": "引雷桃木杖",
    "type": "equip",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_storm_staff",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      2,
      3,
      5
    ],
    "price": 26,
    "descTemplate": "装备：每打出 1 张符咒牌，立刻回复 {v} 点灵气。",
    "effectKey": "equip_spell_refund_mana",
    "archetype": "storm",
    "unlockable": true
  },
  {
    "id": "fs_lingqi_pengzhang",
    "name": "灵气澎湃",
    "type": "mana",
    "classId": "fusheng",
    "costType": "free",
    "art": "card_fs_mana_surge",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      2,
      2,
      3
    ],
    "price": 26,
    "descTemplate": "使当前灵气翻倍（3★为 ×2 并额外 +{s} 点）。（移除）",
    "effectKey": "double_mana",
    "archetype": "storm",
    "unlockable": true,
    "secondary": [
      0,
      2,
      4
    ],
    "removeOnPlay": true
  },
  {
    "id": "fs_lingchao_yongdong",
    "name": "灵潮涌动",
    "type": "mana",
    "classId": "fusheng",
    "costType": "free",
    "art": "card_fs_mana_tide",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      7,
      10,
      14
    ],
    "price": 22,
    "descTemplate": "获得 {v} 点灵气，并抽 {s} 张牌。",
    "effectKey": "gain_mana_draw",
    "archetype": "storm",
    "unlockable": true,
    "secondary": [
      1,
      1,
      2
    ]
  },
  {
    "id": "fs_leiyun_fu",
    "name": "雷云镇魔符",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_thunder_cloud",
    "maxStar": 3,
    "cost": [
      6,
      6,
      5
    ],
    "values": [
      4,
      6,
      8
    ],
    "price": 24,
    "descTemplate": "连续劈落 {s} 道天雷，每道造成 {v} 点法术伤害。",
    "effectKey": "spell_multi_dmg",
    "archetype": "storm",
    "unlockable": true,
    "secondary": [
      3,
      3,
      4
    ]
  },
  {
    "id": "fs_zhusha_zengfu",
    "name": "朱砂增幅",
    "type": "action",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_spell_amp",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 24,
    "descTemplate": "本回合打出的下 {v} 张符咒牌效果翻倍，并回复 {s} 点灵气。",
    "effectKey": "double_next_spell_mana",
    "archetype": "storm",
    "unlockable": true,
    "secondary": [
      3,
      5,
      7
    ]
  },
  {
    "id": "fs_lingli_chendian",
    "name": "灵力沉淀",
    "type": "mana",
    "classId": "fusheng",
    "costType": "free",
    "art": "card_fs_mana_crystal",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      3,
      5,
      7
    ],
    "price": 22,
    "descTemplate": "获得 {v} 点灵气并抽 1 张牌；本场战斗每回合开始额外获得 {s} 点灵气。（移除）",
    "effectKey": "gain_mana_perm_regen",
    "archetype": "storm",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ],
    "removeOnPlay": true
  },
  {
    "id": "fs_zhao_mo_ling",
    "name": "请神入窍",
    "type": "mana",
    "classId": "fusheng",
    "costType": "free",
    "art": "card_fs_possessed",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      5,
      8,
      12
    ],
    "price": 20,
    "descTemplate": "获得 {v} 点灵气，抽 {s} 张牌。（移除）",
    "effectKey": "gain_mana_draw",
    "archetype": "storm",
    "unlockable": true,
    "secondary": [
      2,
      2,
      3
    ],
    "removeOnPlay": true
  },
  {
    "id": "fs_sanmei_zhenhuo",
    "name": "三昧真火",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_pyroblast",
    "maxStar": 3,
    "cost": [
      8,
      8,
      7
    ],
    "values": [
      14,
      20,
      28
    ],
    "price": 26,
    "descTemplate": "造成 {v} 点法术伤害，并施加 {s} 层「灼烧」。",
    "effectKey": "spell_dmg_burn",
    "archetype": "fire",
    "unlockable": true,
    "secondary": [
      4,
      6,
      8
    ]
  },
  {
    "id": "fs_chiyan_huoju",
    "name": "赤焰铜灯",
    "type": "equip",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_torch",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      2,
      3,
      5
    ],
    "price": 26,
    "descTemplate": "装备：本场战斗你造成的所有法术与灼烧伤害 +{v}。",
    "effectKey": "equip_spell_fire_buff",
    "archetype": "fire",
    "unlockable": true
  },
  {
    "id": "fs_lihuo_fumo",
    "name": "离火附符",
    "type": "action",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_fire_enchant",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 24,
    "descTemplate": "本场战斗每次打出符咒牌，额外施加 {v} 层「灼烧」。（移除）",
    "effectKey": "buff_spell_add_burn",
    "archetype": "fire",
    "unlockable": true,
    "removeOnPlay": true
  },
  {
    "id": "fs_yin_huo_fu",
    "name": "引火催焚",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_ignite",
    "maxStar": 3,
    "cost": [
      4,
      4,
      3
    ],
    "values": [
      2,
      2,
      3
    ],
    "price": 24,
    "descTemplate": "使敌方「灼烧」层数翻倍，并立刻结算 {v} 次灼烧伤害。",
    "effectKey": "double_burn_proc",
    "archetype": "fire",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "fs_yehuo_fenshen",
    "name": "业火焚邪",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_hellfire",
    "maxStar": 3,
    "cost": [
      6,
      6,
      5
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 24,
    "descTemplate": "施加 {s} 层「灼烧」，随后敌方每有 1 层灼烧造成 {v} 点穿刺伤害。",
    "effectKey": "spell_burn_detonate",
    "archetype": "fire",
    "unlockable": true,
    "secondary": [
      3,
      4,
      5
    ]
  },
  {
    "id": "fs_lihuo_zhen",
    "name": "离火八卦阵",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_fire_ward",
    "maxStar": 3,
    "cost": [
      4,
      4,
      4
    ],
    "values": [
      8,
      12,
      16
    ],
    "price": 20,
    "descTemplate": "获得 {v} 点护甲，并对敌方施加 {s} 层「灼烧」。",
    "effectKey": "spell_armor_burn",
    "archetype": "fire",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "fs_huofeng_liaoyuan",
    "name": "星火燎原",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_spark",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      3,
      5,
      7
    ],
    "price": 18,
    "descTemplate": "造成 {v} 点法术伤害，施加 {s} 层「灼烧」，并抽 1 张牌。",
    "effectKey": "spell_dmg_burn_draw",
    "archetype": "fire",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "fs_zhuyin_kuwei",
    "name": "焚纸化煞",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_wither",
    "maxStar": 3,
    "cost": [
      5,
      5,
      4
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 22,
    "descTemplate": "造成 {v} 点穿刺伤害，净化手牌 1 张诅咒；每净化 1 张额外施加 {s} 层灼烧。",
    "effectKey": "spell_cleanse_burn",
    "archetype": "fire",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "fs_bingfeng_qianli",
    "name": "玄冰镇煞",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_blizzard",
    "maxStar": 3,
    "cost": [
      7,
      7,
      6
    ],
    "values": [
      9,
      13,
      18
    ],
    "price": 26,
    "descTemplate": "造成 {v} 点法术伤害，并施加 {s} 层「寒冷」（本回合敌伤大幅降低）。",
    "effectKey": "spell_dmg_chill",
    "archetype": "frost",
    "unlockable": true,
    "secondary": [
      4,
      6,
      8
    ]
  },
  {
    "id": "fs_juedui_lingdu",
    "name": "太阴凝霜",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_abs_zero",
    "maxStar": 3,
    "cost": [
      6,
      6,
      5
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 26,
    "descTemplate": "使敌方「寒冷」层数翻倍，并造成等同寒冷层数×{v} 的穿刺伤害。（移除）",
    "effectKey": "spell_double_chill_dmg",
    "archetype": "frost",
    "unlockable": true,
    "secondary": [
      6,
      9,
      12
    ],
    "removeOnPlay": true
  },
  {
    "id": "fs_fashu_sudun",
    "name": "灵符塑甲",
    "type": "action",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_spell_armor",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      3,
      4,
      6
    ],
    "price": 24,
    "descTemplate": "本场战斗每打出 1 张符咒牌，获得 {v} 点护甲。（移除）",
    "effectKey": "buff_spell_gain_armor",
    "archetype": "frost",
    "unlockable": true,
    "removeOnPlay": true
  },
  {
    "id": "fs_zhaohun_shuijing",
    "name": "照魂琉璃球",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_crystal_ball",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 22,
    "descTemplate": "抽 {v} 张牌，并将手牌中 1 张符咒牌复制 1 张置入手牌（本回合 0 灵气）。",
    "effectKey": "spell_draw_copy_spell",
    "archetype": "frost",
    "unlockable": true
  },
  {
    "id": "fs_daojia_miji",
    "name": "太清符录",
    "type": "equip",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_grimoire",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      1,
      1,
      2
    ],
    "price": 24,
    "descTemplate": "装备：每回合开始抽 {v} 张牌，并回复 {s} 点灵气。",
    "effectKey": "equip_turn_draw_mana",
    "archetype": "frost",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "fs_hanbing_hufu",
    "name": "玄冰玉符",
    "type": "equip",
    "classId": "fusheng",
    "costType": "ap",
    "art": "card_fs_frost_charm",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 22,
    "descTemplate": "装备：每回合开始对敌方施加 {v} 层「寒冷」。",
    "effectKey": "equip_turn_chill",
    "archetype": "frost",
    "unlockable": true
  },
  {
    "id": "fs_shuanghua_bao",
    "name": "霜华护体",
    "type": "spell",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_frost_nova",
    "maxStar": 3,
    "cost": [
      4,
      4,
      3
    ],
    "values": [
      8,
      12,
      16
    ],
    "price": 20,
    "descTemplate": "获得 {v} 点护甲，并施加 {s} 层「寒冷」。",
    "effectKey": "spell_armor_chill",
    "archetype": "frost",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "fs_qimen_zhuanyi",
    "name": "奇门移咒",
    "type": "counter",
    "classId": "fusheng",
    "costType": "mana",
    "art": "card_fs_spell_shift",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      6,
      9,
      13
    ],
    "price": 22,
    "descTemplate": "反制：抵消敌方下次攻击或诅咒，反弹 {v} 点法术伤害并施加 {s} 层寒冷。",
    "effectKey": "counter_spell_chill",
    "archetype": "frost",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ]
  },
  {
    "id": "ds_caiyao_juling",
    "name": "草木聚灵",
    "type": "mana",
    "classId": "dansheng",
    "costType": "free",
    "art": "card_ds_herb_mana",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      3,
      5,
      8
    ],
    "price": 12,
    "descTemplate": "获得 {v} 点灵气{s_draw}。",
    "effectKey": "gain_mana_draw",
    "starter": true,
    "secondary": [
      0,
      1,
      1
    ]
  },
  {
    "id": "ds_dusha_san",
    "name": "毒砂散",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_poison_vial",
    "maxStar": 3,
    "cost": [
      2,
      2,
      2
    ],
    "values": [
      2,
      3,
      5
    ],
    "price": 14,
    "descTemplate": "药剂：造成 {v} 点伤害，并施加 {s} 层「墨毒」。",
    "effectKey": "potion_dmg_poison",
    "archetype": "poison",
    "starter": true,
    "secondary": [
      3,
      5,
      7
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_chiyan_yaoping",
    "name": "离火丹砂",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_fire_vial",
    "maxStar": 3,
    "cost": [
      2,
      2,
      2
    ],
    "values": [
      3,
      5,
      7
    ],
    "price": 14,
    "descTemplate": "药剂：造成 {v} 点伤害，并施加 {s} 层「灼烧」。",
    "effectKey": "potion_dmg_burn",
    "archetype": "brew",
    "starter": true,
    "secondary": [
      2,
      3,
      5
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_liandan_yaoding",
    "name": "青铜小丹炉",
    "type": "equip",
    "classId": "dansheng",
    "costType": "free",
    "art": "card_ds_cauldron",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      1,
      1,
      2
    ],
    "price": 22,
    "descTemplate": "装备：每回合打出 ≥2 张「药剂」牌时，调合生成 {v} 张 0 费「合欢奇丹」（融合末张药剂效果，移除）。",
    "effectKey": "equip_brew_beaker",
    "archetype": "brew",
    "starter": true
  },
  {
    "id": "ds_huichun_tang",
    "name": "安神回春汤",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_heal_tea",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      5,
      8,
      12
    ],
    "price": 16,
    "descTemplate": "药剂：回复 {v} 点生命，并获得 {s} 点护甲。",
    "effectKey": "potion_heal_armor",
    "archetype": "shadow",
    "starter": true,
    "secondary": [
      3,
      5,
      7
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_fenyao_dai",
    "name": "百草药囊",
    "type": "action",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_pouch",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      2,
      2,
      3
    ],
    "price": 16,
    "descTemplate": "抽 {v} 张牌；若抽到「药剂」牌，本回合其灵气消耗 -1。",
    "effectKey": "draw_discount_potion",
    "archetype": "brew",
    "starter": true
  },
  {
    "id": "ds_baiwei_geng",
    "name": "百味合丹",
    "type": "action",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_cocktail",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      1,
      2
    ],
    "price": 26,
    "descTemplate": "立刻触发手牌中所有「药剂」牌的效果 {v} 次（不消耗药剂），并抽 {s} 张牌。（移除）",
    "effectKey": "trigger_hand_potions",
    "archetype": "brew",
    "unlockable": true,
    "removeOnPlay": true,
    "secondary": [
      1,
      1,
      2
    ]
  },
  {
    "id": "ds_wenhuo_mandun",
    "name": "文火秘炼",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_refine",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 24,
    "descTemplate": "本场战斗中，手牌所有「药剂」牌的伤害与层数数值永久 +{v}。",
    "effectKey": "buff_hand_potions",
    "archetype": "brew",
    "unlockable": true
  },
  {
    "id": "ds_yaoxing_qiangxiao",
    "name": "药性提纯",
    "type": "action",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_empower",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 22,
    "descTemplate": "本回合打出的下 {v} 张「药剂」牌效果触发 2 次。",
    "effectKey": "double_next_potions",
    "archetype": "brew",
    "unlockable": true
  },
  {
    "id": "ds_nongsuo_danfang",
    "name": "浓缩丹方",
    "type": "action",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_concentrate",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      2,
      2
    ],
    "price": 24,
    "descTemplate": "使敌方所有负面状态（墨毒/灼烧/破绽）层数 ×{v}，并抽 {s} 张牌。（移除）",
    "effectKey": "multiply_all_debuffs",
    "archetype": "brew",
    "unlockable": true,
    "secondary": [
      0,
      1,
      1
    ],
    "removeOnPlay": true
  },
  {
    "id": "ds_bingbohe_lu",
    "name": "薄荷清露",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_mint",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 22,
    "descTemplate": "药剂：获得 {v} 点行动力，并抽 {s} 张牌。",
    "effectKey": "potion_ap_draw",
    "archetype": "brew",
    "unlockable": true,
    "secondary": [
      1,
      1,
      2
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_yinyao_ling",
    "name": "引药寻方",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_fetch_potion",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 20,
    "descTemplate": "从牌堆检索 {v} 张「药剂」牌置入手牌。",
    "effectKey": "fetch_potions",
    "archetype": "brew",
    "unlockable": true
  },
  {
    "id": "ds_yanmo_yaofen",
    "name": "玉杵研药",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_grind",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      2,
      2,
      3
    ],
    "price": 20,
    "descTemplate": "抽 {v} 张牌，并回复 {s} 点灵气。",
    "effectKey": "draw_gain_mana",
    "archetype": "brew",
    "unlockable": true,
    "secondary": [
      1,
      2,
      2
    ]
  },
  {
    "id": "ds_lingshen_tang",
    "name": "参茸元气饮",
    "type": "mana",
    "classId": "dansheng",
    "costType": "free",
    "art": "card_ds_tonic",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      10,
      15,
      22
    ],
    "price": 22,
    "descTemplate": "立刻获得 {v} 点灵气。（移除）",
    "effectKey": "gain_mana_burst",
    "archetype": "brew",
    "unlockable": true,
    "removeOnPlay": true
  },
  {
    "id": "ds_duxing_diejia",
    "name": "以毒攻毒",
    "type": "equip",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_toxic_stack",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      1,
      2,
      3
    ],
    "price": 26,
    "descTemplate": "装备：每当你施加「墨毒」时，额外多施加 {v} 层。",
    "effectKey": "equip_bonus_poison",
    "archetype": "poison",
    "unlockable": true
  },
  {
    "id": "ds_fushi_yaoshui",
    "name": "化骨腐水",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_acid",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      2,
      3,
      4
    ],
    "price": 22,
    "descTemplate": "药剂：施加 {v} 层「破绽」与 {s} 层「墨毒」。",
    "effectKey": "potion_vuln_poison",
    "archetype": "poison",
    "unlockable": true,
    "secondary": [
      3,
      4,
      6
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_nianxing_yaogao",
    "name": "缚妖毒膏",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_sticky",
    "maxStar": 3,
    "cost": [
      3,
      3,
      3
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 20,
    "descTemplate": "药剂：施加 {v} 层「墨毒」与 {s} 层「寒冷」。",
    "effectKey": "potion_poison_chill",
    "archetype": "poison",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_wenyi_manyan",
    "name": "瘴气弥漫",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_plague",
    "maxStar": 3,
    "cost": [
      6,
      5,
      5
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 24,
    "descTemplate": "药剂：施加 {v} 层「墨毒」，并立刻结算 {s} 次墨毒伤害。{s_keep3}",
    "effectKey": "potion_poison_proc",
    "archetype": "poison",
    "unlockable": true,
    "removeOnPlay": true,
    "keepAtStar3": true,
    "secondary": [
      1,
      1,
      2
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_dubao_cuixin",
    "name": "毒发攻心",
    "type": "action",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_poison_burst",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      1,
      2,
      2
    ],
    "price": 26,
    "descTemplate": "立刻结算敌方「墨毒」伤害 {v} 次，且本次结算不衰减层数。（移除）",
    "effectKey": "proc_poison_no_decay",
    "archetype": "poison",
    "unlockable": true,
    "removeOnPlay": true
  },
  {
    "id": "ds_yuanshi_peifang",
    "name": "古方药匣",
    "type": "equip",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_recipe_box",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      1,
      1,
      2
    ],
    "price": 24,
    "descTemplate": "装备：每回合开始随机将 {v} 张 0 费临时「药剂」牌置入手牌（移除）。",
    "effectKey": "equip_turn_gen_potion",
    "archetype": "poison",
    "unlockable": true,
    "removeOnPlay": true
  },
  {
    "id": "ds_duwu_huti",
    "name": "毒雾护身",
    "type": "counter",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_toxic_mist",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 22,
    "descTemplate": "反制：敌方下次攻击伤害减半，获得 {s} 点护甲并施加 {v} 层「墨毒」。",
    "effectKey": "counter_armor_poison",
    "archetype": "poison",
    "unlockable": true,
    "secondary": [
      5,
      8,
      11
    ]
  },
  {
    "id": "ds_qudu_zhuanhua",
    "name": "转煞为毒",
    "type": "action",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_transmute",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 20,
    "descTemplate": "净化手牌中最多 2 张诅咒牌，施加 {v} 层「墨毒」并抽 {s} 张牌。",
    "effectKey": "cleanse_poison_draw",
    "archetype": "poison",
    "unlockable": true,
    "secondary": [
      1,
      2,
      2
    ]
  },
  {
    "id": "ds_anying_yaoshui",
    "name": "幽冥血露",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_shadow_vial",
    "maxStar": 3,
    "cost": [
      3,
      3,
      2
    ],
    "values": [
      6,
      9,
      13
    ],
    "price": 22,
    "descTemplate": "药剂：造成 {v} 点穿刺伤害，本场战斗生命上限 +{s} 并回复等量生命。",
    "effectKey": "potion_shadow_maxhp",
    "archetype": "shadow",
    "unlockable": true,
    "secondary": [
      2,
      3,
      4
    ],
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_yuanshi_faze",
    "name": "阴阳药理",
    "type": "equip",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_primal_law",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      2,
      3,
      5
    ],
    "price": 26,
    "descTemplate": "装备：每当你回复生命或提升生命上限时，对敌方造成 {v} 点穿刺伤害。",
    "effectKey": "equip_heal_pierce_dmg",
    "archetype": "shadow",
    "unlockable": true
  },
  {
    "id": "ds_mishu_yi",
    "name": "玄铜炼魂仪",
    "type": "equip",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_astrolabe",
    "maxStar": 3,
    "cost": [
      1,
      1,
      1
    ],
    "values": [
      2,
      3,
      5
    ],
    "price": 26,
    "descTemplate": "装备：每当你失去生命或打出「药剂」牌时，本场战斗生命上限 +{v}。",
    "effectKey": "equip_potion_maxhp",
    "archetype": "shadow",
    "unlockable": true
  },
  {
    "id": "ds_juejing_fanji",
    "name": "以血换命",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_desperate",
    "maxStar": 3,
    "cost": [
      5,
      5,
      4
    ],
    "values": [
      0.8,
      1.2,
      1.5
    ],
    "price": 26,
    "descTemplate": "造成等同（最大生命 - 当前生命）×{v} 的穿刺伤害（至少 {s} 点）。",
    "effectKey": "spell_missing_hp_pierce",
    "archetype": "shadow",
    "unlockable": true,
    "secondary": [
      6,
      9,
      12
    ]
  },
  {
    "id": "ds_heian_shuguang",
    "name": "残灯破晓",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_dark_dawn",
    "maxStar": 3,
    "cost": [
      5,
      5,
      4
    ],
    "values": [
      3,
      4,
      6
    ],
    "price": 26,
    "descTemplate": "本场战斗每提升过 2 点生命上限，造成 {v} 点穿刺伤害（保底造成 {v}×3）。",
    "effectKey": "spell_maxhp_gain_pierce",
    "archetype": "shadow",
    "unlockable": true
  },
  {
    "id": "ds_anying_lianzhi",
    "name": "血炼秘法",
    "type": "action",
    "classId": "dansheng",
    "costType": "ap",
    "art": "card_ds_blood_brew",
    "maxStar": 3,
    "cost": [
      1,
      1,
      0
    ],
    "values": [
      3,
      3,
      2
    ],
    "price": 22,
    "descTemplate": "自损 {v} 点生命，获得 {s} 点灵气并抽 2 张牌。",
    "effectKey": "blood_to_mana_draw",
    "archetype": "shadow",
    "unlockable": true,
    "secondary": [
      6,
      9,
      13
    ]
  },
  {
    "id": "ds_shengming_zhishui",
    "name": "延寿仙露",
    "type": "spell",
    "classId": "dansheng",
    "costType": "mana",
    "art": "card_ds_elixir_life",
    "maxStar": 3,
    "cost": [
      4,
      4,
      3
    ],
    "values": [
      3,
      5,
      7
    ],
    "price": 24,
    "descTemplate": "药剂：本场战斗生命上限 +{v}，并回复 {s} 点生命。（移除）",
    "effectKey": "potion_maxhp_heal",
    "archetype": "shadow",
    "unlockable": true,
    "secondary": [
      4,
      7,
      10
    ],
    "removeOnPlay": true,
    "tags": [
      "potion"
    ]
  },
  {
    "id": "ds_xie_dan_tun",
    "name": "血煞内丹",
    "type": "attack",
    "classId": "dansheng",
    "costType": "free",
    "art": "card_ds_blood_pill",
    "maxStar": 3,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      4,
      6,
      9
    ],
    "price": 20,
    "descTemplate": "造成 {v} 点穿刺伤害，回复 {s} 点生命。",
    "effectKey": "atk_pierce_lifesteal",
    "archetype": "shadow",
    "unlockable": true,
    "secondary": [
      3,
      4,
      6
    ]
  },
  {
    "id": "js_temp_dart",
    "name": "暗镖",
    "type": "attack",
    "classId": "jiansheng",
    "costType": "free",
    "art": "card_js_fan_darts",
    "unlockable": false,
    "maxStar": 1,
    "cost": [
      0,
      0,
      0
    ],
    "values": [
      4,
      4,
      4
    ],
    "secondary": [
      2,
      2,
      2
    ],
    "removeOnPlay": true,
    "price": 0,
    "descTemplate": "造成 {v} 点伤害，并施加 {s} 层「流血」。（移除）",
    "effectKey": "atk_bleed"
  }
] as const

export const NEW_CLASS_BLESSINGS = [
  {
    "id": "bl_js_cat_grace",
    "name": "猫步轻身",
    "classId": "jiansheng",
    "art": "bl_js_cat",
    "desc": "每场战斗第 1 回合额外获得 2 点行动力。",
    "price": 36,
    "source": "shop"
  },
  {
    "id": "bl_js_eagle_eye",
    "name": "鹰目洞微",
    "classId": "jiansheng",
    "art": "bl_js_eagle",
    "desc": "每场战斗开始时，自动获得 2 层「闪避」。",
    "price": 36,
    "source": "mercy"
  },
  {
    "id": "bl_js_sword_train",
    "name": "剑意磨砺",
    "classId": "jiansheng",
    "art": "bl_js_train",
    "desc": "你每次造成攻击伤害，伤害额外 +1（多段攻击每段均生效）。",
    "price": 36,
    "source": "shop"
  },
  {
    "id": "bl_js_phantom_step",
    "name": "踏影无踪",
    "classId": "jiansheng",
    "art": "bl_js_phantom",
    "desc": "每当你成功「闪避」攻击时，下回合开始额外抽 1 张牌。",
    "price": 36,
    "source": "mercy"
  },
  {
    "id": "bl_js_keen_edge",
    "name": "见血封喉",
    "classId": "jiansheng",
    "art": "bl_js_bleed",
    "desc": "敌方身上的「流血」层数在回合结束时仅衰减 1 层（而非减半）。",
    "price": 42,
    "source": "shop"
  },
  {
    "id": "bl_js_treasure_bag",
    "name": "锦囊生财",
    "classId": "jiansheng",
    "art": "bl_js_gold",
    "desc": "每次战斗胜利额外获得 10 盘缠，且焚稿/荒井删牌享 7 折。",
    "price": 30,
    "source": "shop"
  },
  {
    "id": "bl_js_clock_barrel",
    "name": "机关酒葫芦",
    "classId": "jiansheng",
    "art": "bl_js_gourd",
    "desc": "战斗技能「迅捷身法」冷却回合 -1（最低 2 回合）。",
    "price": 42,
    "source": "mercy"
  },
  {
    "id": "bl_js_blood_oath",
    "name": "侠客血盟",
    "classId": "jiansheng",
    "art": "bl_js_demon",
    "desc": "每回合开始额外抽 1 张牌且行动力 +1；代价：每战开局失去 4 点生命。",
    "price": 0,
    "source": "demon",
    "downside": "每战开局 -4 生命"
  },
  {
    "id": "bl_fs_mana_cross",
    "name": "灵脉交汇",
    "classId": "fusheng",
    "art": "bl_fs_cross",
    "desc": "每场战斗第 1 回合开始时，额外获得等同当前灵气上限 50% 的灵气。",
    "price": 42,
    "source": "shop"
  },
  {
    "id": "bl_fs_mana_crystal",
    "name": "聚灵青玉",
    "classId": "fusheng",
    "art": "bl_fs_crystal",
    "desc": "永久灵气上限 +4，且每回合开始额外回复 2 点灵气。",
    "price": 32,
    "source": "shop"
  },
  {
    "id": "bl_fs_cheese_trap",
    "name": "符阵倍增",
    "classId": "fusheng",
    "art": "bl_fs_trap",
    "desc": "所有已装备器物的触发效果（聚灵拂尘、玄冰玉符等）每回合首次触发 2 次。",
    "price": 42,
    "source": "mercy"
  },
  {
    "id": "bl_fs_deer_light",
    "name": "灵鹿踏雾",
    "classId": "fusheng",
    "art": "bl_fs_deer",
    "desc": "每场战斗第 1 回合额外抽 2 张牌，且首张符咒牌 0 灵气。",
    "price": 34,
    "source": "mercy"
  },
  {
    "id": "bl_fs_fire_spirit",
    "name": "赤炭灯灵",
    "classId": "fusheng",
    "art": "bl_fs_ember",
    "desc": "你每次施加「灼烧」时，额外多施加 2 层。",
    "price": 36,
    "source": "shop"
  },
  {
    "id": "bl_fs_frost_crown",
    "name": "玄冰道冠",
    "classId": "fusheng",
    "art": "bl_fs_frost",
    "desc": "敌方带有「寒冷」时，受到的法术伤害额外 +25%。",
    "price": 36,
    "source": "mercy"
  },
  {
    "id": "bl_fs_twin_cast",
    "name": "双指画符",
    "classId": "fusheng",
    "art": "bl_fs_twin",
    "desc": "每回合打出的第 3 张符咒牌自动重复施放 1 次。",
    "price": 42,
    "source": "shop"
  },
  {
    "id": "bl_fs_demon_codex",
    "name": "禁咒残篇",
    "classId": "fusheng",
    "art": "bl_fs_demon",
    "desc": "所有符咒牌伤害 +2；代价：牌库塞入 1 张永久「妄念」。",
    "price": 0,
    "source": "demon",
    "downside": "牌库 +1 妄念"
  },
  {
    "id": "bl_ds_strong_brew",
    "name": "炉火纯青",
    "classId": "dansheng",
    "art": "bl_ds_brew",
    "desc": "每场战斗前 2 回合打出的第 1 张「药剂」牌效果翻倍。",
    "price": 42,
    "source": "shop"
  },
  {
    "id": "bl_ds_toxic_amp",
    "name": "百毒不侵",
    "classId": "dansheng",
    "art": "bl_ds_toxic",
    "desc": "每场战斗开始时，直接对敌方施加 4 层「墨毒」并回复 3 点生命。",
    "price": 36,
    "source": "shop"
  },
  {
    "id": "bl_ds_strong_throw",
    "name": "飞丹破煞",
    "classId": "dansheng",
    "art": "bl_ds_throw",
    "desc": "每当你打出「药剂」牌时，对敌方额外造成 3 点穿刺伤害。",
    "price": 42,
    "source": "mercy"
  },
  {
    "id": "bl_ds_butterfly",
    "name": "采药灵蝶",
    "classId": "dansheng",
    "art": "bl_ds_butterfly",
    "desc": "每回合首次使用「药剂」牌后，回复 2 点灵气并抽 1 张牌。",
    "price": 36,
    "source": "mercy"
  },
  {
    "id": "bl_ds_shadow_heart",
    "name": "丹心续命",
    "classId": "dansheng",
    "art": "bl_ds_heart",
    "desc": "立即提升 8 点最大生命；每次战后额外回复 6 点生命。",
    "price": 32,
    "source": "mercy"
  },
  {
    "id": "bl_ds_vampire_tome",
    "name": "噬魂药经",
    "classId": "dansheng",
    "art": "bl_ds_leech",
    "desc": "敌方每次因「墨毒」或「灼烧」失去生命时，你回复 1 点生命（每回合上限 3）。",
    "price": 42,
    "source": "shop"
  },
  {
    "id": "bl_ds_mana_gourd",
    "name": "聚气药葫芦",
    "classId": "dansheng",
    "art": "bl_ds_gourd",
    "desc": "永久灵气上限 +3，且每场战斗开始随机生成 1 张 0 费药剂置入手牌。",
    "price": 30,
    "source": "shop"
  },
  {
    "id": "bl_ds_blood_sacrifice",
    "name": "放血炼丹",
    "classId": "dansheng",
    "art": "bl_ds_demon",
    "desc": "每回合开始获得 2 点灵气且所有药剂效果 +1；代价：每战开局失去 5 点生命。",
    "price": 0,
    "source": "demon",
    "downside": "每战开局 -5 生命"
  }
] as const
