import { Button, HStack, List, ProgressView, Section, Spacer, Text } from "scripting"
import { JMComicRows } from "./ComicRows"
import type { AccountListController } from "../app/use-account-list-controller"

// Pure rendering for an account list page; all state comes from the controller.
export function AccountListView(c: AccountListController) {
  const { result, busy, error, dismiss, load } = c
  const props = { kind: c.kind, onOpen: c.onOpen }
  return <List navigationTitle={props.kind === "albums" ? "收藏" : "观看历史"} listStyle="insetGroup"
    toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}>
    {error.value ? <Section><Text foregroundStyle="red">{error.value}</Text><Button title="重试" action={() => { c.retry().catch(() => {}) }} /></Section> : null}
    <Section>
      {busy.value ? <ProgressView /> : null}
      <JMComicRows comics={result.value.docs} onOpen={props.onOpen} />
      {!busy.value && !result.value.docs.length ? <Text foregroundStyle="secondaryLabel">暂无记录</Text> : null}
    </Section>
    <Section>
      <HStack>
        <Button title="上一页" disabled={busy.value || result.value.page <= 1} action={() => { load(result.value.page - 1).catch(() => {}) }} />
        <Spacer /><Text foregroundStyle="secondaryLabel">{`第 ${result.value.page} 页`}</Text><Spacer />
        <Button title="下一页" disabled={busy.value || !result.value.nextPath} action={() => { load(result.value.page + 1).catch(() => {}) }} />
      </HStack>
      <Button title="刷新" systemImage="arrow.clockwise" disabled={busy.value} action={() => { load(result.value.page).catch(() => {}) }} />
    </Section>
  </List>
}
