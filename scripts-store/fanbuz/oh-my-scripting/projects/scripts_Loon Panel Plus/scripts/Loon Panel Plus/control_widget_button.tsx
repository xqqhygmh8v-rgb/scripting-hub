import { ControlWidget, ControlWidgetButton } from "scripting"
import { TestNodeIntent } from "./app_intents"

ControlWidget.present(
  <ControlWidgetButton
    intent={TestNodeIntent({})}
    label={{ title: "Loon 测速当前节点", systemImage: "speedometer" }}
  />,
)
