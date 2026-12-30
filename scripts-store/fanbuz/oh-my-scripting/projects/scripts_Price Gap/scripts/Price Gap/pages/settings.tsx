import { Button, HStack, Image, List, Navigation, NavigationStack, Picker, Script, Section, Spacer, Text, useState } from "scripting"
import { regionName, t } from "../i18n"
import { DEFAULT_REGIONS, Region, REGION_GROUPS, REGIONS } from "../regions"
import { loadSettings, saveSettings, Settings, withHome } from "../store"
import { ReferenceTag, RegionBadge } from "./components"

// Sheet is a view modifier with no standalone export to probe. Home Screen support
// identifies new hosts, while an embedded Home view already knows its host supports sheets.
export function hasHomeTabEvents(script: typeof Script): script is typeof Script & {
  onHomeTabEvent: (listener: (event: "selected" | "reselected" | "deselected") => void) => () => void
} {
  return "onHomeTabEvent" in script && typeof script.onHomeTabEvent === "function"
}

export const usesSettingsSheet = (isHome: boolean) => isHome || hasHomeTabEvents(Script)

export async function presentLegacySettings(onClose: () => void) {
  if (typeof Navigation.present !== "function") return
  try {
    await Navigation.present(<SettingsPage />)
  } catch {
    // The calling view may have closed while presentation was pending.
  }
  onClose()
}

export function SettingsPage({ onClose }: { onClose?: () => void }) {
  const dismiss = Navigation.useDismiss()
  const [settings, setSettings] = useState(loadSettings)
  const [query, setQuery] = useState("")

  const isSelected = (region: Region) => settings.regions.includes(region.code)
  const allSelected = REGIONS.every(isSelected)
  const term = query.trim().toLowerCase()
  const matches = (region: Region) => [region.code, region.currency, region.zh, region.en].some((text) => text.toLowerCase().includes(term))

  function update(edit: (current: Settings) => Settings) {
    setSettings(saveSettings(edit))
  }

  const setRegions = (codes: string[]) => update((current) => ({ ...current, regions: withHome(codes, current.home) }))

  function toggle(region: Region) {
    HapticFeedback.selection()
    update((current) => ({
      ...current,
      regions: withHome(
        current.regions.includes(region.code) ? current.regions.filter((code) => code !== region.code) : [...current.regions, region.code],
        current.home,
      ),
    }))
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={t.settingsTitle}
        navigationBarTitleDisplayMode="inline"
        onAppear={() => setSettings(loadSettings())}
        searchable={{ value: query, onChanged: setQuery, prompt: t.regionPrompt, placement: "navigationBarDrawerAlwaysDisplay" }}
        toolbar={{ confirmationAction: <Button title={t.done} action={onClose ?? (() => dismiss())} /> }}
      >
        {term ? null : (
          <>
            <Section footer={<Text>{t.homeNote}</Text>}>
              <Picker title={t.home} pickerStyle="navigationLink" value={settings.home} onChanged={(home: string) => update((current) => ({ ...current, home, regions: withHome(current.regions, home) }))}>
                {REGIONS.map((region) => (
                  <Text key={region.code} tag={region.code}>
                    {regionName(region)}
                  </Text>
                ))}
              </Picker>
            </Section>
            <Section header={<Text>{t.compared}</Text>} footer={<Text>{t.selected(settings.regions.length, REGIONS.length)}</Text>}>
              <Button title={t.restore} action={() => setRegions(DEFAULT_REGIONS)} />
              <Button title={allSelected ? t.deselectAll : t.selectAll} action={() => setRegions(allSelected ? [] : REGIONS.map((region) => region.code))} />
            </Section>
          </>
        )}
        {REGION_GROUPS.map((group) => {
          const regions = REGIONS.filter((region) => region.group === group)
          const visible = term ? regions.filter(matches) : regions
          if (!visible.length) return null
          return (
            <Section key={group} header={<Text>{`${t.groups[group]} · ${regions.filter(isSelected).length}/${regions.length}`}</Text>}>
              {visible.map((region) => (
                <RegionRow key={region.code} region={region} isHome={region.code === settings.home} isSelected={isSelected(region)} onToggle={() => toggle(region)} />
              ))}
            </Section>
          )
        })}
      </List>
    </NavigationStack>
  )
}

function RegionRow({ region, isHome, isSelected, onToggle }: { region: Region; isHome: boolean; isSelected: boolean; onToggle: () => void }) {
  const content = (
    <HStack spacing={10} contentShape="rect" accessibilityElement="combine">
      <RegionBadge region={region} isHome={isHome} />
      <Text fixedSize={{ horizontal: false, vertical: true }}>{regionName(region)}</Text>
      <Spacer />
      {isHome ? <ReferenceTag /> : null}
      <Text foregroundStyle="secondaryLabel">{region.currency}</Text>
      <Image
        systemName={isHome ? "lock.fill" : "checkmark"}
        fontWeight="semibold"
        foregroundStyle={isHome ? "tertiaryLabel" : "accentColor"}
        frame={{ width: 20 }}
        opacity={isSelected ? 1 : 0}
        accessibilityHidden
      />
    </HStack>
  )
  if (isHome) {
    return (
      <HStack accessibilityElement="combine" accessibilityAddTraits="isSelected" accessibilityHint={t.alwaysCompared}>
        {content}
      </HStack>
    )
  }
  return (
    <Button buttonStyle="plain" action={onToggle} accessibilityAddTraits={isSelected ? "isSelected" : undefined}>
      {content}
    </Button>
  )
}
