import { Button, HStack, Image, ScrollView, Spacer, Text, VStack, useState } from "scripting"
import { useLook, Glyph } from "./lab-visual"
import { AuthorPanel, loadCoffeeImage } from "./coffee-image"

const WECHAT = "PikachuYuu"
type Card = { data: Data; image: UIImage }

// 只在点击时解码，显示和保存同一份 PNG。
function readCard(png: string): Card | null {
  try {
    if (!png) return null
    const data = Data.fromBase64String(png)
    if (!data) return null
    const image = UIImage.fromData(data)
    return image ? { data, image } : null
  } catch {
    return null
  }
}

function CoffeeSheet({ close }: { close: () => void }) {
  const [card, setCard] = useState(() => readCard(loadCoffeeImage()))
  const [state, setState] = useState<"ready" | "saving" | "saved" | "failed">("ready")
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle")
  const save = async () => {
    if (!card || state === "saving" || state === "saved") return
    setState("saving")
    try {
      const saved = await Photos.savePhoto(card.data, {fileName:"coffee.png"})
      setState(saved ? "saved" : "failed")
    } catch { setState("failed") }
  }
  const copy = async () => {
    try { await Pasteboard.setString(WECHAT); setCopied("done") }
    catch { setCopied("failed") }
  }
  const ui=useLook()
  return (
    <VStack spacing={8} presentationBackground={ui.background} tint={ui.accent}
      frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "top" }}
      presentationDetents={["large"]} presentationDragIndicator="visible">
      <HStack spacing={6} padding={{top:14,horizontal:16}} frame={{maxWidth:452,minHeight:52}}>
        <Glyph name="cup.and.saucer.fill"/>
        <Text font="title3" fontWeight="semibold" foregroundStyle={ui.ink}>请作者喝杯咖啡</Text>
        <Spacer />
        <Button title="完成" action={close} frame={{minWidth:44,minHeight:44}} />
      </HStack>
      <ScrollView frame={{maxWidth:Infinity,maxHeight:Infinity}}>
        <VStack spacing={0} frame={{maxWidth:Infinity}}>
        <VStack spacing={14} padding={{ horizontal:16, bottom:24 }} frame={{ maxWidth: 452 }}>
          <VStack spacing={12} frame={{maxWidth:Infinity}} padding={14} background={ui.hero} clipShape={ui.shape}>
            <Text font="subheadline" foregroundStyle={ui.muted} multilineTextAlignment="center">
              脚本与主题均免费，赞赏完全自愿。
            </Text>
            {card ? (
              <>
                <Image image={card.image} renderingMode="original" resizable scaleToFit
                  frame={{ maxWidth: 228, maxHeight: 228 }} background="#FFFFFF"
                  clipShape={ui.insetShape}
                  accessibilityLabel="作者的微信赞赏码" />
                <Button
                  title={state === "saved" ? "已保存到相册" : state === "saving" ? "正在保存…" : "保存到相册"}
                  systemImage={state === "saved" ? "checkmark" : "square.and.arrow.down"}
                  buttonStyle="bordered" disabled={state === "saving" || state === "saved"}
                  action={() => void save()} />
                <Text font="footnote" foregroundStyle={state==="failed"?ui.warning:ui.muted} multilineTextAlignment="center">
                  {state === "failed" ? "未能保存，可截图后在微信「扫一扫」里选择图片。" : "保存后，打开微信「扫一扫」，从相册选取。"}
                </Text>
              </>
            ) : <Text font="footnote" foregroundStyle={ui.muted}>暂时无法读取赞赏码。</Text>}
          </VStack>
          <VStack spacing={6} alignment="leading" padding={14} frame={{maxWidth: Infinity, alignment:"leading"}}
            background={ui.panel} clipShape={ui.shape}>
            <Text font="subheadline">如需付费法律咨询，可通过微信联系作者。</Text>
            <HStack spacing={6} frame={{ minHeight: 44 }}>
              <Text font="subheadline" foregroundStyle={ui.muted}>微信</Text>
              <Text font="subheadline" fontWeight="medium">{WECHAT}</Text>
              <Spacer minLength={4} />
              <Button title={copied === "done" ? "已复制" : "复制"} font="subheadline"
                systemImage={copied === "done" ? "checkmark" : "doc.on.doc"}
                accessibilityLabel="复制微信号" action={() => void copy()} />
            </HStack>
            {copied === "failed" ? <Text font="footnote" foregroundStyle={ui.warning}>复制失败，可直接在微信里搜索上面的微信号。</Text> : null}
          </VStack>
          <AuthorPanel preview={(png: string) => { setCard(readCard(png)); setState("ready") }} />
        </VStack>
        </VStack>
      </ScrollView>
    </VStack>
  )
}

export function CoffeeFooter() {
  const [open, setOpen] = useState(false)
  const ui=useLook()
  return (
    <HStack frame={{ maxWidth: Infinity, alignment: "center" }}
      sheet={open ? {
        isPresented: true,
        onChanged: setOpen,
        content: <CoffeeSheet close={() => setOpen(false)} />,
      } : undefined}>
      <Button buttonStyle="plain" action={() => setOpen(true)} accessibilityLabel="请作者喝杯咖啡">
        <HStack spacing={6} frame={{ minHeight: 44 }} contentShape="rect" foregroundStyle={ui.muted}>
          <Image systemName="cup.and.saucer" font={15} foregroundStyle={ui.accent}/>
          <Text font="subheadline">请作者喝杯咖啡</Text>
          <Image systemName="chevron.right" font={10} foregroundStyle="tertiaryLabel" />
        </HStack>
      </Button>
    </HStack>
  )
}
