import {
  Button, HStack, Image, List, NavigationStack, ProgressView, Script, Section,
  SecureField, Spacer, Tab, TabView, Text, TextField, VStack,
} from "scripting"
import { JMComicRows } from "./ComicRows"
import type { PersonalController } from "../app/use-personal-controller"
import type { AccountListKind } from "../jm-account-parser"

// Pure rendering for the three tabs. No requests, storage or account access:
// everything arrives via the controller, intent leaves via its actions.
export function PersonalAppView(c: PersonalController) {
  const {
    tab, username, password, loggedIn, loginBusy, loginError, shelfBusy, shelfError,
    favourites, history, keyword, submittedKeyword, results, page, pages,
    searchBusy, searchError, appearance, home, homeBusy, homeError,
    loadHome, onUpdate, openComic, openMore, login, browserLogin, search, retrySearchPage,
  } = c
  const toolbar = { cancellationAction: <Button title="关闭" systemImage="xmark" action={() => Script.exit()} />,
    primaryAction: Script.supportsMinimization() ? <Button title="最小化" systemImage="arrow.down.right.and.arrow.up.left" action={() => { Script.minimize().catch(() => {}) }} /> : undefined }
  const sectionHeader = (title: string, kind: AccountListKind) => <HStack>
    <Text font="headline">{title}</Text><Spacer />
    <Button title="更多" buttonStyle="plain" disabled={shelfBusy.value || !loggedIn.value} action={() => { openMore(kind).catch(e => { if (c.isActive()) shelfError.setValue(String(e)) }) }} />
  </HStack>
  return <NavigationStack preferredColorScheme={appearance.value === "auto" ? undefined : appearance.value} background={{ style: "systemGroupedBackground", shape: "rect" }}
    toolbarBackground={{ style: "systemGroupedBackground", bars: ["navigationBar"] }}
    toolbarBackgroundVisibility={{ visibility: "visible", bars: ["navigationBar"] }}>
    <TabView selection={tab} tint="systemPink" toolbar={toolbar}>
      <Tab title="书架" systemImage="books.vertical" value="library">
        <List navigationTitle="书架" listStyle="insetGroup">
          {!c.accountUsername() ? <Section><Button title="登录 JMComic" systemImage="person.crop.circle" action={() => tab.setValue("settings")} /></Section> : null}
          {shelfBusy.value ? <Section><ProgressView /></Section> : null}
          {shelfError.value ? <Section><Text foregroundStyle="red">{shelfError.value}</Text><Button title="重试" action={onUpdate} /></Section> : null}
          <Section header={sectionHeader("收藏", "albums")}>
            <JMComicRows comics={favourites.value.docs.slice(0, 5)} onOpen={openComic} />
            {!favourites.value.docs.length ? <Text foregroundStyle="secondaryLabel">暂无收藏</Text> : null}
          </Section>
          <Section header={sectionHeader("观看历史", "watchlist")}>
            <JMComicRows comics={history.value.docs.slice(0, 5)} onOpen={openComic} />
            {!history.value.docs.length ? <Text foregroundStyle="secondaryLabel">暂无观看历史</Text> : null}
          </Section>
          {c.accountUsername() ? <Section><Button title="刷新" systemImage="arrow.clockwise" disabled={shelfBusy.value || loginBusy.value} action={onUpdate} /></Section> : null}
        </List>
      </Tab>
      <Tab title="搜索" systemImage="magnifyingglass" value="search">
        <VStack spacing={0} navigationTitle="搜索" navigationBarTitleDisplayMode="inline" background={{ style: "systemGroupedBackground", shape: "rect" }}
          toolbarBackground={{ style: "systemGroupedBackground", bars: ["navigationBar"] }} toolbarBackgroundVisibility="visible">
          <VStack padding={{ horizontal: 20, top: 18, bottom: 14 }}>
            <HStack spacing={12} padding={{ horizontal: 18, vertical: 15 }}
              background={{ style: "secondarySystemGroupedBackground", shape: { type: "rect", cornerRadius: 26, style: "continuous" } }}
              shadow={{ color: "rgba(0,0,0,0.12)", radius: 10, x: 0, y: 5 }}>
              <TextField title="漫画名、作者或 ID" value={keyword.value} onChanged={(v: string) => c.onKeywordChanged(v)} submitLabel="search" onSubmit={() => { search().catch(() => {}) }} autocorrectionDisabled frame={{ maxWidth: "infinity" }} />
              <Button disabled={searchBusy.value} action={() => { search().catch(() => {}) }}><Image systemName="magnifyingglass" foregroundStyle="systemPink" /></Button>
            </HStack>
          </VStack>
          <List listStyle="insetGroup" scrollContentBackground="hidden" background={{ style: "systemGroupedBackground", shape: "rect" }}>
            {!submittedKeyword.value ? <Section title="首页推荐">
              {homeBusy.value ? <ProgressView /> : null}
              {homeError.value ? <VStack><Text foregroundStyle="secondaryLabel">{homeError.value}</Text><Button title="重试" action={() => { loadHome().catch(() => {}) }} /></VStack> : null}
              <JMComicRows comics={home.value} onOpen={openComic} />
            </Section> : <>
              <Section><Button title={`排序：${c.sortLabel()}`} systemImage="arrow.up.arrow.down" disabled={searchBusy.value} action={() => c.cycleSort()} /></Section>
              {searchError.value ? <Section><Text foregroundStyle="red">{searchError.value}</Text><Button title="重试" action={() => { search(retrySearchPage.current, false).catch(() => {}) }} /></Section> : null}
              <Section>
                {searchBusy.value ? <ProgressView /> : null}
                <JMComicRows comics={results.value} onOpen={openComic} />
                {!results.value.length && !searchBusy.value && !searchError.value ? <Text foregroundStyle="secondaryLabel">没有找到漫画</Text> : null}
              </Section>
              {pages.value > 1 ? <Section><HStack>
                <Button title="上一页" disabled={searchBusy.value || page.value <= 1} action={() => { search(page.value - 1, false).catch(() => {}) }} />
                <Spacer /><Text foregroundStyle="secondaryLabel">{`${page.value} / ${pages.value}`}</Text><Spacer />
                <Button title="下一页" disabled={searchBusy.value || page.value >= pages.value} action={() => { search(page.value + 1, false).catch(() => {}) }} />
              </HStack></Section> : null}
            </>}
          </List>
        </VStack>
      </Tab>
      <Tab title="设置" systemImage="gear" value="settings">
        <List navigationTitle="设置" listStyle="insetGroup">
          <Section title="JMComic 登录">
            <TextField title="账号" value={username.value} onChanged={(v: string) => username.setValue(v)} autocorrectionDisabled disabled={loginBusy.value || shelfBusy.value} />
            <SecureField title="密码" value={password.value} onChanged={(v: string) => password.setValue(v)} disabled={loginBusy.value || shelfBusy.value} onSubmit={() => { login().catch(() => {}) }} />
            <Text font="caption" foregroundStyle="secondaryLabel">{loggedIn.value ? `已登录：${c.accountUsername()}` : "账号密码和登录状态会自动保存"}</Text>
            {loginError.value ? <Text foregroundStyle="red">{loginError.value}</Text> : null}
            <Button title={loginBusy.value ? "处理中…" : loggedIn.value ? "重新登录" : "登录"} disabled={loginBusy.value || shelfBusy.value || !username.value.trim() || !password.value} action={() => { login().catch(() => {}) }} />
            <Button title="网页登录 / 验证" disabled={loginBusy.value || shelfBusy.value || !username.value.trim()} action={() => { browserLogin().catch(() => {}) }} />
          </Section>
          <Section title="外观">
            <Button title={c.appearanceLabel()} action={() => c.cycleAppearance()} />
          </Section>
        </List>
      </Tab>
    </TabView>
  </NavigationStack>
}
