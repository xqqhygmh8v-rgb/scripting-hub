import { Button, List, Navigation, Section } from "scripting"
import type { OnlineChapter } from "../../types"

// Reader feature UI: chapter directory list, choose intent via onChoose.
export function ChapterDirectory(props: { chapters: OnlineChapter[]; current: string; onChoose: (chapter: OnlineChapter) => Promise<void> }) {
  const dismiss = Navigation.useDismiss()
  return <List navigationTitle="目录" listStyle="insetGroup" toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}>
    <Section>{props.chapters.map(chapter => <Button key={chapter.id} title={chapter.title}
      systemImage={chapter.id === props.current ? "book.fill" : "book"}
      action={() => { Promise.resolve(dismiss()).then(() => props.onChoose(chapter)).catch(() => {}) }} />)}</Section>
  </List>
}

