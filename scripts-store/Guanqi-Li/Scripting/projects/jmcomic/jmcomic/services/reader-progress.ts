import { buildOnlineReaderProgressKey, getOnlineChapterProgress, pushOnlineReadingHistory } from "../online-storage"
import { saveProgressData } from "../library-storage"
import { recordJMAccountReading } from "../jm-account"
import type { OnlineProgressIdentity, ReaderOnlineProgress } from "../types"

// Service facade for the reader feature: progress keys, history records and
// account watch-history sync behind one contract, so the reader view no
// longer imports three storage/account modules directly. Keys unchanged.
export function readChapterProgress(identity: OnlineProgressIdentity) {
  return getOnlineChapterProgress(identity)
}

export function saveReaderSnapshot(
  onlineProgress: ReaderOnlineProgress,
  identity: OnlineProgressIdentity,
  chapterTitle: string,
  localPage: number,
  totalPages: number,
): void {
  const timestamp = Date.now()
  saveProgressData(buildOnlineReaderProgressKey(identity), localPage, totalPages, timestamp)
  pushOnlineReadingHistory({ ...onlineProgress, ...identity, chapterTitle,
    progressText: localPage >= totalPages - 1 ? "已读完" : `读到 ${localPage + 1}/${totalPages}`, lastReadAt: timestamp })
}

export function recordReading(chapterId: string): Promise<void> {
  return recordJMAccountReading(chapterId)
}
