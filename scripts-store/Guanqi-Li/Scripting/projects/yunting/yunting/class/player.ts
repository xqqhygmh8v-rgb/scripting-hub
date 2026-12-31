// Player facade. The implementation is split by responsibility under
// ./player/ (base state -> lease -> session -> queue -> lyrics ->
// now-playing -> playback -> transport); this file only assembles the
// concrete class and owns the singleton. Importers keep using
// `player`, `PlayMode` and `PlayerState` from here as before.

import { PlayerTransport } from "./player/transport"

export type { PlayMode, PlayerState } from "./player/types"

class Player extends PlayerTransport {}

export const player = new Player()
