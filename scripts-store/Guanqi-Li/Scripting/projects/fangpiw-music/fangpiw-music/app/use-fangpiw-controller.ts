// App layer (调度): owns screen state and decides the order of
// operations — when to load, retry, navigate, show verification,
// save progress, and so on. It calls services for capabilities and
// hands plain props + callbacks to the UI. It renders nothing.

import { Script, useEffect, useObservable } from "scripting"
import { parseDownloadedFileName } from "../domain/format"
import type { DownloadedSong, Song } from "../domain/types"
import { DownloadsService } from "../services/downloads"
import { AudioPlayerService } from "../services/player"
import { FangpiwWebBridge } from "../services/web-bridge"
import type { RootViewProps } from "../ui/RootView"

// One instance of each service for the life of the script,
// mirroring the module-level globals the original single file used.
const bridge = new FangpiwWebBridge()
const player = new AudioPlayerService()
const downloadsService = new DownloadsService()
const urlCache = new Map<string, string>()
let statusTimer: ReturnType<typeof setTimeout> | undefined

export function useFangpiwController(): RootViewProps {
  const keyword = useObservable("")
  const songs = useObservable<Song[]>([])
  const loading = useObservable(false)
  const status = useObservable("正在打开放屁网…")
  const ready = useObservable(false)
  const showWeb = useObservable(false)
  const playing = useObservable<Song | null>(null)
  const paused = useObservable(false)
  const position = useObservable(0)
  const duration = useObservable(0)
  const downloading = useObservable("")
  const downloaded = useObservable<DownloadedSong[]>([])
  const dlKeyword = useObservable("")
  const selected = useObservable<Set<string>>(new Set())
  const selecting = useObservable(false)

  function showStatus(text: string, hold = false) {
    status.setValue(text)
    clearTimeout(statusTimer)
    if (text && !hold) {
      statusTimer = setTimeout(() => status.setValue(""), 3000)
    }
  }

  useEffect(() => {
    if (!bridge.isSupported) {
      showStatus("当前环境不支持网页")
    } else {
      void bridge.start()
        .then(() => {
          ready.setValue(true)
          showStatus("")
        })
        .catch(() => showStatus("打开放屁网失败，请重试", true))
    }
    const timer = setInterval(() => {
      if (playing.value && !paused.value) {
        const snapshot = player.snapshot()
        position.setValue(snapshot.position)
        if (snapshot.duration) duration.setValue(snapshot.duration)
      }
    }, 500)
    return () => clearInterval(timer)
  }, [])

  async function getPlayUrl(song: Song, forceRefresh = false): Promise<string> {
    if (!forceRefresh) {
      const cached = urlCache.get(song.id)
      if (cached) return cached
    }
    const result = await bridge.resolvePlayUrl(song)
    if (result.cover) song.cover = result.cover
    urlCache.set(song.id, result.url)
    return result.url
  }

  function handleVerifyOr(error: unknown, fallback: string) {
    if (String(error).includes("verify")) {
      showStatus("需要先过一下验证，点完自动回来")
      showWeb.setValue(true)
    } else {
      showStatus(fallback)
    }
  }

  async function search() {
    const key = keyword.value.trim()
    if (!key || loading.value) return
    if (!ready.value) { showStatus("正在打开放屁网，稍等…", true); return }
    loading.setValue(true)
    showStatus("")
    try {
      const result = await bridge.searchSongs(key)
      songs.setValue(result)
      if (!result.length) showStatus("没有找到歌曲")
    } catch (error) {
      handleVerifyOr(error, "搜索失败，请重试")
    } finally {
      loading.setValue(false)
    }
  }

  async function play(song: Song) {
    showStatus("正在获取播放链接…", true)
    try {
      let url = await getPlayUrl(song)
      if (!player.isAvailable) throw new Error("no player")
      if (!player.tryPlay(url)) {
        url = await getPlayUrl(song, true)
        if (!player.tryPlay(url)) throw new Error("setSource failed")
      }
      playing.setValue({ ...song })
      paused.setValue(false)
      position.setValue(0)
      duration.setValue(0)
      showStatus("")
    } catch (error) {
      handleVerifyOr(error, "播放失败：" + String(error).slice(0, 80))
    }
  }

  function playLocal(item: DownloadedSong) {
    if (!player.isAvailable) return
    if (!player.tryPlay(item.path)) return
    const { name, artist } = parseDownloadedFileName(item.name)
    playing.setValue({ id: "local:" + item.path, name, artist })
    paused.setValue(false)
    position.setValue(0)
    duration.setValue(0)
  }

  async function download(song: Song) {
    if (downloading.value) return
    downloading.setValue(song.id)
    showStatus("正在下载 " + song.name + "…", true)
    try {
      let url = await getPlayUrl(song)
      let result = await downloadsService.fetchBytes(url)
      if (!result.ok) {
        url = await getPlayUrl(song, true)
        result = await downloadsService.fetchBytes(url)
      }
      if (!result.ok || !result.bytes) {
        throw new Error("HTTP " + result.status)
      }
      await downloadsService.save(song, result.bytes)
      showStatus("已下载 " + song.name)
    } catch (error) {
      showStatus("下载失败：" + String(error).slice(0, 80))
    } finally {
      downloading.setValue("")
    }
  }

  async function loadDownloaded() {
    downloaded.setValue(await downloadsService.list())
  }

  async function deleteFiles(paths: string[]) {
    await downloadsService.deleteFiles(paths)
    selected.setValue(new Set())
    await loadDownloaded()
  }

  const filteredDownloaded = downloaded.value.filter(item =>
    !dlKeyword.value.trim() || item.name.includes(dlKeyword.value.trim()))

  function toggleSelected(path: string) {
    const next = new Set(selected.value)
    if (next.has(path)) next.delete(path)
    else next.add(path)
    selected.setValue(next)
  }

  const close = () => Script.exit()
  const playingId = playing.value?.id ?? null

  return {
    search: {
      status: status.value,
      keyword: keyword.value,
      loading: loading.value,
      songs: songs.value,
      playingId,
      paused: paused.value,
      downloadingId: downloading.value,
      onKeywordChange: value => keyword.setValue(value),
      onSearch: () => void search(),
      onPlay: song => void play(song),
      onDownload: song => void download(song),
      onClose: close,
    },
    downloads: {
      items: filteredDownloaded,
      keyword: dlKeyword.value,
      selecting: selecting.value,
      selected: selected.value,
      allSelected: filteredDownloaded.length > 0 &&
        selected.value.size === filteredDownloaded.length,
      playingId,
      paused: paused.value,
      onKeywordChange: value => dlKeyword.setValue(value),
      onAppear: () => void loadDownloaded(),
      onClose: close,
      onStartSelecting: () => selecting.setValue(true),
      onFinishSelecting: () => {
        selecting.setValue(false)
        selected.setValue(new Set())
      },
      onToggleSelectAll: () => {
        selected.setValue(
          selected.value.size === filteredDownloaded.length
            ? new Set()
            : new Set(filteredDownloaded.map(item => item.path)))
      },
      onToggleSelected: toggleSelected,
      onItemPress: item => {
        if (selecting.value) toggleSelected(item.path)
        else playLocal(item)
      },
      onExport: paths => void downloadsService.exportFiles(paths),
      onShare: paths => void downloadsService.shareFiles(paths),
      onDelete: paths => void deleteFiles(paths),
    },
    player: {
      playing: playing.value,
      paused: paused.value,
      position: position.value,
      duration: duration.value,
      onToggle: () => {
        const next = player.toggle(paused.value)
        if (next !== null) paused.setValue(next)
      },
      onSeek: ratio => {
        const next = player.seek(ratio, duration.value)
        if (next !== null) position.setValue(next)
      },
    },
    webController: bridge.controller,
    showWeb: showWeb.value,
    onFinishVerification: () => {
      showWeb.setValue(false)
      void bridge.reinstallBridge()
      showStatus("验证好了，再搜一次")
    },
  }
}
