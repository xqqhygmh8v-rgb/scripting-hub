import { Button, ProgressView, Script, Spacer, Text, VStack } from "scripting"
import { V3ContentState } from "../design-v3/components"
import { V3ComicDetailContent } from "../design-v3/comic-detail-content"
import type { ComicDetailProps } from "../domain/contracts"
import type { ComicDetailController } from "../app/use-comic-detail-controller"
import type { OnlineChapter } from "../types"

// Pure rendering for the detail page: derived labels from props + controller
// state, intent reported through controller actions.
export function ComicDetailView(props: ComicDetailProps, c: ComicDetailController) {
  const {
    loading, errorText, detail, chapters, recommendations, chapterLoading,
    chapterAscending, actionBusy, onlineAdapter,
    closeDetail, openTagSearch, load, runComicAction, openDiscoveryResults, openChapter,
  } = c
  const detailLifecycleToolbar = {
    primaryAction: Script.supportsMinimization()
      ? <Button title="最小化" systemImage="arrow.down.right.and.arrow.up.left" action={() => { Script.minimize().catch(() => { /**/ }) }} />
      : undefined,
    cancellationAction: <Button title="关闭来源" systemImage="xmark" action={closeDetail} />,
  }

  if (loading.value) {
    return (
      <VStack spacing={12} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} navigationTitle="漫画详情" navigationBarTitleDisplayMode="inline" toolbar={detailLifecycleToolbar}>
        <Spacer />
        <ProgressView progressViewStyle="circular" />
        <Text font="subheadline" foregroundStyle="secondaryLabel">正在加载漫画详情</Text>
        <Spacer />
      </VStack>
    )
  }

  if (errorText.value) {
    return (
      <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }} navigationTitle="加载失败" navigationBarTitleDisplayMode="inline" toolbar={detailLifecycleToolbar}>
        <V3ContentState
          title="无法加载漫画详情"
          message={errorText.value || "请检查网络连接后重试。"}
          systemImage="wifi.exclamationmark"
          actionTitle="重新加载"
          action={() => { load().catch(() => { /**/ }) }}
        />
      </VStack>
    )
  }

  const comic = detail.value
  if (!comic) return <VStack />

  const coverFrame = { width: 122, height: 174 }
  const latestChapter = chapters.value.reduce<OnlineChapter | null>((latest, chapter) => !latest || chapter.order > latest.order ? chapter : latest, null)
  const firstChapter = chapters.value.reduce<OnlineChapter | null>(
    (first, chapter) => !first || chapter.order < first.order ? chapter : first,
    null,
  )
  const sourceId = onlineAdapter.descriptor().id
  const continueChapter = props.getContinueChapter(sourceId, props.comicId, chapters.value)
  const primaryChapter = continueChapter ?? firstChapter
  const displayedChapters = chapterAscending.value ? [...chapters.value].reverse() : chapters.value
  const continueIdentity = continueChapter ? { sourceId, comicId: props.comicId, chapterId: continueChapter.id, chapterOrder: continueChapter.order } : null
  const continueProgress = continueIdentity ? props.getOnlineChapterProgress(continueIdentity) : null
  const continueSubtitle = continueChapter && continueIdentity
    ? `${props.getOnlineChapterProgressLabel(continueIdentity, continueChapter)} · ${continueProgress?.lastReadAt ? props.formatRelativeTime(continueProgress.lastReadAt) : "最近阅读"}`
    : "从第一话开始建立你的在线续读轨迹"
  const primaryActionTitle = continueChapter
    ? `继续阅读 · 第 ${continueChapter.order} 话`
    : primaryChapter
      ? `开始阅读 · 第 ${primaryChapter.order} 话`
      : "暂无可阅读章节"
  const showLatestAction = Boolean(continueChapter && latestChapter && latestChapter.id !== continueChapter.id)
  const secondaryActionTitle = latestChapter ? `阅读最新 · 第 ${latestChapter.order} 话` : "暂无章节"
  const blockedKeywordHits = props.getOnlineComicBlockedKeywordHits(comic, props.blockedKeywords ?? [])
  const blockedStatusText = blockedKeywordHits.length > 0
    ? `命中 ${blockedKeywordHits.length} 个屏蔽词：${blockedKeywordHits.slice(0, 3).join("、")}${blockedKeywordHits.length > 3 ? " 等" : ""}`
    : "未命中屏蔽词"

  return (
    <V3ComicDetailContent
      comic={comic}
      chapters={chapters.value}
      recommendations={recommendations.value.filter(item => !props.filterComic(item, props.blockedKeywords ?? []))}
      coverURL={props.normalizeOnlineThumbUrl(comic.thumb, props.auth.host)}
      continueChapter={continueChapter ?? undefined}
      latestChapter={latestChapter ?? undefined}
      primaryChapter={primaryChapter ?? undefined}
      continueSubtitle={continueSubtitle}
      primaryActionTitle={primaryActionTitle}
      showLatestAction={showLatestAction}
      blockedKeywordHits={blockedKeywordHits}
      chapterAscending={chapterAscending.value}
      chapterLoading={chapterLoading.value}
      actionBusy={actionBusy.value}
      supportsMinimization={Script.supportsMinimization()}
      getChapterProgressLabel={(chapter) => props.getOnlineChapterProgressLabel({ sourceId, comicId: props.comicId, chapterId: chapter.id, chapterOrder: chapter.order }, chapter)}
      onOpenChapter={(chapter) => { openChapter(chapter).catch(() => { /**/ }) }}
      onToggleChapterOrder={() => chapterAscending.setValue(!chapterAscending.value)}
      onToggleFavourite={onlineAdapter.toggleFavourite ? () => { runComicAction("fav").catch(() => { /**/ }) } : undefined}
      onToggleLike={onlineAdapter.toggleLike ? () => { runComicAction("like").catch(() => { /**/ }) } : undefined}
      onOpenTag={(tag) => { openTagSearch(tag).catch(() => { /**/ }) }}
      onOpenRecommendations={() => { openDiscoveryResults(`相关推荐 · ${comic.title}`, recommendations.value, "基于当前作品的在线推荐结果").catch(() => { /**/ }) }}
      renderRecommendations={(items) => props.renderRecommendationList(items)}
      onMinimize={() => { Script.minimize().catch(() => { /**/ }) }}
      onClose={closeDetail}
      onReload={() => { load().catch(() => { /**/ }) }}
    />
  )
}
