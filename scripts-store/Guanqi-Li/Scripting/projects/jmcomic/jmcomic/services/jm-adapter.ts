import { fetchJMHomeRecommendations, loadJMAccount, readJMWebAlbum, searchJMWebsite, toggleJMAccountFavourite } from "../jm-account"
import { createJMComicAdapter } from "../jmcomic"
import { seedBuiltinSources, JM_ORDER_MAP } from "../source-definitions"
import { ensureJMApiContext, jmApiGet, jmAlbumPath, jmChapterPath, jmSearchPath, jmFilterPath, jmResolveAbsoluteUrl, jmCoverUrl } from "../jm-request"
import { jmFetchPageToLocalFile } from "../jm-image"
import { getOnlineImageCachePath } from "./image-cache"
import type { ComicSourceAdapter } from "../types"

// Service composition: wires the JM API adapter to account/search fallbacks.
// Built once at module load, exactly as the old index.tsx did; the app layer
// only receives the finished ComicSourceAdapter contract.
const auth = { email: "", password: "", token: "", host: "go2778" as const }

const baseAdapter = createJMComicAdapter(seedBuiltinSources()[0], {
  ensureContext: ensureJMApiContext, apiGet: jmApiGet, albumPath: jmAlbumPath, chapterPath: jmChapterPath,
  searchPath: jmSearchPath, filterPath: jmFilterPath, resolveAbsoluteUrl: jmResolveAbsoluteUrl, coverUrl: jmCoverUrl,
  buildAbsoluteOnlineThumb: (url, originalName) => ({ fileServer: "", path: url || "", originalName }),
  fetchPageToLocalFile: (url, namespace, cacheName, sourceName, episodeId, reload) => jmFetchPageToLocalFile(url, namespace, cacheName, sourceName, episodeId, { getOnlineImageCachePath }, reload),
})

export const jmAdapter: ComicSourceAdapter = {
  ...baseAdapter,
  getHomeRecommendations: fetchJMHomeRecommendations,
  getMangaList: async (a, params) => {
    try { return await baseAdapter.getMangaList(a, params) }
    catch (error) {
      if (!params.keyword) throw error
      return searchJMWebsite(params.keyword, params.page ?? 1, JM_ORDER_MAP[params.sort ?? "dd"])
    }
  },
  getMangaDetails: (a, id) => baseAdapter.getMangaDetails(a, id),
  getFavouriteState: async id => loadJMAccount().username ? (await readJMWebAlbum(id, false)).favourite : false,
  getPageList: (a, id, chapter) => baseAdapter.getPageList(a, id, chapter),
  toggleFavourite: (_a, id) => toggleJMAccountFavourite(id),
}

export const jmAuth = auth
