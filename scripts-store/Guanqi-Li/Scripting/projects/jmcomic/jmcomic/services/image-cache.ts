import { Path, fetch } from "scripting"

// Service: online cover/page image cache files under the temp directory.
// Moved verbatim from the old index.tsx; paths and errors are unchanged.
export const getOnlineImageCachePath = (namespace: string, name: string): string => {
  const safe = (value: string) => value.replace(/[^a-zA-Z0-9_.-]/g, "_")
  const directory = Path.join(FileManager.temporaryDirectory, "jm-reader-cache", safe(namespace))
  if (!FileManager.existsSync(directory)) FileManager.createDirectorySync(directory, true)
  return Path.join(directory, safe(name))
}

export const cacheOnlineImage = async (url: string, namespace: string, name: string): Promise<string> => {
  const response = await fetch(url, { timeout: 30 })
  if (!response.ok) throw new Error(`图片加载失败 (${response.status})`)
  const data = Data.fromArrayBuffer(await response.arrayBuffer())
  if (!data) throw new Error("图片数据为空")
  const path = getOnlineImageCachePath(namespace, name)
  FileManager.writeAsDataSync(path, data)
  return path
}
