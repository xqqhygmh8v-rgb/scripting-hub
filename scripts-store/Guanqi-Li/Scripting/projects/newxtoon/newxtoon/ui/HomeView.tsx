// ui/HomeView.tsx — UI 层：主页，按网站首页来，只留「近30天人气新作」Top 10 榜。
// 竖排榜单：大排名数字 + 封面 + 标题 + 最新话/平台，点进详情。

import {
  Button,
  HStack,
  Image,
  ProgressView,
  ScrollView,
  Spacer,
  Text,
  VStack,
  useEffect,
  useState,
} from "scripting"
import { translateFixed } from "../domain/format"
import type { Comic } from "../domain/types"
import { loadRanking } from "../services/client"
import { ROOT_TOP_INSET, RootShell } from "./chrome"
import { ComicCover } from "./ComicGrid"
import { DetailView } from "./DetailView"

export function HomeView() {
  const [ranking, setRanking] = useState<Comic[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<Comic | null>(null)

  async function load() {
    setLoading(true)
    setError("")
    try {
      const result = await loadRanking()
      setRanking(result)
      if (result.length === 0) setError("榜单没解析到作品。")
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <RootShell title="New XTOON">
    <ScrollView
      navigationDestination={{
        isPresented: selected !== null,
        onChanged: (presented: boolean) => {
          if (!presented) setSelected(null)
        },
        content: selected ? <DetailView key={selected.id} comic={selected} /> : <VStack />,
      }}
    >
      <VStack alignment="leading" spacing={16} padding={{ horizontal: 16, top: ROOT_TOP_INSET, bottom: 78 }}>
        <HStack alignment="firstTextBaseline" spacing={6}>
          <Text font="headline">
            近30天人气新作
          </Text>
          <Text font="caption" foregroundStyle="secondaryLabel">
            Top 10
          </Text>
        </HStack>

        {loading ? (
          <HStack spacing={12}>
            <ProgressView progressViewStyle="circular" />
            <Text>加载中…</Text>
          </HStack>
        ) : null}
        {error ? (
          <VStack alignment="leading" spacing={8}>
            <Text>{error}</Text>
            <Button title="重试" action={load} />
          </VStack>
        ) : null}

        <VStack alignment="leading" spacing={14}>
          {ranking.map((comic) => (
            <Button
              key={comic.id}
              buttonStyle="plain"
              action={() => setSelected(comic)}
            >
              <HStack alignment="center" spacing={14} contentShape="rect">
                <Text
                  font="title3"
                  fontWeight="black"
                  foregroundStyle={
                    (comic.rank ?? 99) <= 3 ? "systemBlue" : "tertiaryLabel"
                  }
                  frame={{ width: 30, alignment: "center" }}
                >
                  {String(comic.rank ?? "")}
                </Text>
                <VStack frame={{ width: 62 }}>
                  <ComicCover url={comic.cover} />
                </VStack>
                <VStack alignment="leading" spacing={4}>
                  <Text
                    font="headline"
                    lineLimit={2}
                    multilineTextAlignment="leading"
                    frame={{ maxWidth: "infinity", alignment: "leading" }}
                  >
                    {comic.title}
                  </Text>
                  <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                    {[
                      comic.latest ? translateFixed(comic.latest) : "",
                      comic.platform ? translateFixed(comic.platform) : "",
                      comic.categoryLabel ? translateFixed(comic.categoryLabel) : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </VStack>
                <Spacer />
                <Image systemName="chevron.right" font="caption" foregroundStyle="tertiaryLabel" />
              </HStack>
            </Button>
          ))}
        </VStack>
      </VStack>
    </ScrollView>
    </RootShell>
  )
}
