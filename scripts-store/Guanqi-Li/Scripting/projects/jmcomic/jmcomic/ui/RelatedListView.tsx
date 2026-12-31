import { Button, List, Navigation, ProgressView, Section, Text } from "scripting"
import { JMComicRows } from "./ComicRows"
import type { OnlineComic } from "../types"

// Pure rendering for related-search and collection pages: title, optional
// busy/error state and rows; opening a comic is reported via onOpen.
export function RelatedListView(props: {
  title: string
  comics: OnlineComic[]
  busy?: boolean
  error?: string
  onOpen: (comic: OnlineComic) => void
}) {
  const dismiss = Navigation.useDismiss()
  return <List navigationTitle={props.title} listStyle="insetGroup" toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}>
    <Section>{props.busy ? <ProgressView /> : null}{props.error ? <Text foregroundStyle="red">{props.error}</Text> : null}
      <JMComicRows comics={props.comics} onOpen={props.onOpen} />
    </Section>
  </List>
}
