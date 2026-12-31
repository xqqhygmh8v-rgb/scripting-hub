// App-layer facade for playback: pages talk to this module instead of
// reaching into class/ internals. The player singleton, its React state
// providers and play-mode helpers are re-exported unchanged.

export { player } from "../class/player"
export type { PlayMode, PlayerState } from "../class/player"
export {
  PlayerProgressProvider,
  PlayerStateProvider,
  usePlayerProgress,
  usePlayerState,
} from "../class/player_state"
export {
  nextPlayMode,
  PLAY_MODE_ICONS,
  PLAY_MODE_LABELS,
  playModeIcon,
} from "../class/play_mode"
