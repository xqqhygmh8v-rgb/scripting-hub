// Bottom tab definitions (pure data).

import type { TabDef } from "./types"

export const TABS: TabDef[] = [
  { key: "home", title: "首页", icon: "house.fill", path: "/", cols: 3 },
  { key: "comic", title: "漫画", icon: "book.fill", path: "/comic/all", cols: 3 },
  { key: "cartoon", title: "动漫", icon: "play.tv.fill", path: "/cartoon/all", cols: 2 },
  { key: "drama", title: "短剧", icon: "film.fill", path: "/drama/all", cols: 3 },
  { key: "novel", title: "小说", icon: "text.book.closed.fill", path: "/novel/all", cols: 3 },
  { key: "mv", title: "视频", icon: "play.rectangle.fill", path: "/mv/all", cols: 2 },
]
