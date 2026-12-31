// App-layer facade for app-wide system concerns: settings, files, auth
// storage, lock-screen lyrics activity and bootstrap.

export { settings } from "../class/settings"
export type { LyricsMotionMode, StorageLocation } from "../class/settings"
export { fileManager } from "../class/file_manager"
export { lyricsActivity } from "../class/lyrics_activity"
export { authStore } from "../class/auth_store"
export { bootstrapMeloX } from "../class/app_bootstrap"
