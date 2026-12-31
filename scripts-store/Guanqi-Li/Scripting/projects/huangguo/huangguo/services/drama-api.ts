// Service facade for site data. App controllers call this;
// the legacy client.ts (fetch + API) stays behind it.

import {
  fetchCardPage, fetchDetail, fetchHome, fetchPlayback, fetchRanks,
  fetchTopicDetail, fetchTopics,
} from "../client"

export const dramaApi = {
  fetchCardPage,
  fetchDetail,
  fetchHome,
  fetchPlayback,
  fetchRanks,
  fetchTopicDetail,
  fetchTopics,
}
