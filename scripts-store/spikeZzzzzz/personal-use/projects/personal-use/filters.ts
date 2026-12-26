import { tagNames, tagCount } from "./tag-names";
import { categoryTranslations, namespaceTranslations, EHCategory, SearchOptions } from "./types";
export { tagCount };
export type Rule = { ns: string; name: string; exclude: boolean };
export type Filters = { categories: EHCategory[]; rules: Rule[] };
export function emptyFilters(): Filters { return {categories: [], rules: []}; }
export function hasFilters(f: Filters) { return !!(f.categories.length || f.rules.length); }
export const categoryKeys = (Object.keys(categoryTranslations) as EHCategory[]).filter(k => k !== "Private");
export const groups = ["other","language","parody","character","artist","group","cosplayer","female","male","mixed","location","reclass"];
export function groupName(ns: string) {
  return (namespaceTranslations as Record<string,string>)[ns] || ns;
}
export function categoryName(k: EHCategory) {
  return k === "Cosplay" ? "角色扮演" : categoryTranslations[k];
}
export function label(ns: string, raw: string): string {
  return tagNames[ns]?.[raw.trim().toLowerCase().replace(/_/g," ")] || tagNames[ns]?.[raw.trim().toLowerCase()] || raw;
}
export function displayQuery(q: string) {
  const m = /^([a-z]+):"?([^"$]+)\$?"?$/.exec(q);
  return m && tagNames[m[1]] ? groupName(m[1]) + " · " + label(m[1],m[2]) : q;
}
export function summary(f: Filters) {
  return [...f.categories.map(categoryName), ...f.rules.map(r => (r.exclude ? "排除 " : "") + label(r.ns,r.name))].join(" · ");
}
export function searchOptions(keyword: string, f: Filters, cursor?: number): SearchOptions {
  const parts = f.rules.map(r => (r.exclude ? "-" : "") + r.ns + ':"' + r.name.replace(/"/g,"") + '$"');
  return {keyword: [keyword,...parts].filter(Boolean).join(" "), categories: f.categories.length ? f.categories : undefined, cursor};
}
export function toggleRule(f: Filters, r: Rule): Filters {
  const same = (x: Rule) => x.ns === r.ns && x.name === r.name;
  const rules = f.rules.filter(x => !same(x));
  if (f.rules.find(same)?.exclude !== r.exclude) rules.push(r);
  return {...f,rules};
}
const common = ["language:chinese","language:japanese","language:english","language:korean","language:translated","other:full color","other:webtoon","other:animated","other:3d","other:ai generated","other:uncensored","other:anthology","other:tankoubon","other:story arc","other:multi-work series","other:pixel art","other:sketch lines"];
type Match = {ns:string; name:string};
let lastKey = "", lastRows: Match[] = [];
export function findTags(ns:string, input:string): Match[] {
  const raw = input.trim().toLowerCase().replace(/_/g," ");
  const aliases: Record<string,string> = {"汉语":"中文","汉化":"中文","日文":"日语","英文":"英语","韩文":"韩语","彩色":"全彩","ai生成":"ai generated","动画":"动图"};
  const term = Object.prototype.hasOwnProperty.call(aliases,raw) ? aliases[raw] : raw;
  const key = ns + ":" + term;
  if (key === lastKey) return lastRows;
  const exact:Match[]=[], prefix:Match[]=[], rest:Match[]=[];
  if (!ns && !term) {
    for (const entry of common) {
      const [ns,name]=entry.split(":");
      if (tagNames[ns]?.[name]) exact.push({ns,name});
    }
  } else {
    for (const group of ns ? [ns] : groups) {
      const names = tagNames[group];
      for (const name in names) {
        const zh = names[name].toLowerCase();
        const row = {ns:group,name};
        if (!term || term === zh || term === name) exact.push(row);
        else if (name.startsWith(term) || zh.startsWith(term)) prefix.push(row);
        else if (name.includes(term) || zh.includes(term)) rest.push(row);
      }
    }
  }
  lastKey=key;
  lastRows=exact.concat(prefix,rest);
  return lastRows;
}


