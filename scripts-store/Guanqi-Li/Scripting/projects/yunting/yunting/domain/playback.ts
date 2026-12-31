// Pure playback vocabulary shared by the player core and the UI.
// No imports: this layer must stay dependency-free.

export type PlayMode = "sequential" | "shuffle" | "repeat-one" | "repeat-all"
export type PlayerState = "idle" | "loading" | "playing" | "paused" | "error"
