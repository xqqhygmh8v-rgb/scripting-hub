export type PdfTextResult = { ok: true; text: string } |
  { ok: false; reason: 'unreadable' | 'locked' | 'no-text' }

type OpenPdf = (path: string) => Pick<PDFDocument, 'isLocked' | 'string'> | null

export async function readPdfText(path: string, maxChars = 6000, open: OpenPdf = path => PDFDocument.fromFilePath(path)): Promise<PdfTextResult> {
  try {
    const doc = open(path)
    if (!doc) return { ok: false, reason: 'unreadable' }
    if (doc.isLocked) return { ok: false, reason: 'locked' }
    const raw = (await doc.string) ?? ""
    const text = raw
      .replace(/\r/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
    if (!text) return { ok: false, reason: 'no-text' }
    return { ok: true, text: text.slice(0, maxChars) }
  } catch {
    return { ok: false, reason: 'unreadable' }
  }
}

export async function pdfText(path: string, maxChars = 6000): Promise<string | null> {
  const result = await readPdfText(path, maxChars)
  return result.ok ? result.text : null
}

export function fileNameOf(path: string): string {
  const parts = path.split("/")
  return parts[parts.length - 1] || "file"
}
