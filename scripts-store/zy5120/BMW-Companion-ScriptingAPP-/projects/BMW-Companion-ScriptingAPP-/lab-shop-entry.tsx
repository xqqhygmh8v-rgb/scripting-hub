import { carGroupURL, Glyph, useLook } from "./lab-visual"
import { checkShopAccess } from "./lab-remote"
import { scriptKeyNamespace } from "./storage"
import { Button, HStack, Image, Link, Navigation, Rectangle, ScrollView, Spacer, Text, TextField, Toolbar, ToolbarItem, VStack, useEffect, useRef, useState, type VirtualNode } from "scripting"

// 同一颗关闭按钮交给系统排布。竖栏优先，普通导航栏保留在右上角。
export function shopToolbar(close: () => void, leading?: VirtualNode, disabled = false) {
  const exit = <Button title="返回小助手" systemImage="xmark" labelStyle="iconOnly" role="close"
    accessibilityLabel="关闭主题商店，返回小助手" action={close} disabled={disabled} />
  if (!Toolbar || !ToolbarItem) return { topBarLeading: leading ? [leading] : [], topBarTrailing: [exit] }
  return <Toolbar>
    {leading ? <ToolbarItem placement="topBarLeading">{leading}</ToolbarItem> : null}
    <ToolbarItem placement="topBarTrailing" axisBehavior="verticalPreferred" visibilityPriority="high">
      {exit}
    </ToolbarItem>
  </Toolbar>
}

// 仅保存与本地日期和当次配置绑定的验证记录，每次打开仍要在线检查。
const key=()=>"shop.verified-day.v2."+scriptKeyNamespace()
function localDay() {
  const now=new Date()
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].join("-")
}
function todayReceipt() {
  try {
    const receipt=Storage.get<string>(key())
    if(typeof receipt==="string" && receipt.startsWith(localDay()+"/"))return receipt
  } catch {}
  return ""
}

// 仅绘制色块。弹窗确认前不会创建商店组件，也不加载目录或图片。
function ShopPlaceholder() {
  const ui = useLook()
  return <VStack spacing={16} frame={{ maxWidth: 700 }} padding={{ horizontal: 16, top: 6 }}
    accessibilityHidden allowsHitTesting={false}>
    <VStack spacing={14} alignment="leading" frame={{ maxWidth: Infinity, alignment: "leading" }}
      padding={18} background={ui.hero} clipShape={ui.shape}>
      <Rectangle fill={ui.rule} frame={{ width: 120, height: 15 }} clipShape="capsule" />
      <Rectangle fill={ui.rule} frame={{ width: 84, height: 11 }} clipShape="capsule" />
    </VStack>
    <HStack spacing={8}>
      {[0,1,2].map(i => <Rectangle key={i} fill={ui.rule} frame={{ height: 30 }} clipShape="capsule" />)}
    </HStack>
    {[0,1,2].map(row => <HStack key={row} spacing={12}>
      {[0,1].map(col => <VStack key={col} alignment="leading" spacing={10} frame={{ maxWidth: Infinity }}>
        <Rectangle fill={ui.rule} frame={{ height: 82 }} clipShape={ui.insetShape} />
        <Rectangle fill={ui.rule} frame={{ maxWidth: 76, minHeight: 11, maxHeight: 11 }} clipShape="capsule" />
      </VStack>)}
    </HStack>)}
  </VStack>
}

type Props = { onEnter: () => void }
export function ShopEntryPage({onEnter}:Props) {
  const ui = useLook()
  const dismiss=Navigation.useDismiss()
  const [skip,setSkip]=useState(()=>!!todayReceipt())
  const started=useRef(false)
  const [input,setInput]=useState("")
  const [issue,setIssue]=useState("")
  const [busy,setBusy]=useState(false)
  const [retry,setRetry]=useState("")
  const pending=useRef(false)
  const mounted=useRef(true)
  const current=useRef("")
  useEffect(()=>{
    mounted.current=true
    return ()=>{ mounted.current=false; current.current="" }
  },[])
  const close=()=>{
    mounted.current=false
    current.current=""
    dismiss()
  }
  const change=(value:string)=>{
    if(pending.current)return
    current.current=value
    setInput(value)
    if(issue)setIssue("")
  }
  const submit=async()=>{
    if(!mounted.current || pending.current)return
    setRetry("")
    const enteredDay=localDay()
    if(skip&&!todayReceipt()){
      setSkip(false)
      setIssue("今天首次进入，请输入车友口令。")
      return
    }
    if(!skip&&!current.current.trim()){
      setIssue("请先输入口令。")
      return
    }
    pending.current=true
    setBusy(true)
    setIssue("")
    let accepted=false
    try {
      let access: Awaited<ReturnType<typeof checkShopAccess>>
      try {
        access=await checkShopAccess(current.current,enteredDay)
      } catch {
        if(mounted.current){
          setIssue("暂时无法验证口令，请检查网络后重试。")
          if(skip)setRetry("重新验证")
        }
        return
      }
      if(!mounted.current)return
      if(skip ? access.receipt!==todayReceipt() : !access.valid){
        setSkip(false)
        setIssue(skip ? "口令已更新，请输入最新的车友口令。" : "口令不正确，请检查文字和标点。")
        return
      }
      await Dialog.alert({
        title:"所有主题均免费",
        message:"商店里的所有资源均由网友和车友分享，仅供学习交流。下载、使用、更新全部免费，无需付费购买。请勿向任何人支付口令费或资源费。",
        buttonLabel:"我知道了",
      })
      if(!mounted.current)return
      current.current=""
      setInput("")
      // 弹窗跨过午夜时仍只记录输入当天，下一次打开按新日期判断。
      if(!skip) {
        try { Storage.set(key(),access.receipt) } catch { /* 存储不可用时，下次重新验证。 */ }
      }
      accepted=true
      onEnter()
    } catch {
      if(mounted.current){setIssue("未能显示免费说明，请重试。");setRetry("查看免费说明")}
    } finally {
      if(!accepted && mounted.current){pending.current=false;setBusy(false)}
    }
  }
  return <ScrollView {...ui.page} frame={{maxWidth:Infinity,maxHeight:Infinity}} navigationTitle="主题商店" navigationBarTitleDisplayMode="inline"
    onAppear={()=>{
      if(skip&&!started.current){ started.current=true; void submit() }
    }}
    scrollDismissesKeyboard="interactively"
    toolbar={shopToolbar(close)}>
    <VStack spacing={0} frame={{maxWidth:Infinity}}>
      {retry && !busy ? <VStack spacing={14} padding={{horizontal:20,vertical:30}} frame={{maxWidth:460}}>
        <Text font="subheadline" foregroundStyle={ui.warning}>{issue}</Text>
        <Button title={retry} buttonStyle="bordered" action={()=>void submit()}/>
      </VStack> : skip || busy ? <ShopPlaceholder /> : (
        <VStack padding={{top:8,horizontal:16,bottom:28}} spacing={14} frame={{maxWidth:460}}>
          <VStack alignment="leading" spacing={14} padding={16} frame={{maxWidth:Infinity,alignment:"leading"}}
            background={ui.hero} clipShape={ui.shape}>
            <HStack spacing={9}>
              <Image systemName="car.side.fill" font={22} foregroundStyle={ui.accent} accessibilityHidden/>
              <Text font="subheadline" fontWeight="semibold" foregroundStyle={ui.accent} lineLimit={1} minScaleFactor={0.8}>BMW MINI Linker</Text>
            </HStack>
            <VStack alignment="leading" spacing={8}>
              <Text font="title2" fontWeight="bold" foregroundStyle={ui.ink}>输入车友口令</Text>
              <Text font="subheadline" foregroundStyle={ui.muted}>每天首次进入或口令更新后需验证，请保留原有标点。</Text>
            </VStack>
          </VStack>
          <VStack alignment="leading" spacing={8} frame={{maxWidth:Infinity,alignment:"leading"}}>
            <HStack spacing={6} padding={{leading:14,trailing:input ? 4 : 14}} frame={{maxWidth:Infinity,minHeight:54}}
              background={ui.panel} clipShape={ui.insetShape}>
              <Glyph name="key.fill" />
              <TextField title="车友口令" prompt="输入或粘贴口令" value={input}
                onChanged={change} disabled={busy} submitLabel="go" onSubmit={()=>void submit()}
                autocorrectionDisabled textInputAutocapitalization="never" textFieldStyle="plain" lineLimit={1}
                frame={{maxWidth:Infinity,minHeight:44}}/>
              {input ? <Button buttonStyle="plain" action={()=>change("")} disabled={busy} accessibilityLabel="清空口令">
                <Image systemName="xmark.circle.fill" font="body" foregroundStyle={ui.muted} frame={{width:44,height:44}}/>
              </Button>:null}
            </HStack>
            {issue ? <Text font="footnote" foregroundStyle={ui.warning}>{issue}</Text>:null}
          </VStack>
          <Button action={()=>void submit()} buttonStyle="borderedProminent" disabled={busy || !input.trim()} accessibilityLabel="进入主题商店">
            <HStack spacing={9} frame={{maxWidth:Infinity,minHeight:40}} contentShape="rect">
              <Spacer/><Text font="headline">进入主题商店</Text>
              <Image systemName="arrow.right" font="body"/><Spacer/>
            </HStack>
          </Button>
          <Link url={carGroupURL} accessibilityLabel="还不知道主题口令？加群获取，打开 QQ 车友群">
            <HStack spacing={4} frame={{maxWidth:Infinity,minHeight:44}} contentShape="rect">
              <Text font="subheadline" foregroundStyle={ui.muted}>还不知道主题口令？</Text>
              <Text font="subheadline" foregroundStyle={ui.accent} fontWeight="medium">加群获取</Text>
              <Image systemName="arrow.up.right" font="caption" foregroundStyle={ui.accent} accessibilityHidden/>
            </HStack>
          </Link>
        </VStack>
      )}
    </VStack>
  </ScrollView>
}
