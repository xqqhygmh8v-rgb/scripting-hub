// Domain types: plain data shared by every layer.
// This folder must not import UI, services, or the Scripting runtime.

export type Song = {
  id: string
  name: string
  artist: string
  cover?: string
}

export type DownloadedSong = {
  name: string
  path: string
  time: number
}
