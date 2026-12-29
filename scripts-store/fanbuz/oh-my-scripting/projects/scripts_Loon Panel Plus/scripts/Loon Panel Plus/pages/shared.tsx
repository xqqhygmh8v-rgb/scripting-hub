import { VStack } from "scripting"
import { cachedActivity, sampleActivity } from "../activity"
import { LoonData, sampleLoon } from "../loon"
import { PlanView, samplePlans } from "../plans"
import { Family, Look, Prefs, WIDGET_SIZE } from "../settings"
import { renderWidget, WidgetKind } from "../widgets/registry"

export type AppState = {
  loon: LoonData | null
  loonErr: string
  plans: PlanView[]
  prefs: Prefs
  look: Look
  busy: boolean
  toast: string
  notify: (message: string) => void
  clearToast: () => void
  reload: (options?: { group?: string; probe?: boolean; syncPlans?: boolean }) => Promise<void>
  updatePrefs: (patch: Partial<Prefs>) => void
  updateLook: (patch: Partial<Look>) => void
  refreshPlans: () => void
  switchMode: (mode: number) => Promise<void>
  switchMember: (group: string, node: string) => Promise<void>
  test: (node: string) => Promise<void>
  closeButton: any
}

export const toastOf = ({ toast, clearToast }: AppState) => ({
  isPresented: Boolean(toast),
  onChanged: (isPresented: boolean) => {
    if (!isPresented) clearToast()
  },
  message: toast,
})

// Real requests only once there are some.
const previewActivity = () => {
  const activity = cachedActivity()
  return activity?.hits.length ? activity : sampleActivity()
}

/** The real widget, with made-up data until there is some. */
export function Preview({ app, kind, family }: { app: AppState; kind: WidgetKind; family: Family }) {
  return (
    <VStack frame={WIDGET_SIZE[family]} accessibilityHidden>
      {renderWidget(kind, family, {
        inApp: true,
        loon: app.loon ?? sampleLoon(),
        loonErr: "",
        activity: previewActivity(),
        plans: app.plans.length ? app.plans : samplePlans(),
        look: app.look,
        prefs: app.prefs,
        note: null,
      })}
    </VStack>
  )
}
