// ============================================================
// RemoteImage — 固定框架图片组件（封面/缩略图）
// ============================================================

import { HStack, Image, Spacer, Text, VStack, useEffect, useRef, useState } from "scripting"
import type { Color } from "scripting"
import { getCachedImage, loadImage, ImageKind } from "./imageLoader"
import { SourceManager } from "../sources/SourceManager"
import { ensureWasmSource } from "../sources/wasmSource"

export interface RemoteImageProps {
  url?: string
  kind?: ImageKind
  sourceKey?: string
  sourceContext?: Record<string, string> | null
  headers?: Record<string, string>
  width?: number
  height?: number
  fillWidth?: boolean
  imageAspectRatio?: number
  cornerRadius?: number
  fallbackText?: string
  placeholderIcon?: string
  background?: Color
}

export function RemoteImage({
  url,
  kind = "cover",
  sourceKey,
  sourceContext,
  headers,
  width,
  height,
  fillWidth = false,
  imageAspectRatio,
  cornerRadius = 8,
  fallbackText,
  placeholderIcon = "book.closed.fill",
  background = "rgba(118,118,128,0.16)",
}: RemoteImageProps) {
  const [image, setImage] = useState<UIImage | null>(() => (url ? getCachedImage(kind, url) : null))
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const aliveRef = useRef(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    aliveRef.current = true
    if (!url) {
      setImage(null)
      setError("")
      setLoading(false)
      return () => {
        aliveRef.current = false
      }
    }
    const cached = getCachedImage(kind, url)
    if (cached) {
      setImage(cached)
      setError("")
      setLoading(false)
      return () => {
        aliveRef.current = false
      }
    }
    setLoading(true)
    setError("")
    const localPath = url.startsWith("file://") ? url.slice("file://".length) : url.startsWith("/") ? url : ""
    if (localPath) {
      try {
        const localImage = UIImage.fromFile(localPath)
        if (localImage) {
          setImage(localImage)
          setLoading(false)
        } else {
          setError("加载失败")
          setLoading(false)
        }
      } catch (e: any) {
        setError(String(e?.message || e || "加载失败"))
        setLoading(false)
      }
      return () => {
        aliveRef.current = false
      }
    }
    ;(async () => {
      try {
        let targetUrl = url
        let requestHeaders: Record<string, string> = { ...(headers || {}) }
        let method: string | undefined
        let bodyBase64: string | null = null
        let processBytes: ((bytes: Uint8Array) => Promise<Uint8Array | null>) | undefined
        if (sourceKey) {
          let source: any = SourceManager.shared.getSource(sourceKey)
          if (!source) {
            try {
              source = await ensureWasmSource(sourceKey)
            } catch {
              source = null
            }
          }
          if (source) {
            try {
              const baseHeaders = source.getImageHeaders ? source.getImageHeaders() : {}
              requestHeaders = { ...baseHeaders, ...requestHeaders }
            } catch {
              // ignore source header failure
            }
            try {
              const req = source.getImageRequestForUrl
                ? await source.getImageRequestForUrl(url, sourceContext || null)
                : null
              if (req && req.url) {
                targetUrl = String(req.url)
                if (req.headers && typeof req.headers === "object") {
                  requestHeaders = { ...requestHeaders, ...req.headers }
                }
                if (req.method) method = String(req.method)
                if (req.bodyBase64) bodyBase64 = String(req.bodyBase64)
              }
            } catch {
              // fallback direct image url
            }
            if (typeof source.processCoverImage === "function") {
              processBytes = (bytes: Uint8Array) =>
                source.processCoverImage(bytes, url, requestHeaders)
            }
          }
        }
        const img = await loadImage(targetUrl, requestHeaders, kind, {
          method,
          bodyBase64,
          processBytes,
        })
        if (!aliveRef.current) return
        setLoading(false)
        if (img) setImage(img)
        else setError("加载失败")
      } catch (e: any) {
        if (!aliveRef.current) return
        setLoading(false)
        setError(String(e?.message || e || "加载失败"))
      }
    })()
    return () => {
      aliveRef.current = false
    }
  }, [url, kind, sourceKey, attempt])

  const clip = cornerRadius > 0
    ? ({ type: "rect", cornerRadius, style: "continuous" } as const)
    : undefined
  const frame = fillWidth
    ? { maxWidth: "infinity" as const }
    : { width: width ?? 60, height: height ?? 90 }
  const ratio = fillWidth
    ? { value: imageAspectRatio ?? 0.72, contentMode: "fill" as const }
    : undefined

  if (!image) {
    const retryable = !loading
    return (
      <VStack
        alignment="center"
        frame={frame}
        aspectRatio={ratio}
        clipShape={clip}
        background={background}
        onTapGesture={url && retryable ? () => setAttempt((a) => a + 1) : undefined}
      >
        <Spacer />
        {fallbackText && !error ? (
          <Text font="title" fontWeight="semibold" foregroundStyle="secondaryLabel">
            {fallbackText.slice(0, 1)}
          </Text>
        ) : (
          <Image systemName={error ? "arrow.clockwise" : placeholderIcon} font={18} foregroundStyle="secondaryLabel" />
        )}
        <Spacer />
      </VStack>
    )
  }

  return (
    <Image
      image={image}
      resizable
      scaleToFill
      frame={frame}
      aspectRatio={ratio}
      clipShape={clip}
    />
  )
}
