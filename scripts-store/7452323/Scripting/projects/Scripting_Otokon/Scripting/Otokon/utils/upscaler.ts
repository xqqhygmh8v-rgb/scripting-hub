// ============================================================
// upscaler — CoreML 漫画超分辨率（waifu2x / Real-ESRGAN）
// 模型与缓存均保存在 App Group 目录
// 全局单任务串行 + 分片让出主线程 + 可取消
// ============================================================

import { UpscaleModelChoice } from "../types/index"

export interface UpscaleModelSpec {
  id: Exclude<UpscaleModelChoice, "off">
  name: string
  file: string
  url: string
  isZip: boolean
  size: number
  inputName: string
  outputName: string
  blockSize: number
  shrinkSize: number
  scale: number
}

// 官方模型 CDN 地址（官方维持的外部资源，不随脚本改名）
export const UPSCALE_MODELS: UpscaleModelSpec[] = [
  {
    id: "waifu2x",
    name: "waifu2x（快速）",
    file: "waifu2x_photo_noise0_scale2x.mlmodel",
    url: "https://upscale.aidoku.app/models/waifu2x_photo_noise0_scale2x.mlmodel",
    isZip: false,
    size: 1106111,
    inputName: "input",
    outputName: "output",
    blockSize: 156,
    shrinkSize: 7,
    scale: 2,
  },
  {
    id: "real-esrgan",
    name: "Real-ESRGAN（高质量）",
    file: "RealESRGAN_x2plus.mlpackage",
    url: "https://upscale.aidoku.app/models/RealESRGAN_x2plus.mlpackage.zip",
    isZip: true,
    size: 34115143,
    inputName: "input",
    outputName: "output",
    blockSize: 256,
    shrinkSize: 0,
    scale: 2,
  },
]

const MODELS_DIR = FileManager.appGroupDocumentsDirectory + "/aidoku_upscale_models"
const CACHE_DIR = FileManager.appGroupDocumentsDirectory + "/aidoku_upscale_cache"
const MAX_UPSCALE_HEIGHT = 2000
const MAX_UPSCALE_PIXELS = 4000 * 4000
// 与官方 MultiArrayModel 一致的输入偏移（1/510）
const CLIP_ETA8 = 0.00196078411

let modelDirReady = false
let cacheDirReady = false

function ensureModelsDir(): boolean {
  if (modelDirReady) return true
  try {
    if (!FileManager.existsSync(MODELS_DIR)) FileManager.createDirectorySync(MODELS_DIR, true)
    modelDirReady = true
    return true
  } catch {
    return false
  }
}

function ensureCacheDir(): boolean {
  if (cacheDirReady) return true
  try {
    if (!FileManager.existsSync(CACHE_DIR)) FileManager.createDirectorySync(CACHE_DIR, true)
    cacheDirReady = true
    return true
  } catch {
    return false
  }
}

export function getUpscaleModelSpec(id: UpscaleModelChoice): UpscaleModelSpec | null {
  if (id === "off") return null
  return UPSCALE_MODELS.find((m) => m.id === id) || null
}

function modelPath(spec: UpscaleModelSpec): string {
  return MODELS_DIR + "/" + spec.file
}

export function isUpscaleModelInstalled(id: UpscaleModelChoice): boolean {
  const spec = getUpscaleModelSpec(id)
  if (!spec) return false
  try {
    return FileManager.existsSync(modelPath(spec))
  } catch {
    return false
  }
}

const loadedModels = new Map<string, any>()

function disposeLoadedModel(id: string): void {
  const model = loadedModels.get(id)
  if (model) {
    try {
      model.dispose()
    } catch {
      // ignore
    }
  }
  loadedModels.delete(id)
}

export async function downloadUpscaleModel(
  id: UpscaleModelChoice,
  onStage?: (stage: string) => void,
): Promise<void> {
  const spec = getUpscaleModelSpec(id)
  if (!spec) throw new Error("未知模型")
  if (!ensureModelsDir()) throw new Error("无法创建模型目录")
  onStage?.("正在下载模型…")
  const init: any = {
    timeout: 180,
    headers: { "User-Agent": "Otokon/1.1 (Scripting)" },
  }
  const resp = await fetch(spec.url, init)
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
  const bytes: Uint8Array = await (resp as any).bytes()
  if (!bytes || bytes.length === 0) throw new Error("空响应")
  const target = modelPath(spec)
  if (spec.isZip) {
    const zipPath = MODELS_DIR + "/" + spec.id + ".zip"
    const tmpDir = MODELS_DIR + "/" + spec.id + "_extract"
    await FileManager.writeAsBytes(zipPath, bytes)
    try {
      if (FileManager.existsSync(tmpDir)) FileManager.removeSync(tmpDir)
      onStage?.("正在解压模型…")
      await FileManager.unzip(zipPath, tmpDir)
      if (FileManager.existsSync(target)) FileManager.removeSync(target)
      FileManager.renameSync(tmpDir, target)
    } finally {
      try {
        if (FileManager.existsSync(zipPath)) FileManager.removeSync(zipPath)
      } catch {
        // ignore
      }
      try {
        if (FileManager.existsSync(tmpDir)) FileManager.removeSync(tmpDir)
      } catch {
        // ignore
      }
    }
  } else {
    await FileManager.writeAsBytes(target, bytes)
  }
  disposeLoadedModel(spec.id)
  onStage?.("模型下载完成")
}

export function deleteUpscaleModel(id: UpscaleModelChoice): void {
  const spec = getUpscaleModelSpec(id)
  if (!spec) return
  disposeLoadedModel(spec.id)
  try {
    const path = modelPath(spec)
    if (FileManager.existsSync(path)) FileManager.removeSync(path)
  } catch {
    // ignore
  }
  clearUpscaleCache()
}

function hashKey(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")
}

function cachePathFor(key: string): string {
  return CACHE_DIR + "/" + hashKey(key) + ".img"
}

export async function readUpscaleCache(key: string): Promise<Data | null> {
  try {
    if (!ensureCacheDir()) return null
    const path = cachePathFor(key)
    if (!(await FileManager.exists(path))) return null
    return await FileManager.readAsData(path)
  } catch {
    return null
  }
}

export async function writeUpscaleCache(key: string, data: Data): Promise<void> {
  try {
    if (!ensureCacheDir()) return
    await FileManager.writeAsData(cachePathFor(key), data)
  } catch {
    // ignore cache write failure
  }
}

export function clearUpscaleCache(): void {
  try {
    if (FileManager.existsSync(CACHE_DIR)) FileManager.removeSync(CACHE_DIR)
  } catch {
    // ignore
  }
  cacheDirReady = false
}

async function getLoadedModel(spec: UpscaleModelSpec): Promise<any> {
  const cached = loadedModels.get(spec.id)
  if (cached) return cached
  if (!isUpscaleModelInstalled(spec.id)) throw new Error("模型未下载")
  if (typeof CoreML === "undefined") throw new Error("当前环境不支持 CoreML")
  const model = await CoreML.Model.load(modelPath(spec), { computeUnits: "all" })
  loadedModels.set(spec.id, model)
  return model
}

function tileStarts(length: number, step: number): number[] {
  const starts: number[] = []
  const maxStart = Math.max(0, length - step)
  for (let x = 0; x < length; x += step) {
    const s = Math.min(maxStart, x)
    if (starts.length === 0 || starts[starts.length - 1] !== s) starts.push(s)
  }
  if (starts.length === 0) starts.push(0)
  return starts
}

function cancelledError(): any {
  const err: any = new Error("cancelled")
  err.code = "cancelled"
  return err
}

async function yieldToMain(delayMs: number = 0): Promise<void> {
  try {
    await new Promise<void>((resolve) => {
      setTimeout(() => resolve(), delayMs)
    })
  } catch {
    await Promise.resolve()
  }
}

// 源 WASM 调用（同步 XHR 走本地代理）进行中时，超分让出事件循环，避免阻塞代理响应
let activeSourceCalls = 0

export function beginSourceActivity(): void {
  activeSourceCalls += 1
}

export function endSourceActivity(): void {
  activeSourceCalls = Math.max(0, activeSourceCalls - 1)
}

export function isSourceActivity(): boolean {
  return activeSourceCalls > 0
}

export interface UpscaleOptions {
  onProgress?: (done: number, total: number) => void
  isCancelled?: () => boolean
  quality?: "fast" | "best"
}

interface UpscaleJob {
  run: () => Promise<UIImage | null>
  resolve: (value: UIImage | null) => void
  reject: (reason: any) => void
  isCancelled?: () => boolean
}

const upscaleQueue: UpscaleJob[] = []
let upscaleActive = false

async function drainUpscaleQueue(): Promise<void> {
  if (upscaleActive) return
  upscaleActive = true
  while (upscaleQueue.length > 0) {
    const job = upscaleQueue.shift() as UpscaleJob
    if (job.isCancelled?.()) {
      job.reject(cancelledError())
      continue
    }
    try {
      job.resolve(await job.run())
    } catch (e) {
      job.reject(e)
    }
  }
  upscaleActive = false
}

export function upscaleImage(
  image: UIImage,
  id: UpscaleModelChoice,
  options?: UpscaleOptions,
): Promise<UIImage | null> {
  const spec = getUpscaleModelSpec(id)
  if (!spec || typeof CoreML === "undefined") return Promise.resolve(null)
  return new Promise<UIImage | null>((resolve, reject) => {
    upscaleQueue.push({
      isCancelled: options?.isCancelled,
      run: () => runUpscale(image, spec, options),
      resolve,
      reject,
    })
    void drainUpscaleQueue()
  })
}

async function runUpscale(
  image: UIImage,
  spec: UpscaleModelSpec,
  options?: UpscaleOptions,
): Promise<UIImage | null> {
  const isCancelled = options?.isCancelled
  const checkCancel = () => {
    if (isCancelled?.()) throw cancelledError()
  }
  checkCancel()
  const pixels = image.getPixelData()
  if (!pixels) return null
  const W = pixels.width
  const H = pixels.height
  if (W < 16 || H < 16) return null
  const quality = options?.quality || "fast"
  const maxPixels = quality === "best" ? MAX_UPSCALE_PIXELS : 2_500_000
  if (H >= MAX_UPSCALE_HEIGHT || W * H > maxPixels) return null
  const src = pixels.data.toUint8Array()
  if (!src) return null
  const model = await getLoadedModel(spec)
  checkCancel()

  const ms = spec.blockSize
  const shrink = spec.shrinkSize
  const eff = ms - shrink * 2
  const scale = spec.scale
  const outTile = eff * scale
  const outW = W * scale
  const outH = H * scale
  const xStarts = tileStarts(W, eff)
  const yStarts = tileStarts(H, eff)
  const totalTiles = xStarts.length * yStarts.length
  const progressStep = Math.max(1, Math.floor(totalTiles / 10))

  // 源图灰度掩码（近灰度像素保留灰度，避免黑白漫画产生彩边）
  const grayscaleMask = new Uint8Array(W * H)
  let grayscaleCount = 0
  for (let i = 0, pi = 0; pi < W * H; i += 4, pi++) {
    const r = src[i]
    const g = src[i + 1]
    const b = src[i + 2]
    const max = r > g ? (r > b ? r : b) : g > b ? g : b
    const min = r < g ? (r < b ? r : b) : g < b ? g : b
    if (max - min <= 2) {
      grayscaleMask[pi] = 1
      grayscaleCount++
    }
  }

  const plane = ms * ms
  const inputData = new Float32Array(plane * 3)
  const multi = CoreML.MultiArray.fromTypedArray(inputData, {
    dtype: "float32",
    shape: [1, 3, ms, ms],
  })
  const outData = new Uint8ClampedArray(outW * outH * 4)
  const outPlane = outTile * outTile

  let done = 0
  let lastYield = Date.now()
  const maybeYield = async () => {
    const sourceBusy = activeSourceCalls > 0
    if (!sourceBusy && Date.now() - lastYield < 12) return
    await yieldToMain(sourceBusy ? 1 : 0)
    lastYield = Date.now()
    checkCancel()
  }

  try {
    for (const y of yStarts) {
      for (const x of xStarts) {
        checkCancel()
        for (let iy = 0; iy < ms; iy++) {
          const rawSy = y + iy - shrink
          let sy = rawSy
          if (sy < 0) sy = 0
          else if (sy >= H) sy = H - 1
          const yInside = rawSy >= 0 && rawSy < H
          const srcRow = sy * W * 4
          const dstRow = iy * ms
          for (let ix = 0; ix < ms; ix++) {
            const rawSx = x + ix - shrink
            let sx = rawSx
            if (sx < 0) sx = 0
            else if (sx >= W) sx = W - 1
            const eta = yInside && rawSx >= 0 && rawSx < W ? CLIP_ETA8 : 0
            const si = srcRow + sx * 4
            inputData[dstRow + ix] = src[si] / 255 + eta
            inputData[plane + dstRow + ix] = src[si + 1] / 255 + eta
            inputData[plane * 2 + dstRow + ix] = src[si + 2] / 255 + eta
          }
          if ((iy & 15) === 15) await maybeYield()
        }
        multi.write(inputData)
        const res = await model.predict({
          [spec.inputName]: { type: "multiArray", value: multi },
        })
        checkCancel()
        const feature = res[spec.outputName]
        if (!feature || feature.type !== "multiArray") {
          done += 1
          continue
        }
        const arr = feature.value.copyToTypedArray() as Float32Array
        if (arr.length >= outPlane * 3) {
          const copyW = Math.min(outTile, outW - x * scale)
          const copyH = Math.min(outTile, outH - y * scale)
          const baseOutX = x * scale
          const baseOutY = y * scale
          for (let iy = 0; iy < copyH; iy++) {
            const tileRow = iy * outTile
            const outRow = (baseOutY + iy) * outW + baseOutX
            for (let ix = 0; ix < copyW; ix++) {
              const ti = tileRow + ix
              const di = (outRow + ix) * 4
              outData[di] = arr[ti] * 255
              outData[di + 1] = arr[outPlane + ti] * 255
              outData[di + 2] = arr[outPlane * 2 + ti] * 255
              outData[di + 3] = 255
            }
            if ((iy & 7) === 7) await maybeYield()
          }
        }
        try {
          feature.value.dispose()
        } catch {
          // ignore
        }
        done += 1
        if (done === totalTiles || done % progressStep === 0) {
          options?.onProgress?.(done, totalTiles)
        }
      }
    }
  } finally {
    try {
      multi.dispose()
    } catch {
      // ignore
    }
  }
  checkCancel()
  if (grayscaleCount > 0) {
    // 与官方 applyGrayscaleMask 一致：原图为灰度的区域保持灰度
    const invScale = 1 / scale
    for (let oy = 0; oy < outH; oy++) {
      const sy = (oy * invScale) | 0
      const maskRow = sy * W
      const outRow = oy * outW
      for (let ox = 0; ox < outW; ox++) {
        const sx = (ox * invScale) | 0
        if (!grayscaleMask[maskRow + sx]) continue
        const di = (outRow + ox) * 4
        const r = outData[di]
        const g = outData[di + 1]
        const b = outData[di + 2]
        const lum = (54 * r + 183 * g + 19 * b + 128) >> 8
        outData[di] = lum
        outData[di + 1] = lum
        outData[di + 2] = lum
      }
      if ((oy & 31) === 31) await maybeYield()
    }
  }
  checkCancel()
  return UIImage.fromRGBA(outW, outH, outData)
}
