// StatusMetro · 站点与线路配置
// 所有站点均为 statuspage.io 公开 v2 接口（无需 key）。
// 每条线的 1–4 个站是主站，第 5 个是「换乘站」（属于另一条线的同一位，地图上画大站圈）。

export type LineId = "ai" | "dev";

export interface StationDef {
  /** 站名（短，画在地图上） */
  name: string;
  /** 站点全名（列表里用） */
  full: string;
  /** statuspage.io 域名（不含协议） */
  domain: string;
  line: LineId;
  /** 在提示/列表里点开的状态页 */
  page: string;
  /** 是否是换乘站（两条线共用） */
  interchange?: boolean;
}

export interface LineDef {
  id: LineId;
  /** 线路代码（像地铁线名，如 A / D） */
  code: string;
  /** 线路名（中文 / 英文） */
  nameZh: string;
  nameEn: string;
  /** 主色 */
  colorDark: string;
  colorLight: string;
  /** 站点顺序：4 个普通站 + 最后一个换乘站 */
  stations: StationDef[];
}

export const LINES: LineDef[] = [
  {
    id: "ai",
    code: "A",
    nameZh: "AI 线",
    nameEn: "AI Line",
    colorDark: "#2F9E6B",
    colorLight: "#0F7A4C",
    stations: [
      { name: "OpenAI", full: "OpenAI", domain: "status.openai.com", page: "https://status.openai.com/", line: "ai" },
      { name: "Anthropic", full: "Anthropic (Claude)", domain: "status.anthropic.com", page: "https://status.anthropic.com/", line: "ai" },
      { name: "Cursor", full: "Cursor", domain: "status.cursor.com", page: "https://status.cursor.com/", line: "ai" },
      { name: "Mistral", full: "Mistral AI", domain: "status.mistral.ai", page: "https://status.mistral.ai/", line: "ai" },
      { name: "Discord", full: "Discord", domain: "discordstatus.com", page: "https://discordstatus.com/", line: "ai", interchange: true },
    ],
  },
  {
    id: "dev",
    code: "D",
    nameZh: "开发线",
    nameEn: "Dev Line",
    colorDark: "#E8703A",
    colorLight: "#D4551F",
    stations: [
      { name: "GitHub", full: "GitHub", domain: "www.githubstatus.com", page: "https://www.githubstatus.com/", line: "dev" },
      { name: "Cloudflare", full: "Cloudflare", domain: "www.cloudflarestatus.com", page: "https://www.cloudflarestatus.com/", line: "dev" },
      { name: "Vercel", full: "Vercel", domain: "www.vercel-status.com", page: "https://www.vercel-status.com/", line: "dev" },
      { name: "npm", full: "npm", domain: "status.npmjs.org", page: "https://status.npmjs.org/", line: "dev" },
      { name: "Discord", full: "Discord", domain: "discordstatus.com", page: "https://discordstatus.com/", line: "dev", interchange: true },
    ],
  },
];

/** 所有唯一站点（换乘站只算一次） */
export const STATIONS: StationDef[] = (() => {
  const seen = new Set<string>();
  const out: StationDef[] = [];
  for (const line of LINES) {
    for (const s of line.stations) {
      if (seen.has(s.domain)) {
        // 已加入：把 interchange 标记合并
        continue;
      }
      seen.add(s.domain);
      out.push(s);
    }
  }
  return out;
})();

/** 换乘站（同时属于两条线）域名集合 */
export const INTERCHANGE_DOMAINS = new Set(
  STATIONS.filter((s) => s.interchange).map((s) => s.domain),
);
