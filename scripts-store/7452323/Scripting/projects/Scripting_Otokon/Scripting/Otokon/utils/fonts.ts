// ============================================================
// fonts — 脚本字体（系统字体选择 + 本地字体文件导入）
// ============================================================

const FONT_DIR = `${FileManager.appGroupDocumentsDirectory}/otokon_fonts`

export function fontDir(): string {
  return FONT_DIR
}

export function ensureFontDir(): void {
  try {
    if (!FileManager.existsSync(FONT_DIR)) FileManager.createDirectorySync(FONT_DIR, true)
  } catch {
    // ignore
  }
}

export async function pickSystemFont(): Promise<string | null> {
  try {
    return await FontPicker.pickFont()
  } catch {
    return null
  }
}

export async function importLocalFontFiles(): Promise<string[]> {
  let paths: string[] = []
  try {
    paths = await DocumentPicker.pickFiles({ allowsMultipleSelection: true })
  } catch {
    return []
  }
  if (!paths || paths.length === 0) return []
  ensureFontDir()
  const imported: string[] = []
  for (const raw of paths) {
    const path = String(raw)
    const name = path.split("/").filter(Boolean).pop() || ""
    if (!/\.(ttf|otf|ttc)$/i.test(name)) continue
    try {
      const dest = `${FONT_DIR}/${name}`
      if (FileManager.existsSync(dest)) FileManager.removeSync(dest)
      FileManager.copyFileSync(path, dest)
      imported.push(name.replace(/\.(ttf|otf|ttc)$/i, ""))
    } catch {
      // ignore single file failure
    }
  }
  return imported
}

export function importedFontFilePath(name: string): string {
  for (const ext of ["ttf", "otf", "ttc"]) {
    const p = `${FONT_DIR}/${name}.${ext}`
    if (FileManager.existsSync(p)) return p
  }
  return ""
}
