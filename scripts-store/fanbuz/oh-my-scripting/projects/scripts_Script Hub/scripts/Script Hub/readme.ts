import { cleanUrl, decodeSegment, encodePath, fetchTextSafe, githubLocation, isSafeExternalUrl, README_LIMIT } from "./safe"
import { githubRawUrl } from "./registry"
import type { Entry } from "./types"

const readmeHosts = new Set(["raw.githubusercontent.com", "api.github.com", "github.com"])
const imageHosts = new Set([
  "raw.githubusercontent.com", "github.com", "user-images.githubusercontent.com",
  "avatars.githubusercontent.com", "camo.githubusercontent.com",
])

type ReadmeContext = { repo: string; ref: string; file: string }

function resolveLink(target: string, context: ReadmeContext | undefined, image: boolean): string {
  const raw = target.trim().replace(/\\([!-/:-@\[-`{-~])/g, "$1")
  if (!raw || raw.startsWith("//") || raw.includes("\\")) return "#"
  if (raw.startsWith("#")) return raw
  let url: URL
  if (/^[a-z][a-z\d+.-]*:/i.test(raw)) {
    if (!isSafeExternalUrl(raw)) return "#"
    url = new URL(raw)
  } else {
    if (!context) return "#"
    const root = raw.startsWith("/")
    const [pathname] = raw.split(/[?#]/, 1)
    const suffix = raw.slice(pathname.length)
    const parts = root ? [] : context.file.split("/").slice(0, -1)
    for (const segment of pathname.split("/")) {
      if (!segment) continue
      const part = decodeSegment(segment)
      if (!part) return "#"
      if (part === "..") {
        if (!parts.length) return "#"
        parts.pop()
      } else if (part !== ".") {
        parts.push(part)
      }
    }
    let file = encodePath(pathname ? parts.join("/") : context.file)
    if (!file) file = "."
    const base = image
      ? githubRawUrl(context.repo, context.ref, "")
      : `https://github.com/${context.repo}/blob/${encodeURIComponent(context.ref)}/`
    url = new URL(file + suffix, base)
  }
  if (image && url.hostname === "github.com" && !url.port) {
    const location = githubLocation(url)
    if (location?.kind === "blob" && location.ref && location.path) {
      url = new URL(githubRawUrl(location.repo, location.ref, location.path))
    }
  }
  return url.href
}

const escapeLabel = (text: string) => text.replace(/[\\[\]<>`]/g, "\\$&")
const referenceKey = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase()

function renderLink(label: string, target: string, context: ReadmeContext | undefined, image: boolean) {
  const resolved = resolveLink(target, context, image)
  const destination = resolved.replace(/[<>\s]/g, (char) => encodeURIComponent(char))
  if (image) {
    const allowed = cleanUrl(resolved)
    const text = escapeLabel(label) || "Image"
    if (!allowed || allowed.port || !imageHosts.has(allowed.hostname)) {
      return resolved.startsWith("https://") ? `[${text}](<${destination}>)` : text
    }
    return `![${text}](<${destination}>)`
  }
  return `[${label}](<${destination}>)`
}

function inlineCodeSpans(text: string): Map<number, number> {
  const runs = [...text.matchAll(/`+/g)]
  const next = new Map<number, number>()
  const closing = new Map<number, number>()
  for (let i = runs.length - 1; i >= 0; i--) {
    const run = runs[i]
    const length = run[0].length
    const end = closing.get(length)
    if (end !== undefined) next.set(run.index, end)
    closing.set(length, run.index + length)
  }
  const spans = new Map<number, number>()
  let covered = 0
  for (const run of runs) {
    if (run.index < covered) continue
    let escape = run.index
    while (escape > 0 && text[escape - 1] === "\\") escape--
    if ((run.index - escape) % 2) continue
    const end = next.get(run.index)
    if (end !== undefined) {
      spans.set(run.index, end)
      covered = end
    }
  }
  return spans
}

function endOfLabel(text: string, start: number, code: ReadonlyMap<number, number>): number {
  let level = 1
  // Keep parsing local to a label, including linked images and inline code.
  for (let i = start + 1; i < text.length && i - start <= 4096; i++) {
    if (text[i] === "\\") i++
    else if (code.has(i)) i = code.get(i)! - 1
    else if (text[i] === "[") level++
    else if (text[i] === "]" && --level === 0) return i
  }
  return -1
}

function linkDestination(text: string, start: number) {
  let level = 1
  let angle = false
  let title = ""
  for (let i = start + 1; i < text.length && i - start <= 4096; i++) {
    const char = text[i]
    if (char === "\\") { i++; continue }
    if (title) {
      if (char === title) title = ""
    } else if (char === "<") angle = true
    else if (char === ">") angle = false
    else if (!angle && (char === '"' || char === "'") && /\s/.test(text[i - 1])) title = char
    else if (!angle && char === "(") level++
    else if (!angle && char === ")" && --level === 0) {
      return { target: targetOf(text.slice(start + 1, i)), end: i + 1 }
    }
  }
}

function targetOf(value: string): string {
  const text = value.trim().replace(/\s+(?:"[^"]*"|'[^']*'|\([^()]*\))$/, "").trim()
  if (text.startsWith("<") && text.endsWith(">")) return text.slice(1, -1)
  return text
}

function splitFences(markdown: string) {
  const blocks: { code: boolean; text: string }[] = []
  let fence = ""
  let lines: string[] = []
  for (const line of markdown.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const marker = /^(?: {0,3}> ?)* {0,3}(`{3,}|~{3,})(.*)$/.exec(line.replace(/\r?\n$/, ""))
    if (fence) {
      lines.push(line)
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
        blocks.push({ code: true, text: lines.join("") })
        fence = ""
        lines = []
      }
    } else if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
      if (lines.length) blocks.push({ code: false, text: lines.join("") })
      lines = [line]
      fence = marker[1]
    } else {
      lines.push(line)
    }
  }
  if (lines.length) blocks.push({ code: !!fence, text: lines.join("") })
  return blocks
}

function rewriteInline(text: string, references: ReadonlyMap<string, string>, context?: ReadmeContext, depth = 0): string {
  if (depth > 8) return escapeLabel(text)
  const parts: string[] = []
  const code = inlineCodeSpans(text)
  for (let i = 0; i < text.length;) {
    const char = text[i]
    if (char === "\\" && i + 1 < text.length) {
      parts.push(text.slice(i, i + 2))
      i += 2
      continue
    }
    const codeEnd = code.get(i)
    if (codeEnd !== undefined) {
      const end = codeEnd
      parts.push(text.slice(i, end))
      i = end
      continue
    }
    if (char === "<") {
      // Turn autolinks into checked Markdown and neutralize raw HTML.
      const tag = /^<(?:!--[\s\S]*?--|\/?[a-z][\w:-]*(?:"[^"]*"|'[^']*'|[^"'<>])*|\?[^<>]*|![^<>]*)>/i.exec(text.slice(i))
      if (tag) {
        const inner = tag[0].slice(1, -1)
        if (/^[a-z][a-z\d+.-]*:\S+$/i.test(inner)) parts.push(renderLink(escapeLabel(inner), inner, context, false))
        i += tag[0].length
        continue
      }
      parts.push("&lt;")
      i++
      continue
    }
    const image = char === "!" && text[i + 1] === "["
    if (char === "[" || image) {
      const start = i + Number(image)
      const close = endOfLabel(text, start, code)
      if (close !== -1) {
        const label = text.slice(start + 1, close)
        const next = close + 1
        const direct = text[next] === "(" ? linkDestination(text, next) : undefined
        const refEnd = text[next] === "[" ? endOfLabel(text, next, code) : -1
        const ref = refEnd !== -1 ? text.slice(next + 1, refEnd) : ""
        const target = direct?.target ?? references.get(referenceKey(ref || label))
        if (target !== undefined) {
          const rendered = image ? label : rewriteInline(label, references, context, depth + 1)
          parts.push(renderLink(rendered, target, context, image))
          i = direct?.end ?? (refEnd !== -1 ? refEnd + 1 : next)
          continue
        }
      }
      // Literal brackets cannot become links in the renderer after normalization.
      parts.push(image ? "\\!\\[" : "\\[")
      i = start + 1
      continue
    }
    parts.push(char)
    i++
  }
  return parts.join("")
}

export function rewriteReadme(markdown: string, context?: ReadmeContext): string {
  const blocks = splitFences(markdown)
  const references = new Map<string, string>()
  const definition = /^ {0,3}\[([^\]\n]+)\]:[ \t]*(?:\r?\n[ \t]+)?([^\r\n]+)(\r?\n|$)/gm
  for (const block of blocks) {
    if (!block.code) {
      const code = [...inlineCodeSpans(block.text)]
      let cursor = 0
      block.text = block.text.replace(definition, (match, label: string, value: string, newline: string, offset: number) => {
        while (cursor < code.length && code[cursor][1] <= offset) cursor++
        if (cursor < code.length && code[cursor][0] <= offset) return match
        const key = referenceKey(label)
        if (!references.has(key)) references.set(key, targetOf(value))
        return newline
      })
    }
  }
  return blocks.map((block) => block.code ? block.text : rewriteInline(block.text, references, context)).join("")
}

function markdownContext(entry: Entry, file: string): ReadmeContext | undefined {
  return entry.repo ? {
    repo: entry.repo, ref: entry.ref ?? "HEAD", file: entry.path && entry.path !== "." ? `${entry.path}/${file}` : file,
  } : undefined
}

export function sanitizeMarkdown(markdown: string, entry: Entry): string {
  return rewriteReadme(markdown, markdownContext(entry, "CHANGELOG.md"))
}

const onReadmeHost = (target: URL) => !target.port && readmeHosts.has(target.hostname)

async function loadMarkdown(given: URL | undefined, context: ReadmeContext | undefined, trustedHostsOnly = false): Promise<string> {
  const location = given && githubLocation(given)
  if (trustedHostsOnly && (!given || !onReadmeHost(given))) throw new Error("Unsupported changelog URL")
  let url = given?.href
  if (location?.ref && location.path && (location.kind === "blob" || location.kind === "raw")) {
    context = { repo: location.repo, ref: location.ref, file: location.path }
    url = githubRawUrl(context.repo, context.ref, context.file)
  } else if (!url && context) {
    url = githubRawUrl(context.repo, context.ref, context.file)
  }
  if (!url) throw new Error("No README URL")
  const start = url
  const { text, url: final } = await fetchTextSafe(start, {
    maxBytes: README_LIMIT,
    allowUrl: (target) => onReadmeHost(target) || (!trustedHostsOnly && target.href === start),
    allowRedirect: onReadmeHost,
  })
  const end = githubLocation(new URL(final))
  if (end?.ref && end.path && (end.kind === "blob" || end.kind === "raw")) {
    context = { repo: end.repo, ref: end.ref, file: end.path }
  }
  return rewriteReadme(text, context)
}

export function loadReadme(entry: Entry): Promise<string> {
  return loadMarkdown(cleanUrl(entry.readmeUrl), markdownContext(entry, "README.md"))
}

export function loadChangelog(entry: Entry): Promise<string> {
  return loadMarkdown(cleanUrl(entry.changelogUrl), markdownContext(entry, "CHANGELOG.md"), true)
}
