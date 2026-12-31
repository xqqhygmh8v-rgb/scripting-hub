// App-layer facade for the local library: database, favorites, track
// actions, home slots and personal FM scheduling.

export { database } from "../class/database"
export { favorites, useFavorite } from "../class/favorites"
export {
  addToPlaylistMenu,
  downloadTrackWithFeedback,
  enqueueTrackAsNext,
  trackQuickActions,
} from "../class/track_actions"
export {
  HOME_SLOT_KIND_ORDER,
  HOME_SLOT_LABELS,
  loadHomeSlot,
  readHomeSlotConfig,
  writeHomeSlotConfig,
} from "../class/home_slot"
export type {
  HomeSlotConfig,
  HomeSlotKind,
  HomeSlotLoadResult,
} from "../class/home_slot"
export { personalFM } from "../class/personal_fm"
export type { RoamingMode } from "../class/personal_fm"
