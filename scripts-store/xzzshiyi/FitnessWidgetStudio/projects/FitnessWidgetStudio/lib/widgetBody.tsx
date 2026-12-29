import { EnvironmentValuesReader, GeometryReader, Text, VStack } from "scripting"
import type { DisplayData } from "./goals"
import type { loadWidgetSelection } from "./widgetStyle"
import { paletteResolved } from "./appearanceBase"
import { CanvasFace } from "./canvasFace"
import { previewInk } from "./draw"
import { VectorFace } from "./vectorFace"
import { sceneFromPaint } from "./vectorScene"
import type { compileSvgCanvas } from "./svgCanvas"
import type { Painter } from "./vectorScene"

type Props = {
  data:DisplayData; selected:ReturnType<typeof loadWidgetSelection>; medium:boolean;
  clearBackground:boolean; caption:string; painter?:Painter; converter?:typeof compileSvgCanvas
}

// The palette and drawing math are shared verbatim with the full App gallery.
// Only the selected family painter is imported and only that selected index is run.
export function DesktopWidget({data,selected,medium,clearBackground,caption,painter,converter}:Props){
  return <EnvironmentValuesReader keys={["colorScheme","dynamicTypeSize","colorSchemeContrast","widgetRenderingMode"]}>
    {env=><GeometryReader>{({size})=>{
      try {
      const p=paletteResolved(selected,env.colorScheme,env.colorSchemeContrast==="increased"||env.widgetRenderingMode==="accented")
      if(painter){
        // These four U-family vector designs already use the identical
        // shared Canvas primitive path in App previews. The real Home Screen
        // U1 A/B verified it displays while native SVG does not.
        const pen=p.style.family==="U"?previewInk():undefined
        let scene=sceneFromPaint(painter,data,p,medium,caption,clearBackground,pen)
        if(!pen&&!converter)throw new Error("Missing selected Canvas converter")
        const plan=pen?undefined:converter!(scene.code)
        if(plan)scene={...scene,code:""} // no duplicate SVG retained with the Canvas command plan
        return VectorFace({data,p,medium,width:size.width,height:size.height,caption,clear:clearBackground,preview:false,scene,pen,layers:plan?.layers,pixelAligned:plan?.featureFlags.includes("crispEdges")})
      }
      return CanvasFace({data,p,medium,size,caption,clearBackground,preview:false,dynamicTypeSize:env.dynamicTypeSize})
      } catch {
        // Guard synchronous JS geometry/scene preparation. Native rendering
        // failures, process kills and OOM are not catchable here.
        return <VStack padding={8} spacing={4}>
          <Text font={16} bold>健身小组件 Studio</Text>
          <Text font={11} foregroundStyle="secondaryLabel">当前款式暂时无法绘制。</Text>
        </VStack>
      }
    }}</GeometryReader>}
  </EnvironmentValuesReader>
}