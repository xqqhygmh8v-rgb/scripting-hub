import { Button, HStack, Image, List, Navigation, NavigationStack, Picker, Section, Spacer, Text, useState } from "scripting"
import { regionName, t } from "../i18n"
import { DEFAULT_REGIONS, Region, REGION_GROUPS, REGIONS } from "../regions"
import { loadSettings, saveSettings, Settings, withHome } from "../store"
import { ReferenceTag, RegionBadge } from "./components"

export function SettingsPage() {
  const dismiss = Navigation.useDismiss()
  const [settings, setSettings] = useState(loadSettings)
  const [query, setQuery] = useState("")

  const isSelected = (region: Region) => settings.regions.includes(region.code)
  const allSelected = REGIONS.every(isSelected)
  const term = query.trim().toLowerCase()
  const matches = (region: Region) => [region.code, region.currency, region.zh, region.en].some((text) => text.toLowerCase().includes(term))

  function update(next: Settings) {
    saveSettings(next)
    setSettings(next)
  }

  const setRegions = (codes: string[]) => update({ ...settings, regions: withHome(codes, settings.home) })

  function toggle(region: Region) {
    HapticFeedback.selection()
    setRegions(isSelected(region) ? settings.regions.filter((code) => code !== region.code) : [...settings.regions, region.code])
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={t.settingsTitle}
        navigationBarTitleDisplayMode="inline"
        searchable={{ value: query, onChanged: setQuery, prompt: t.regionPrompt, placement: "navigationBarDrawerAlwaysDisplay" }}
        toolbar={{ confirmationAction: <Button title={t.done} action={() => dismiss()} /> }}
      >
        {term ? null : (
          <>
            <Section footer={<Text>{t.homeNote}</Text>}>
              <Picker title={t.home} pickerStyle="navigationLink" value={settings.home} onChanged={(home: string) => update({ home, regions: withHome(settings.regions, home) })}>
                {REGIONS.map((region) => (
                  <Text key={region.code} tag={region.code}>
                    {regionName(region)}
                  </Text>
                ))}
              </Picker>
            </Section>
            <Section header={<Text>{t.compared}</Text>}>
              <HStack spacing={20}>
                <Text foregroundStyle="secondaryLabel" monospacedDigit>
                  {t.selected(settings.regions.length, REGIONS.length)}
                </Text>
                <Spacer />
                <Button title={t.restore} buttonStyle="borderless" action={() => setRegions(DEFAULT_REGIONS)} />
                <Button title={allSelected ? t.deselectAll : t.selectAll} buttonStyle="borderless" action={() => setRegions(allSelected ? [] : REGIONS.map((region) => region.code))} />
              </HStack>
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
      <Text>{regionName(region)}</Text>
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
