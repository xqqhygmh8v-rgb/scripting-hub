// Scripting host adapters for Storage, SQLite, FileManager, Crypto, and Keychain.
// Only imported by index.tsx so pure business modules remain directly testable in Node.

import { wrapScriptingDatabase, type DbExecutor } from "../data/db"
import {
  migrateCustomExercisesDatabase,
  migrateLocalTrainingDatabase,
} from "../data/schema"
import {
  EXERCISE_DB_FILENAME,
  joinPath,
  TRAINING_DB_FILENAME,
  type BackupFsAdapter,
} from "../transfer/backup-v1"
import type { KeyValueStore } from "../transfer/preferences"
import { PREF_KEYS } from "../transfer/preferences"
import type { VaultFsAdapter } from "../transfer/vault-v1"

export function getYoursDataDir(): string {
  const base = FileManager.appGroupDocumentsDirectory || FileManager.documentsDirectory
  const dir = joinPath(base, "Yours")
  if (!FileManager.existsSync(dir)) {
    FileManager.createDirectorySync(dir, true)
  }
  return dir
}

export function getYoursTempDir(): string {
  const dir = joinPath(FileManager.temporaryDirectory, "Yours")
  if (!FileManager.existsSync(dir)) {
    FileManager.createDirectorySync(dir, true)
  }
  return dir
}

export function createStorageAdapter(): KeyValueStore {
  return {
    get<T>(key: string) {
      return Storage.get<T>(key)
    },
    set: (key, value) => Storage.set(key, value),
    remove: (key) => Storage.remove(key),
    keys: () => Storage.keys(),
  }
}

export async function getServerToken(): Promise<string> {
  return (await Keychain.get(PREF_KEYS.keychainToken)) ?? ""
}

export async function setServerToken(token: string): Promise<void> {
  const trimmed = token.trim()
  if (!trimmed) return
  await Keychain.set(PREF_KEYS.keychainToken, trimmed)
}

export async function clearServerToken(): Promise<void> {
  try {
    Keychain.remove(PREF_KEYS.keychainToken)
  } catch {
    // ignore if key does not exist
  }
}

export interface ICloudBackupStatus {
  available: boolean
  state: "available" | "signedOut" | "unavailable"
  dirPath: string | null
}

export function getICloudBackupStatus(): ICloudBackupStatus {
  try {
    if (!FileManager.isiCloudEnabled) {
      return { available: false, state: "signedOut", dirPath: null }
    }
    const base = FileManager.iCloudDocumentsDirectory
    if (!base) {
      return { available: false, state: "unavailable", dirPath: null }
    }
    return {
      available: true,
      state: "available",
      dirPath: joinPath(base, "Yours/backups"),
    }
  } catch {
    return { available: false, state: "unavailable", dirPath: null }
  }
}

function bytesToData(bytes: Uint8Array): Data {
  const data = Data.fromArrayBuffer(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  )
  if (!data) {
    throw new Error("Failed to convert Uint8Array to Data")
  }
  return data
}

function dataToBytes(data: Data): Uint8Array {
  return data.toUint8Array() ?? new Uint8Array()
}

export function createBackupFsAdapter(): BackupFsAdapter {
  return {
    exists: (path) => FileManager.exists(path),
    readText: (path) => FileManager.readAsString(path),
    writeText: (path, content) => FileManager.writeAsString(path, content),
    async readBytes(path) {
      const data = await FileManager.readAsData(path)
      return dataToBytes(data)
    },
    async writeBytes(path, bytes) {
      await FileManager.writeAsData(path, bytesToData(bytes))
    },
    listDir: (path) => FileManager.readDirectory(path),
    mkdir: (path) => FileManager.createDirectory(path, true),
    remove: (path) => FileManager.remove(path),
    zip: (srcDir, destZip) => FileManager.zip(srcDir, destZip, false),
    unzip: (srcZip, destDir) => FileManager.unzip(srcZip, destDir),
    async sha256(bytes) {
      const digest = Crypto.sha256(bytesToData(bytes))
      return digest.toHexString()
    },
  }
}

export function createVaultFsAdapter(): VaultFsAdapter {
  return {
    exists: (path) => FileManager.exists(path),
    readText: (path) => FileManager.readAsString(path),
    writeText: (path, content) => FileManager.writeAsString(path, content),
    listDir: (path) => FileManager.readDirectory(path),
    mkdir: (path) => FileManager.createDirectory(path, true),
    move: (src, dst) => FileManager.rename(src, dst),
  }
}

export async function openYoursDatabases(dataDir: string): Promise<{
  trainingDb: DbExecutor
  exerciseDb: DbExecutor
}> {
  const trainingPath = joinPath(dataDir, TRAINING_DB_FILENAME)
  const exercisePath = joinPath(dataDir, EXERCISE_DB_FILENAME)

  const nativeTraining = SQLite.open(trainingPath)
  const nativeExercise = SQLite.open(exercisePath)

  const trainingDb = wrapScriptingDatabase(nativeTraining)
  const exerciseDb = wrapScriptingDatabase(nativeExercise)

  await migrateLocalTrainingDatabase(trainingDb)
  await migrateCustomExercisesDatabase(exerciseDb)

  return { trainingDb, exerciseDb }
}
