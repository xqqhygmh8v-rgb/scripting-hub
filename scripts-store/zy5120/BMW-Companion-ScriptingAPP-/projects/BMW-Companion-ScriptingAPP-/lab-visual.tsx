// 原生界面统一用色和排版。组件主题的图稿与运行时独立。
import { useState, Image, List, Rectangle, Text, VStack, type CommonViewProps, type ListProps, type Color, type DynamicShapeStyle } from "scripting"
import { homeStyle, type HomeStyle } from "./lab-dashboard"

export const carGroupURL = "https://qun.qq.com/universal-share/share?ac=1&authKey=CKOUbxyi8UYm3oz8sboNeezGyBAkKpYn5ihduL3MqPz%2F8jdz9iEIji02uv5fcsgP&busi_data=eyJncm91cENvZGUiOiI4MTI0MzMyOSIsInRva2VuIjoiNjlmWWZlTGJ6UnR3NHZReUNPZExjSUp2WXZPWkpaeWZEVEdTR1FsS3dLQVkxbk92bU1MVFdFYmFHU2c2TkczbiIsInVpbiI6IjQ5MzIxNDg3MiJ9&data=9bDeOii4T7L0nrjay-6OAnsSeus0sY63xcxLurytdiwqa3oDhSi5zR6v5vkqYUVEqFfQ9c4RZVhT8IfGwZbzNA&svctype=4&tempid=h5_group_info"

const pair=(light:Color,dark:Color):DynamicShapeStyle=>({light,dark})
export const ink:Color="label"
export const muted:Color="secondaryLabel"
export const good=pair("#146B50","#78E3BE")
export const warning=pair("#A34412","#FFBA79")
export const rule=pair("#DCE4ED","#354150")
export const surface=pair("#FFFFFF","#1C2432")
export const soft=pair("#F2F6F6","#192627")
export const shape={type:"rect",cornerRadius:20,style:"continuous"} as const
export const insetShape={type:"rect",cornerRadius:14,style:"continuous"} as const
const blue=pair("#1366EA","#86BAFF")
const gauge=pair("#075D95","#84D6FF")
const instrumentBase=pair("#EDF3F9","#10151E")
export const instrumentGlow:DynamicShapeStyle={
  light:{colors:["#FFFFFF","#EDF3F9"],center:{x:0.47,y:0.36},startRadius:0,endRadius:310},
  dark:{colors:["#2B405B","#10151E"],center:{x:0.47,y:0.36},startRadius:0,endRadius:310},
}
const teal=pair("#047371","#70DFD6")
const ice=pair("#F3F6FA","#0F151F")
const mist=pair("#FFFFFF","#0A1213")
const heroBlue:DynamicShapeStyle={
  light:{colors:["#E1EBF8","#F0F6FE","#FFFFFF"],startPoint:"top",endPoint:"bottom"},
  dark:{colors:["#203754","#192638","#1C2432"],startPoint:"top",endPoint:"bottom"},
}
const heroSea:DynamicShapeStyle={
  light:{colors:["#E1F3F0","#ECF4F3","#F2F6F6"],startPoint:"topLeading",endPoint:"bottomTrailing"},
  dark:{colors:["#153F40","#173235","#192627"],startPoint:"top",endPoint:"bottom"},
}
const heroNight:DynamicShapeStyle={
  light:{colors:["#E0EEFE","#F9FCFF"],startPoint:"top",endPoint:"bottom"},
  dark:{colors:["#273C57","#1F2E43","#1B2534"],startPoint:"top",endPoint:"bottom"},
}
export function colorsFor(style:HomeStyle) {
  return {
    accent:style==="B"?gauge:style==="C"?teal:blue,
    background:style==="B"?instrumentBase:style==="C"?mist:ice,
  }
}

// 只延伸底色。导航、滚动、键盘和 GeometryReader 仍以容器的可用区域为准。
// 同时交给导航容器绘制，覆盖工具栏改到侧面之后留下的区域。
export function pageSurface(fill:DynamicShapeStyle) {
  return {
    background:<Rectangle fill={fill} ignoresSafeArea={{regions:"container",edges:"all"}}
      allowsHitTesting={false} accessibilityHidden/>,
    navigationContainerBackground:fill,
    toolbarBackground:{style:fill,bars:["navigationBar" as const]},
  }
}

export function useLook(style:HomeStyle=homeStyle()) {
  const {background,accent}=colorsFor(style)
  const page={...pageSurface(background),tint:accent}
  return {
    style,background,accent,ink,muted,good,warning,rule,shape,insetShape,
    panel:style==="C"?soft:surface,
    hero:style==="C"?heroSea:style==="B"?heroNight:heroBlue,
    page,
  }
}

export function Glyph({name}:{name:string}) {
  const ui=useLook()
  return <Image systemName={name} font={17} foregroundStyle={ui.accent}
    frame={{width:22,height:22}} accessibilityHidden/>
}
export function GroupTitle({title}:{title:string}) {
  return <Text font="subheadline" fontWeight="semibold" foregroundStyle={muted}>{title}</Text>
}
export function SectionSurface() {
  const ui=useLook()
  return <Rectangle fill={ui.hero}/>
}

// List 在贴到窗口边缘时会把分组底板延伸到侧栏。让它留在正文里，页面底色单独铺满。
const formWidth = 704
const groupInset = 12
// Scripting 也会将自定义组件的同名属性转换成视图修饰符。
// 页面配置通过一个独立字段传入，工具栏、弹层和生命周期只在原生节点上绑定。
type PageOptions = Pick<CommonViewProps,
  "navigationTitle" | "navigationBarTitleDisplayMode" | "toolbar" | "onAppear" | "onDisappear" |
  "onScrollGeometryChange" | "scrollDismissesKeyboard" | "sheet" | "tint" | "background" |
  "navigationContainerBackground" | "toolbarBackground">

export function FormList({children,pageProps}:Pick<ListProps,"children"> & {pageProps:PageOptions}) {
  const {scrollDismissesKeyboard,onScrollGeometryChange,...page}=pageProps
  return <VStack {...page} spacing={0} frame={{maxWidth:Infinity,maxHeight:Infinity,alignment:"top"}}
    padding={{horizontal:4}}>
    <List frame={{maxWidth:formWidth,maxHeight:Infinity}} listStyle="insetGroup" listSectionSpacing="compact"
      scrollContentBackground="hidden" contentMargins={{edges:"horizontal",insets:groupInset,placement:"scrollContent"}}
      scrollDismissesKeyboard={scrollDismissesKeyboard} onScrollGeometryChange={onScrollGeometryChange}>
      {children}
    </List>
  </VStack>
}

// 只有内嵌组件需要测量高度。这里收到的是内层列表宽度，不再扣除侧栏或页面外边距。
export function useFormLayout() {
  const [width,setWidth]=useState(382)
  return {
    rowWidth:Math.max(1,width-2*groupInset-28),
    props:{
      onScrollGeometryChange:{
        of:"containerSize" as const,
        onChanged:(_old:{width:number},size:{width:number})=>{
          if(Number.isFinite(size.width)&&size.width>0)setWidth(Math.min(formWidth,Math.floor(size.width)))
        },
      },
    },
  }
}
