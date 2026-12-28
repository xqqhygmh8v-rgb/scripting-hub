import { GeometryReader, ScrollView, VStack, type VirtualNode } from "scripting"
import type { YoursPalette } from "./theme"

// Measure inside the tab or subpage, before extending the scroll viewport.
// Only the first and last items need clearance, not the scrolling surface.
export function PageScroll({ palette, children }: { palette: YoursPalette; children: VirtualNode }) {
  return (
    <GeometryReader>
      {({ safeAreaInsets }) => (
        <ScrollView
          tint={palette.accent}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background={palette.bg}
          ignoresSafeArea={{ regions: "container", edges: "vertical" }}
        >
          <VStack spacing={0} padding={{ top: safeAreaInsets.top, bottom: safeAreaInsets.bottom }}>
            {children}
          </VStack>
        </ScrollView>
      )}
    </GeometryReader>
  )
}
