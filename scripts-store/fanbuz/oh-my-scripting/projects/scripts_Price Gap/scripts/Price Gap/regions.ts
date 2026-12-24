export type RegionGroup = "apac" | "americas" | "europe" | "mea"

export type Region = {
  code: string
  group: RegionGroup
  // App Store storefront ID, sent with requests so Apple returns this region's prices.
  storefront: string
  // Currency the store actually charges in, which is not always the local one.
  currency: string
  en: string
  zh: string
}

export const REGIONS: Region[] = [
  { code: "cn", group: "apac", storefront: "143465", currency: "CNY", en: "China mainland", zh: "中国大陆" },
  { code: "hk", group: "apac", storefront: "143463", currency: "HKD", en: "Hong Kong, China", zh: "中国香港" },
  { code: "mo", group: "apac", storefront: "143515", currency: "USD", en: "Macao, China", zh: "中国澳门" },
  { code: "tw", group: "apac", storefront: "143470", currency: "TWD", en: "Taiwan, China", zh: "中国台湾" },
  { code: "jp", group: "apac", storefront: "143462", currency: "JPY", en: "Japan", zh: "日本" },
  { code: "kr", group: "apac", storefront: "143466", currency: "KRW", en: "South Korea", zh: "韩国" },
  { code: "sg", group: "apac", storefront: "143464", currency: "SGD", en: "Singapore", zh: "新加坡" },
  { code: "my", group: "apac", storefront: "143473", currency: "MYR", en: "Malaysia", zh: "马来西亚" },
  { code: "th", group: "apac", storefront: "143475", currency: "THB", en: "Thailand", zh: "泰国" },
  { code: "vn", group: "apac", storefront: "143471", currency: "VND", en: "Vietnam", zh: "越南" },
  { code: "ph", group: "apac", storefront: "143474", currency: "PHP", en: "Philippines", zh: "菲律宾" },
  { code: "id", group: "apac", storefront: "143476", currency: "IDR", en: "Indonesia", zh: "印度尼西亚" },
  { code: "in", group: "apac", storefront: "143467", currency: "INR", en: "India", zh: "印度" },
  { code: "pk", group: "apac", storefront: "143477", currency: "PKR", en: "Pakistan", zh: "巴基斯坦" },
  { code: "kz", group: "apac", storefront: "143517", currency: "KZT", en: "Kazakhstan", zh: "哈萨克斯坦" },
  { code: "au", group: "apac", storefront: "143460", currency: "AUD", en: "Australia", zh: "澳大利亚" },
  { code: "nz", group: "apac", storefront: "143461", currency: "NZD", en: "New Zealand", zh: "新西兰" },
  { code: "us", group: "americas", storefront: "143441", currency: "USD", en: "United States", zh: "美国" },
  { code: "ca", group: "americas", storefront: "143455", currency: "CAD", en: "Canada", zh: "加拿大" },
  { code: "mx", group: "americas", storefront: "143468", currency: "MXN", en: "Mexico", zh: "墨西哥" },
  { code: "br", group: "americas", storefront: "143503", currency: "BRL", en: "Brazil", zh: "巴西" },
  { code: "ar", group: "americas", storefront: "143505", currency: "USD", en: "Argentina", zh: "阿根廷" },
  { code: "cl", group: "americas", storefront: "143483", currency: "CLP", en: "Chile", zh: "智利" },
  { code: "co", group: "americas", storefront: "143501", currency: "COP", en: "Colombia", zh: "哥伦比亚" },
  { code: "pe", group: "americas", storefront: "143507", currency: "PEN", en: "Peru", zh: "秘鲁" },
  { code: "gb", group: "europe", storefront: "143444", currency: "GBP", en: "United Kingdom", zh: "英国" },
  { code: "de", group: "europe", storefront: "143443", currency: "EUR", en: "Germany", zh: "德国" },
  { code: "fr", group: "europe", storefront: "143442", currency: "EUR", en: "France", zh: "法国" },
  { code: "it", group: "europe", storefront: "143450", currency: "EUR", en: "Italy", zh: "意大利" },
  { code: "es", group: "europe", storefront: "143454", currency: "EUR", en: "Spain", zh: "西班牙" },
  { code: "nl", group: "europe", storefront: "143452", currency: "EUR", en: "Netherlands", zh: "荷兰" },
  { code: "ch", group: "europe", storefront: "143459", currency: "CHF", en: "Switzerland", zh: "瑞士" },
  { code: "se", group: "europe", storefront: "143456", currency: "SEK", en: "Sweden", zh: "瑞典" },
  { code: "no", group: "europe", storefront: "143457", currency: "NOK", en: "Norway", zh: "挪威" },
  { code: "dk", group: "europe", storefront: "143458", currency: "DKK", en: "Denmark", zh: "丹麦" },
  { code: "pl", group: "europe", storefront: "143478", currency: "PLN", en: "Poland", zh: "波兰" },
  { code: "cz", group: "europe", storefront: "143489", currency: "CZK", en: "Czechia", zh: "捷克" },
  { code: "hu", group: "europe", storefront: "143482", currency: "HUF", en: "Hungary", zh: "匈牙利" },
  { code: "ua", group: "europe", storefront: "143492", currency: "USD", en: "Ukraine", zh: "乌克兰" },
  { code: "ru", group: "europe", storefront: "143469", currency: "RUB", en: "Russia", zh: "俄罗斯" },
  { code: "tr", group: "mea", storefront: "143480", currency: "TRY", en: "Türkiye", zh: "土耳其" },
  { code: "ae", group: "mea", storefront: "143481", currency: "AED", en: "United Arab Emirates", zh: "阿联酋" },
  { code: "sa", group: "mea", storefront: "143479", currency: "SAR", en: "Saudi Arabia", zh: "沙特阿拉伯" },
  { code: "qa", group: "mea", storefront: "143498", currency: "QAR", en: "Qatar", zh: "卡塔尔" },
  { code: "il", group: "mea", storefront: "143491", currency: "ILS", en: "Israel", zh: "以色列" },
  { code: "eg", group: "mea", storefront: "143516", currency: "EGP", en: "Egypt", zh: "埃及" },
  { code: "ng", group: "mea", storefront: "143561", currency: "NGN", en: "Nigeria", zh: "尼日利亚" },
  { code: "za", group: "mea", storefront: "143472", currency: "ZAR", en: "South Africa", zh: "南非" },
  { code: "tz", group: "mea", storefront: "143572", currency: "TZS", en: "Tanzania", zh: "坦桑尼亚" },
]

export const REGION_GROUPS: RegionGroup[] = ["apac", "americas", "europe", "mea"]

export const DEFAULT_REGIONS = ["cn", "hk", "tw", "jp", "kr", "sg", "vn", "ph", "in", "pk", "us", "ca", "br", "gb", "de", "tr", "eg", "ng"]

export function findRegion(code: string | undefined): Region | undefined {
  return REGIONS.find((region) => region.code === code?.toLowerCase())
}
