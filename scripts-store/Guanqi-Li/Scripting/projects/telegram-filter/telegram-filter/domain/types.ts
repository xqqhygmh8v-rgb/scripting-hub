// Domain types: plain data shared by every layer.
// This folder must not import UI, services, or the Scripting runtime.

export type Page = "filter" | "home" | "settings" | "login" | "api"

export type Operation =
  | "login" | "channels" | "export" | "save"
  | "settings" | "signout" | "erase"

export type NoticeKind = "info" | "error" | "success"

/** Most recently saved export file, auto-loaded by the filter home. */
export type LatestExport = { path: string; name: string; version: number }
