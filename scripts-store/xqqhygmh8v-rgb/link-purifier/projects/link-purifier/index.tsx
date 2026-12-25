/**
 * 链接净化 —— 界面层（index.tsx）。
 *
 * 流程：粘贴/输入文字 → 自动提取全部 http(s) 链接 → 逐条去掉跟踪参数 →
 * 展示净化前后对比与去掉的参数个数 → 一键复制（多条可逐个或全部复制）。
 *
 * 核心提取与净化逻辑在 purify.ts（纯函数，可单元测试）；
 * 本文件只负责界面与剪贴板读写。纯本地运行，不联网、不读写文件、不收集数据。
 */
import {
  Button,
  HStack,
  Image,
  List,
  Menu,
  Navigation,
  NavigationStack,
  Script,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
  useMemo,
  useState,
} from "scripting"
import {
  analyzeText,
  EXAMPLES,
  joinPurifiedLinks,
  PurifyResult,
} from "./purify"

function LinkCard(props: {
  index: number
  total: number
  result: PurifyResult
  copied: boolean
  onCopy: () => void
}) {
  const { index, total, result, copied, onCopy } = props
  const multi = total > 1
  return (
    <Section
      header={
        <HStack>
          <Text>链接 {index + 1}</Text>
          <Spacer />
          <Text
            font="caption"
            foregroundStyle={result.removedCount > 0 ? "systemOrange" : "secondaryLabel"}
          >
            {result.removedCount > 0 ? `去掉 ${result.removedCount} 个参数` : "无需净化"}
          </Text>
        </HStack>
      }
    >
      <VStack alignment="leading" spacing={4}>
        <Text font="caption" foregroundStyle="secondaryLabel">
          净化前{result.paramsBefore > 0 ? ` · ${result.paramsBefore} 个参数` : ""}
        </Text>
        <Text font="footnote" foregroundStyle="secondaryLabel" textSelection>
          {result.before}
        </Text>
      </VStack>

      <VStack alignment="leading" spacing={4}>
        <Text font="caption" foregroundStyle="secondaryLabel">
          净化后{result.paramsAfter > 0 ? ` · ${result.paramsAfter} 个参数` : ""}
        </Text>
        <Text font="footnote" textSelection>
          {result.after}
        </Text>
      </VStack>

      {result.removedCount > 0 ? (
        <VStack alignment="leading" spacing={4}>
          <Text font="caption" foregroundStyle="secondaryLabel">
            已移除的参数
          </Text>
          {result.removed.map((param, i) => (
            <HStack key={`${param.name}-${i}`} spacing={8}>
              <Text font="caption" foregroundStyle="systemRed">
                {param.name}
              </Text>
              <Spacer />
              <Text font="caption" foregroundStyle="secondaryLabel">
                {param.reason}
              </Text>
            </HStack>
          ))}
        </VStack>
      ) : (
        <Text font="caption" foregroundStyle="secondaryLabel">
          没有发现跟踪参数，链接已经是干净的。
        </Text>
      )}

      <Button
        title={copied ? "已复制" : multi ? "复制这条链接" : "复制净化后的链接"}
        systemImage={copied ? "checkmark" : "doc.on.doc"}
        buttonStyle={multi ? "bordered" : "borderedProminent"}
        action={onCopy}
      />
    </Section>
  )
}

function View() {
  const [input, setInput] = useState("")
  const [notice, setNotice] = useState<string | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)
  const dismiss = Navigation.useDismiss()

  const summary = useMemo(() => analyzeText(input), [input])
  const hasInput = input.trim().length > 0

  function resetCopyState() {
    setCopiedIndex(null)
    setCopiedAll(false)
  }

  function handleInput(value: string) {
    setInput(value)
    resetCopyState()
    if (notice !== null) setNotice(null)
  }

  function applyExample(example: { title: string; text: string }) {
    setInput(example.text)
    resetCopyState()
    setNotice(`已载入示例：${example.title}`)
  }

  async function pasteFromClipboard() {
    try {
      const text = await Pasteboard.getString()
      if (!text || text.trim().length === 0) {
        setNotice("剪贴板里没有文字")
        return
      }
      setInput(text)
      resetCopyState()
      setNotice("已粘贴剪贴板内容")
    } catch {
      setNotice("读取剪贴板失败，请检查剪贴板权限")
    }
  }

  function clearInput() {
    setInput("")
    resetCopyState()
    setNotice(null)
  }

  async function copyOne(index: number) {
    const link = summary.links[index]
    if (!link) return
    try {
      await Pasteboard.setString(link.after)
      setCopiedIndex(index)
      setCopiedAll(false)
      setNotice(summary.totalLinks > 1 ? `已复制第 ${index + 1} 条净化链接` : "已复制净化后的链接")
    } catch {
      setNotice("复制失败，请检查剪贴板权限")
    }
  }

  async function copyAll() {
    if (summary.links.length === 0) return
    try {
      await Pasteboard.setString(joinPurifiedLinks(summary.links))
      setCopiedIndex(null)
      setCopiedAll(true)
      setNotice(`已复制全部 ${summary.links.length} 条净化链接`)
    } catch {
      setNotice("复制失败，请检查剪贴板权限")
    }
  }

  const listToolbar = {
    cancellationAction: <Button title="关闭" action={dismiss} />,
    topBarTrailing: (
      <Menu title="示例" systemImage="sparkles">
        {EXAMPLES.map(example => (
          <Button
            key={example.id}
            title={example.title}
            systemImage="sparkles"
            action={() => applyExample(example)}
          />
        ))}
      </Menu>
    ),
  }

  return (
    <NavigationStack>
      <List
        navigationTitle="链接净化"
        navigationBarTitleDisplayMode="inline"
        toolbar={listToolbar}
      >
        <Section
          header={<Text>输入文字或链接</Text>}
          footer={
            <Text>
              自动提取文字里的所有 http/https 链接并去掉跟踪参数。纯本地处理，不联网、不收集数据，只使用剪贴板权限。
            </Text>
          }
        >
          <TextField
            title="文字或链接"
            value={input}
            onChanged={handleInput}
            prompt="把分享文案或链接粘贴到这里"
            axis="vertical"
            lineLimit={{ min: 3, max: 8 }}
          />
          <HStack spacing={12}>
            <Button title="粘贴" systemImage="doc.on.clipboard" action={pasteFromClipboard} />
            <Button
              title="清空"
              systemImage="trash"
              role="destructive"
              action={clearInput}
            />
          </HStack>
        </Section>

        {notice ? (
          <Section>
            <HStack spacing={8}>
              <Image systemName="checkmark.circle.fill" foregroundStyle="systemGreen" />
              <Text>{notice}</Text>
            </HStack>
          </Section>
        ) : null}

        {hasInput && summary.totalLinks === 0 ? (
          <Section>
            <HStack spacing={8}>
              <Image systemName="exclamationmark.triangle.fill" foregroundStyle="systemOrange" />
              <Text>没有发现 http/https 链接</Text>
            </HStack>
            <Text font="caption" foregroundStyle="secondaryLabel">
              请确认文字里包含以 http:// 或 https:// 开头的链接，可以直接粘贴完整分享文案。
            </Text>
          </Section>
        ) : null}

        {hasInput && summary.totalLinks > 0 ? (
          <>
            <Section
              header={<Text>净化结果</Text>}
              footer={
                <Text>
                  {summary.totalRemoved > 0
                    ? "只移除常见跟踪参数，id、token 等必要参数保持原样；其余参数的顺序与编码不变。"
                    : "没有发现可移除的跟踪参数，这些链接已经是干净的。"}
                </Text>
              }
            >
              <HStack>
                <Text>提取到 {summary.totalLinks} 个链接</Text>
                <Spacer />
                <Text
                  foregroundStyle={summary.totalRemoved > 0 ? "systemOrange" : "secondaryLabel"}
                >
                  共去掉 {summary.totalRemoved} 个参数
                </Text>
              </HStack>
              {summary.totalLinks > 1 ? (
                <Button
                  title={copiedAll ? "已复制全部链接" : "复制全部净化链接"}
                  systemImage={copiedAll ? "checkmark" : "doc.on.doc"}
                  buttonStyle="borderedProminent"
                  action={copyAll}
                />
              ) : null}
            </Section>

            {summary.links.map((link, index) => (
              <LinkCard
                key={`${index}-${link.before}`}
                index={index}
                total={summary.totalLinks}
                result={link}
                copied={copiedIndex === index}
                onCopy={() => copyOne(index)}
              />
            ))}
          </>
        ) : null}

        {!hasInput ? (
          <Section
            header={<Text>示例</Text>}
            footer={<Text>点一下即可填入并自动净化，方便先看看效果。</Text>}
          >
            {EXAMPLES.map(example => (
              <Button
                key={example.id}
                action={() => applyExample(example)}
              >
                <HStack spacing={12}>
                  <Image systemName="sparkles" foregroundStyle="systemBlue" />
                  <VStack alignment="leading" spacing={2}>
                    <Text>{example.title}</Text>
                    <Text font="caption" foregroundStyle="secondaryLabel">
                      {example.subtitle}
                    </Text>
                  </VStack>
                  <Spacer />
                  <Image systemName="chevron.right" font="footnote" foregroundStyle="tertiaryLabel" />
                </HStack>
              </Button>
            ))}
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}

async function run() {
  try {
    await Script.requestAccess(["clipboard"])
  } catch {
    // 权限被拒绝时界面仍可使用：手动输入不受影响，复制失败会给出提示。
  }
  await Navigation.present(<View />)
  Script.exit()
}

run()
