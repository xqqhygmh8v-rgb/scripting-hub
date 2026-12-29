/** Actual Home Screen entry; never import the editor or whole artwork/palette library. */
import { Text, VStack, Widget } from "scripting"
import { DesktopWidget } from "./lib/widgetBody"
import { needsSystemBackground } from "./lib/appearanceBase"
import { loadWidgetSelection } from "./lib/widgetStyle"
import { loadGoals } from "./lib/goals"
import { loadWidgetData } from "./lib/widgetData"
import { loadSelectedRenderer } from "./lib/widgetRenderer"

async function main() {
  const policy={policy:"after" as const,date:new Date(Date.now()+30*60_000)}
  let view
  try {
    const selected=loadWidgetSelection()
    const small=Widget.family==="systemSmall"
    // Native Canvas styles never invoke the dynamic loader. Vector styles
    // load only an immutable family closure before Widget.present.
    const renderer=selected.style.badge==="vector"?await loadSelectedRenderer(selected.style.family):undefined
    const data=await loadWidgetData(!small||selected.style.smallTimeline)
    view=<DesktopWidget data={{ ...data, goals:loadGoals() }} selected={selected} medium={!small} painter={renderer?.painter} converter={renderer?.converter}
      clearBackground={needsSystemBackground(Widget)} caption={typeof Widget.parameter==="string"?Widget.parameter:""}/>
  }catch{
    // Never re-import the full editor after a missing/corrupt asset or an
    // unsupported dynamic loader. Show visible text rather than a blank card.
    view=<VStack padding={12} alignment="leading" spacing={5}>
      <Text font={16} bold>健身小组件 Studio</Text>
      <Text font={12} foregroundStyle="secondaryLabel">暂时无法加载当前款式，请打开 Studio 后刷新。</Text>
    </VStack>
  }
  Widget.present(view,policy)
}
main().catch(()=>console.log("FitnessWidgetStudio: widget host did not accept presentation"))