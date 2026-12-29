import { EnvironmentValuesReader, GeometryReader } from "scripting"
import type { DisplayData } from "./goals"
import { palette } from "./appearance"
import type { Tone } from "./appearance"
import type { Settings } from "./settings"
import { CanvasFace } from "./canvasFace"
import type { FaceProps } from "./canvasFace"
import { VectorView } from "./vectorView"

type WidgetProps = { data:DisplayData, settings:Settings, clearBackground?:boolean, caption?:string, previewScheme?:Tone }

export function WidgetFace(props:FaceProps) {
  const { data,p,medium,size,caption,clearBackground,preview }=props
  if(p.style.badge==="vector"){
    return <VectorView data={data} p={p} medium={medium}
      width={size.width} height={size.height} caption={caption}
      clear={clearBackground} preview={preview} />
  }
  return CanvasFace(props)
}
function WidgetBody({ data, settings, medium, clearBackground, caption, previewScheme }: WidgetProps & { medium: boolean }) {
  return (
    <EnvironmentValuesReader keys={["colorScheme", "dynamicTypeSize", "colorSchemeContrast", "widgetRenderingMode"]}>
      {env => (
        <GeometryReader>
          {({ size }) => {
            const strong = env.colorSchemeContrast === "increased" || env.widgetRenderingMode === "accented"
            const p = palette(settings, previewScheme ?? env.colorScheme, strong)
            return <WidgetFace p={p} data={data} size={size} caption={caption} medium={medium}
              dynamicTypeSize={env.dynamicTypeSize} clearBackground={clearBackground} preview={previewScheme != null} />
          }}
        </GeometryReader>
      )}
    </EnvironmentValuesReader>
  )
}

export function FitnessWidget(props: WidgetProps) {
  return <WidgetBody {...props} medium={true} />
}

export function FitnessSmallWidget(props: WidgetProps) {
  return <WidgetBody {...props} medium={false} />
}
