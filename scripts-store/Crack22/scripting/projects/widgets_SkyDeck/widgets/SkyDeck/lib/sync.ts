// SkyDeck · 云量同步（主脚本用，组件不引用本文件）
// 失败降级：沿用上次快照的云量并记录 cloudError，绝不抛异常清空界面；
// 位置变了则旧云量作废（cloud 置 null，指数标离线，天文部分照常）。

import { fetchCloud } from "./cloud";
import { fetchTide } from "./tide";
import type { FetchLike } from "./geo";
import type { Place, Snapshot } from "./model";

export interface SyncResult {
  snapshot: Snapshot;
  ok: boolean;
  error?: string;
}

export async function syncCloud(
  fetchFn: FetchLike,
  place: Place,
  prev: Snapshot | null,
  now: number = Date.now(),
  opts?: { tideEnabled?: boolean },
): Promise<SyncResult> {
  const samePlace = !!(prev && prev.place.lat === place.lat && prev.place.lon === place.lon);
  // 云量与潮汐并行拉取、互不拖累：一边失败另一边照常更新
  const tidePromise: Promise<{ tide: Snapshot["tide"]; tideError?: string }> = opts?.tideEnabled
    ? fetchTide(fetchFn, place)
        .then((tide) => ({ tide }))
        .catch((e: any) => ({
          tide: samePlace ? prev!.tide ?? null : null,
          tideError: String(e?.message ?? e ?? "error"),
        }))
    : Promise.resolve({ tide: null });
  try {
    const cloud = await fetchCloud(fetchFn, place);
    const t = await tidePromise;
    return {
      snapshot: { place, fetchedAt: now, cloud, tide: t.tide, tideError: t.tideError },
      ok: true,
    };
  } catch (e: any) {
    const error = String(e?.message ?? e ?? "error");
    const t = await tidePromise;
    return {
      snapshot: {
        place,
        fetchedAt: samePlace ? prev!.fetchedAt : 0,
        cloud: samePlace ? prev!.cloud : null,
        cloudError: error,
        tide: t.tide,
        tideError: t.tideError,
      },
      ok: false,
      error,
    };
  }
}
