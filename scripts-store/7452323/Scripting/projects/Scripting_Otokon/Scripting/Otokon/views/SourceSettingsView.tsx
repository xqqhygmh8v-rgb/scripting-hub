// ============================================================
// SourceSettingsView — 对齐官方 Aidoku SourceSettingsView / SettingView
// 所有源均可进入：源信息头部 + 全部设置类型 + 登录（basic/web/oauth）
// + 清除源缓存 + 重置设置
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  Menu,
  Navigation,
  NavigationLink,
  NavigationStack,
  ScrollView,
  Section,
  SecureField,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  WebView,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "scripting"
import { StorageManager } from "../storage/StorageManager"
import { SourceManager } from "../sources/SourceManager"
import { getOrCreateWasmSource } from "../sources/wasmSource"
import { installedSourceIconPath } from "../sources/sourcePackage"
import {
  SourceSettingItem,
  buildSettingValueLookup,
  buildSourceInitialDefaults,
  combineSourceSettings,
  decodePostcardString,
  decodeSettingValue,
  defaultSettingRaw,
  encodePostcardString,
  encodePostcardStringArray,
  encodeSettingValue,
  evaluateRequires,
  getSourceDefaultsRaw,
  languageDisplayName,
  notifySourceSettingsChanged,
  readSourceMeta,
  removeSourceDefaultKeys,
  resetSourceDefaults,
  saveSourceDefaultsRaw,
  setSourceDefaultRaw,
  settingKindOf,
  subscribeSourceSettingsChanged,
} from "../utils/sourceSettings"
import { clearCachedHome } from "../utils/homeCache"
import { clearDiskImageCache } from "../utils/imageLoader"
import { RemoteImage } from "../utils/RemoteImage"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"

function queryParamOf(url: string, name: string): string {
  const qIndex = url.indexOf("?")
  if (qIndex < 0) return ""
  let query = url.slice(qIndex + 1)
  const hash = query.indexOf("#")
  if (hash >= 0) query = query.slice(0, hash)
  for (const part of query.split("&")) {
    if (!part) continue
    const idx = part.indexOf("=")
    const k = idx >= 0 ? part.slice(0, idx) : part
    const v = idx >= 0 ? part.slice(idx + 1) : ""
    try {
      const key = decodeURIComponent(k.replace(/\+/g, " "))
      if (key === name) return decodeURIComponent(v.replace(/\+/g, " "))
    } catch {
      // ignore malformed query part
    }
  }
  return ""
}

function appendQueryParams(url: string, params: [string, string][]): string {
  const hashIndex = url.indexOf("#")
  const base = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : ""
  const sep = base.includes("?") ? "&" : "?"
  const query = params
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&")
  return base + sep + query + hash
}

function randomCodeVerifier(length: number = 128): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~"
  let out = ""
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return out
}

function decodeStoredString(raw?: string): string {
  if (!raw) return ""
  try {
    return decodePostcardString(raw)
  } catch {
    return ""
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(() => resolve(), ms))
}

function mapKeyboardType(raw?: number): any {
  switch (raw) {
    case 3:
      return "URL"
    case 4:
      return "numberPad"
    case 5:
      return "phonePad"
    case 6:
      return "namePhonePad"
    case 7:
      return "emailAddress"
    case 8:
      return "decimalPad"
    case 10:
      return "webSearch"
    default:
      return "default"
  }
}

function mapAutocapitalization(raw?: number): any {
  switch (raw) {
    case 0:
      return "never"
    case 1:
      return "words"
    case 2:
      return "sentences"
    case 3:
      return "characters"
    default:
      return "never"
  }
}

function MenuRow({
  title,
  desc,
  valueLabel,
  options,
  selectedLabel,
  onSelect,
  disabled,
  authToOpen,
}: {
  title: string
  desc?: string
  valueLabel: string
  options: { value: string; label: string }[]
  selectedLabel?: string
  onSelect: (value: string) => void
  disabled?: boolean
  authToOpen?: boolean
}) {
  const [unlocked, setUnlocked] = useState(!authToOpen)

  const row = (
    <HStack
      spacing={8}
      alignment="center"
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      contentShape="rect"
    >
      <VStack alignment="leading" spacing={2}>
        <Text foregroundStyle="label">{title}</Text>
        {desc ? (
          <Text font="caption" foregroundStyle="secondaryLabel">{desc}</Text>
        ) : undefined}
      </VStack>
      <Spacer />
      <Text foregroundStyle="secondaryLabel" lineLimit={1}>{valueLabel}</Text>
      {!disabled ? (
        <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="tertiaryLabel" />
      ) : undefined}
    </HStack>
  )

  if (disabled) {
    return <HStack opacity={0.5} frame={{ maxWidth: "infinity", alignment: "leading" }}>{row}</HStack>
  }
  if (!unlocked) {
    return (
      <Button
        buttonStyle="plain"
        action={() => {
          void LocalAuth.authenticate("验证身份以更改此设置").then((ok) => {
            if (ok) setUnlocked(true)
          })
        }}
      >
        <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
          <VStack alignment="leading" spacing={2}>
            <Text foregroundStyle="label">{title}</Text>
            {desc ? (
              <Text font="caption" foregroundStyle="secondaryLabel">{desc}</Text>
            ) : undefined}
          </VStack>
          <Spacer />
          <Text foregroundStyle="secondaryLabel" lineLimit={1}>{valueLabel}</Text>
          <Image systemName="lock.fill" font={12} foregroundStyle="tertiaryLabel" />
        </HStack>
      </Button>
    )
  }

  return (
    <Menu label={row}>
      {options.map((opt) => (
        <Button
          key={opt.value}
          title={opt.label + (selectedLabel === opt.label ? " ✓" : "")}
          action={() => onSelect(opt.value)}
        />
      ))}
    </Menu>
  )
}

function SegmentRow({
  title,
  options,
  selected,
  onSelect,
  disabled,
}: {
  title: string
  options: string[]
  selected: number
  onSelect: (index: number) => void
  disabled?: boolean
}) {
  return (
    <VStack alignment="leading" spacing={6} padding={{ vertical: 4 }} opacity={disabled ? 0.5 : 1}>
      {title ? <Text foregroundStyle="label">{title}</Text> : undefined}
      <ScrollView axes="horizontal">
        <HStack spacing={8} padding={{ vertical: 2 }}>
          {options.map((opt, idx) => {
            const active = idx === selected
            return (
              <Button
                key={`${opt}-${idx}`}
                buttonStyle="plain"
                disabled={disabled}
                action={() => onSelect(idx)}
              >
                <Text
                  font="subheadline"
                  fontWeight={active ? "semibold" : "regular"}
                  foregroundStyle={active ? "white" : "label"}
                  padding={{ horizontal: 12, vertical: 6 }}
                  background={active ? ACCENT : "rgba(118,118,128,0.16)"}
                  clipShape={{ type: "capsule", style: "continuous" }}
                >
                  {opt}
                </Text>
              </Button>
            )
          })}
        </HStack>
      </ScrollView>
    </VStack>
  )
}

function TextSettingRow({
  title,
  value,
  placeholder,
  secure,
  disabled,
  keyboardType,
  autocorrectionDisabled,
  autocapitalizationType,
  onChange,
}: {
  title: string
  value: string
  placeholder?: string
  secure?: boolean
  disabled?: boolean
  keyboardType?: number
  autocorrectionDisabled?: boolean
  autocapitalizationType?: number
  onChange: (value: string) => void
}) {
  const [draft, setDraft] = useState(value || "")
  useEffect(() => {
    setDraft(value || "")
  }, [value])

  if (disabled) {
    return (
      <HStack spacing={8} padding={{ vertical: 4 }} opacity={0.5}>
        <Text foregroundStyle="label" lineLimit={1}>{title}</Text>
        <Spacer />
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
          {secure ? "••••••" : value}
        </Text>
      </HStack>
    )
  }

  const commit = (v: string) => {
    setDraft(v)
    onChange(v)
  }

  if (secure) {
    return (
      <SecureField
        title={title}
        prompt={placeholder || ""}
        value={draft}
        onChanged={commit}
      />
    )
  }

  return (
    <TextField
      title={title}
      prompt={placeholder || ""}
      value={draft}
      onChanged={commit}
      autocorrectionDisabled={autocorrectionDisabled === true}
      textInputAutocapitalization={mapAutocapitalization(autocapitalizationType)}
      keyboardType={mapKeyboardType(keyboardType)}
    />
  )
}

function StepperRow({
  title,
  subtitle,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  title: string
  subtitle?: string
  value: number
  min: number
  max: number
  step: number
  disabled?: boolean
  onChange: (value: number) => void
}) {
  return (
    <HStack spacing={10} alignment="center" padding={{ vertical: 2 }} opacity={disabled ? 0.5 : 1}>
      <VStack alignment="leading" spacing={2}>
        <Text foregroundStyle="label">{title}</Text>
        {subtitle ? (
          <Text font="caption" foregroundStyle="secondaryLabel">{subtitle}</Text>
        ) : undefined}
      </VStack>
      <Spacer />
      <Button
        title="−"
        buttonStyle="bordered"
        disabled={disabled || value <= min}
        action={() => onChange(Math.max(min, value - step))}
      />
      <Text font="body" frame={{ width: 48, alignment: "center" }}>
        {String(Math.round(value * 100) / 100)}
      </Text>
      <Button
        title="+"
        buttonStyle="bordered"
        disabled={disabled || value >= max}
        action={() => onChange(Math.min(max, value + step))}
      />
    </HStack>
  )
}

function MultiSelectRow({
  title,
  values,
  titles,
  included,
  disabled,
  authToOpen,
  onChange,
}: {
  title: string
  values: string[]
  titles?: string[]
  included: string[]
  disabled?: boolean
  authToOpen?: boolean
  onChange: (next: string[]) => void
}) {
  const [unlocked, setUnlocked] = useState(!authToOpen)
  const labelOf = (v: string) => {
    const idx = values.indexOf(v)
    return idx >= 0 && titles && titles.length === values.length ? titles[idx] : v
  }
  const summary = included.length > 0 ? included.map(labelOf).join("、") : "未选择"

  if (disabled) {
    return (
      <HStack spacing={8} padding={{ vertical: 4 }} opacity={0.5}>
        <Text foregroundStyle="label">{title}</Text>
        <Spacer />
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{summary}</Text>
      </HStack>
    )
  }
  if (!unlocked) {
    return (
      <Button
        buttonStyle="plain"
        action={() => {
          void LocalAuth.authenticate("验证身份以更改此设置").then((ok) => {
            if (ok) setUnlocked(true)
          })
        }}
      >
        <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
          <Text foregroundStyle="label">{title}</Text>
          <Spacer />
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{summary}</Text>
          <Image systemName="lock.fill" font={12} foregroundStyle="tertiaryLabel" />
        </HStack>
      </Button>
    )
  }

  return (
    <VStack alignment="leading" spacing={6} padding={{ vertical: 4 }}>
      <Text font="body">{title}</Text>
      <ScrollView axes="horizontal">
        <HStack spacing={8} padding={{ vertical: 2 }}>
          {values.map((opt, idx) => {
            const active = included.includes(opt)
            const label = titles && titles.length === values.length ? titles[idx] : opt
            return (
              <Button
                key={`${opt}-${idx}`}
                buttonStyle="plain"
                action={() => {
                  const next = active ? included.filter((v) => v !== opt) : [...included, opt]
                  onChange(next)
                }}
              >
                <Text
                  font="caption"
                  fontWeight={active ? "semibold" : "regular"}
                  foregroundStyle={active ? "white" : "label"}
                  padding={{ horizontal: 10, vertical: 5 }}
                  background={active ? ACCENT : "rgba(118,118,128,0.16)"}
                  clipShape={{ type: "capsule", style: "continuous" }}
                >
                  {label}
                </Text>
              </Button>
            )
          })}
        </HStack>
      </ScrollView>
    </VStack>
  )
}

function EditableListRow({
  title,
  placeholder,
  entries,
  disabled,
  onChange,
}: {
  title: string
  placeholder?: string
  entries: string[]
  disabled?: boolean
  onChange: (next: string[]) => void
}) {
  const [draft, setDraft] = useState("")

  return (
    <VStack alignment="leading" spacing={6} padding={{ vertical: 4 }} opacity={disabled ? 0.5 : 1}>
      <Text font="body">{title}</Text>
      {entries.length === 0 ? (
        <Text font="caption" foregroundStyle="secondaryLabel">暂无项目</Text>
      ) : (
        entries.map((entry, idx) => (
          <HStack key={`${entry}-${idx}`} spacing={8} alignment="center">
            <Text font="footnote" lineLimit={1}>{entry}</Text>
            <Spacer />
            {!disabled ? (
              <Button
                buttonStyle="plain"
                action={() => onChange(entries.filter((_, i) => i !== idx))}
                accessibilityLabel="删除"
              >
                <Image systemName="minus.circle" font={16} foregroundStyle="systemRed" />
              </Button>
            ) : undefined}
          </HStack>
        ))
      )}
      {!disabled ? (
        <HStack spacing={8} alignment="center">
          <TextField
            title={placeholder || "添加项目"}
            value={draft}
            onChanged={setDraft}
            autocorrectionDisabled
          />
          <Button
            title="添加"
            buttonStyle="bordered"
            action={() => {
              const text = draft.trim()
              if (!text) return
              onChange([...entries, text])
              setDraft("")
            }}
          />
        </HStack>
      ) : undefined}
    </VStack>
  )
}

function PageSettingRow({
  sourceId,
  item,
  disabled,
}: {
  sourceId: string
  item: SourceSettingItem
  disabled?: boolean
}) {
  const [unlocked, setUnlocked] = useState(!item.authToOpen)
  const title = item.title || item.key || "设置"

  const icon = item.icon?.type === "system" && item.icon.name ? (
    <Image systemName={item.icon.name} font={16} foregroundStyle={ACCENT} />
  ) : undefined

  const label = (
    <HStack
      spacing={10}
      alignment="center"
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      contentShape="rect"
      padding={{ vertical: 4 }}
    >
      {icon}
      <VStack alignment="leading" spacing={2}>
        <Text foregroundStyle="label">{title}</Text>
        {item.info ? (
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={2}>{item.info}</Text>
        ) : undefined}
      </VStack>
      <Spacer />
      {disabled ? undefined : (
        <Image systemName="chevron.right" font={13} foregroundStyle="tertiaryLabel" />
      )}
    </HStack>
  )

  if (disabled) {
    return <HStack opacity={0.5}>{label}</HStack>
  }
  if (!unlocked) {
    return (
      <Button
        buttonStyle="plain"
        action={() => {
          void LocalAuth.authenticate("验证身份以打开此页面").then((ok) => {
            if (ok) setUnlocked(true)
          })
        }}
      >
        <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
          {icon}
          <VStack alignment="leading" spacing={2}>
            <Text foregroundStyle="label">{title}</Text>
            {item.info ? (
              <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={2}>{item.info}</Text>
            ) : undefined}
          </VStack>
          <Spacer />
          <Image systemName="lock.fill" font={12} foregroundStyle="tertiaryLabel" />
        </HStack>
      </Button>
    )
  }
  return (
    <NavigationLink destination={<SourceSettingsView sourceId={sourceId} pageItem={item} />}>
      {label}
    </NavigationLink>
  )
}

function SelectSettingPage({
  title,
  values,
  titles,
  selected,
  onSelect,
}: {
  title: string
  values: string[]
  titles?: string[]
  selected: string
  onSelect: (value: string) => void
}) {
  const [current, setCurrent] = useState(selected)
  useEffect(() => {
    setCurrent(selected)
  }, [selected])
  return (
    <List
      navigationTitle={title}
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section>
        {values.map((v, idx) => {
          const label = titles && titles.length === values.length ? titles[idx] : v
          return (
            <Button
              key={`${v}-${idx}`}
              buttonStyle="plain"
              action={() => {
                setCurrent(v)
                onSelect(v)
              }}
            >
              <HStack
                spacing={8}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                contentShape="rect"
                padding={{ vertical: 4 }}
              >
                <Text foregroundStyle="label">{label || v}</Text>
                <Spacer />
                {current === v ? (
                  <Image systemName="checkmark" font={14} foregroundStyle={ACCENT} />
                ) : undefined}
              </HStack>
            </Button>
          )
        })}
      </Section>
    </List>
  )
}

function SelectSettingRow({
  title,
  values,
  titles,
  selected,
  disabled,
  authToOpen,
  onSelect,
}: {
  title: string
  values: string[]
  titles?: string[]
  selected: string
  disabled?: boolean
  authToOpen?: boolean
  onSelect: (value: string) => void
}) {
  const [unlocked, setUnlocked] = useState(!authToOpen)
  const idx = values.indexOf(selected)
  const label = idx >= 0 && titles && titles.length === values.length ? titles[idx] : selected

  if (disabled) {
    return (
      <HStack spacing={8} padding={{ vertical: 4 }} opacity={0.5}>
        <Text foregroundStyle="label" lineLimit={1}>{title}</Text>
        <Spacer />
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{label}</Text>
      </HStack>
    )
  }
  if (!unlocked) {
    return (
      <Button
        buttonStyle="plain"
        action={() => {
          void LocalAuth.authenticate("授权以打开。").then((ok) => {
            if (ok) setUnlocked(true)
          })
        }}
      >
        <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
          <Text foregroundStyle="label">{title}</Text>
          <Spacer />
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{label}</Text>
          <Image systemName="lock.fill" font={12} foregroundStyle="tertiaryLabel" />
        </HStack>
      </Button>
    )
  }
  return (
    <NavigationLink
      destination={
        <SelectSettingPage
          title={title}
          values={values}
          titles={titles}
          selected={selected}
          onSelect={onSelect}
        />
      }
    >
      <HStack
        spacing={8}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        contentShape="rect"
        padding={{ vertical: 4 }}
      >
        <Text foregroundStyle="label" lineLimit={1}>{title}</Text>
        <Spacer />
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{label}</Text>
        <Image systemName="chevron.right" font={13} foregroundStyle="tertiaryLabel" />
      </HStack>
    </NavigationLink>
  )
}

function MultiSelectSettingPage({
  title,
  values,
  titles,
  included,
  onChange,
}: {
  title: string
  values: string[]
  titles?: string[]
  included: string[]
  onChange: (next: string[]) => void
}) {
  const [current, setCurrent] = useState<string[]>(included)
  useEffect(() => {
    setCurrent(included)
  }, [included])
  return (
    <List
      navigationTitle={title}
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section>
        {values.map((v, idx) => {
          const label = titles && titles.length === values.length ? titles[idx] : v
          const active = current.includes(v)
          return (
            <Button
              key={`${v}-${idx}`}
              buttonStyle="plain"
              action={() => {
                const next = active ? current.filter((x) => x !== v) : [...current, v]
                setCurrent(next)
                onChange(next)
              }}
            >
              <HStack
                spacing={8}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                contentShape="rect"
                padding={{ vertical: 4 }}
              >
                <Text foregroundStyle="label">{label || v}</Text>
                <Spacer />
                {active ? (
                  <Image systemName="checkmark" font={14} foregroundStyle={ACCENT} />
                ) : undefined}
              </HStack>
            </Button>
          )
        })}
      </Section>
    </List>
  )
}

function MultiSelectSettingRow({
  title,
  values,
  titles,
  included,
  disabled,
  authToOpen,
  onChange,
}: {
  title: string
  values: string[]
  titles?: string[]
  included: string[]
  disabled?: boolean
  authToOpen?: boolean
  onChange: (next: string[]) => void
}) {
  const [unlocked, setUnlocked] = useState(!authToOpen)
  const labelOf = (v: string) => {
    const idx = values.indexOf(v)
    return idx >= 0 && titles && titles.length === values.length ? titles[idx] : v
  }
  const summary = included.length > 0 ? included.map(labelOf).join("、") : "未选择"

  if (disabled) {
    return (
      <HStack spacing={8} padding={{ vertical: 4 }} opacity={0.5}>
        <Text foregroundStyle="label" lineLimit={1}>{title}</Text>
        <Spacer />
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{summary}</Text>
      </HStack>
    )
  }
  if (!unlocked) {
    return (
      <Button
        buttonStyle="plain"
        action={() => {
          void LocalAuth.authenticate("授权以打开。").then((ok) => {
            if (ok) setUnlocked(true)
          })
        }}
      >
        <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
          <Text foregroundStyle="label">{title}</Text>
          <Spacer />
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{summary}</Text>
          <Image systemName="lock.fill" font={12} foregroundStyle="tertiaryLabel" />
        </HStack>
      </Button>
    )
  }
  return (
    <NavigationLink
      destination={
        <MultiSelectSettingPage
          title={title}
          values={values}
          titles={titles}
          included={included}
          onChange={onChange}
        />
      }
    >
      <HStack
        spacing={8}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        contentShape="rect"
        padding={{ vertical: 4 }}
      >
        <Text foregroundStyle="label" lineLimit={1}>{title}</Text>
        <Spacer />
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{summary}</Text>
        <Image systemName="chevron.right" font={13} foregroundStyle="tertiaryLabel" />
      </HStack>
    </NavigationLink>
  )
}

function EditableListPage({
  title,
  placeholder,
  entries,
  onChange,
}: {
  title: string
  placeholder?: string
  entries: string[]
  onChange: (next: string[]) => void
}) {
  const [current, setCurrent] = useState<string[]>(entries)
  const [draft, setDraft] = useState("")
  useEffect(() => {
    setCurrent(entries)
  }, [entries])
  const update = (next: string[]) => {
    setCurrent(next)
    onChange(next)
  }
  return (
    <List
      navigationTitle={title}
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section>
        {current.length === 0 ? (
          <Text font="caption" foregroundStyle="secondaryLabel">暂无项目</Text>
        ) : (
          current.map((entry, idx) => (
            <HStack key={`${entry}-${idx}`} spacing={8} alignment="center" padding={{ vertical: 4 }}>
              <Text font="body" lineLimit={1}>{entry}</Text>
              <Spacer />
              <Button
                buttonStyle="plain"
                action={() => update(current.filter((_, i) => i !== idx))}
                accessibilityLabel="删除"
              >
                <Image systemName="minus.circle" font={16} foregroundStyle="systemRed" />
              </Button>
            </HStack>
          ))
        )}
      </Section>
      <Section>
        <HStack spacing={8} alignment="center">
          <TextField
            title={placeholder || "添加项目"}
            value={draft}
            onChanged={setDraft}
            autocorrectionDisabled
          />
          <Button
            title="添加"
            buttonStyle="bordered"
            action={() => {
              const text = draft.trim()
              if (!text) return
              update([...current, text])
              setDraft("")
            }}
          />
        </HStack>
      </Section>
    </List>
  )
}

function EditableListSettingRow({
  title,
  placeholder,
  entries,
  disabled,
  onChange,
}: {
  title: string
  placeholder?: string
  entries: string[]
  disabled?: boolean
  onChange: (next: string[]) => void
}) {
  if (disabled) {
    return (
      <HStack spacing={8} padding={{ vertical: 4 }} opacity={0.5}>
        <Text foregroundStyle="label">{title}</Text>
        <Spacer />
      </HStack>
    )
  }
  return (
    <NavigationLink
      destination={
        <EditableListPage
          title={title}
          placeholder={placeholder}
          entries={entries}
          onChange={onChange}
        />
      }
    >
      <HStack
        spacing={8}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        contentShape="rect"
        padding={{ vertical: 4 }}
      >
        <Text foregroundStyle="label">{title}</Text>
        <Spacer />
        <Image systemName="chevron.right" font={13} foregroundStyle="tertiaryLabel" />
      </HStack>
    </NavigationLink>
  )
}

function WebLoginModal({
  controller,
  title,
  dismissRef,
}: {
  controller: any
  title: string
  dismissRef: { current: null | (() => void) }
}) {
  const dismiss = Navigation.useDismiss()
  useEffect(() => {
    dismissRef.current = dismiss
    return () => {
      dismissRef.current = null
    }
  }, [dismiss])

  return (
    <NavigationStack>
      <VStack
        spacing={0}
        navigationTitle={title}
        navigationBarTitleDisplayMode="inline"
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        toolbar={{
          topBarLeading: (
            <Button buttonStyle="plain" action={dismiss}>
              <Text font="body">关闭</Text>
            </Button>
          ),
          topBarTrailing: (
            <HStack spacing={16} alignment="center">
              <Button
                buttonStyle="plain"
                action={() => controller.reload?.()}
                accessibilityLabel="刷新"
              >
                <Image systemName="arrow.clockwise" font={17} foregroundStyle="label" />
              </Button>
              <Button buttonStyle="plain" action={dismiss}>
                <Text font="body" fontWeight="semibold">完成</Text>
              </Button>
            </HStack>
          ),
        }}
      >
        <WebView controller={controller} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} />
      </VStack>
    </NavigationStack>
  )
}

export function SourceSettingsView({ sourceId, pageItem }: { sourceId: string; pageItem?: SourceSettingItem }) {
  const meta = useMemo(() => readSourceMeta(sourceId), [sourceId])
  const ext = useMemo(() => StorageManager.getExternalSources().find((s) => s.id === sourceId), [sourceId])
  const managerSource: any = SourceManager.shared.getSource(sourceId)
  const isLocal = sourceId === "local"
  const isSubPage = !!pageItem
  const sourceName = meta?.name || ext?.name || managerSource?.name || (isLocal ? "本地漫画" : sourceId)
  const sourceVersion = meta?.version ?? ext?.version ?? managerSource?.version ?? 1
  const languages = useMemo(() => {
    if (meta?.languages && meta.languages.length > 0) return meta.languages
    if (managerSource?.lang) return [String(managerSource.lang)]
    return []
  }, [meta, managerSource])
  const contentRating = meta?.contentRating ?? ext?.contentRating ?? 0
  const iconUrl = useMemo(() => {
    if (!isLocal) {
      try {
        const p = installedSourceIconPath(sourceId)
        if (p && FileManager.existsSync(p)) return p
      } catch {
        // ignore
      }
    }
    return ext?.iconURL || ""
  }, [sourceId, isLocal, ext])

  const [items, setItems] = useState<SourceSettingItem[]>(() =>
    pageItem ? pageItem.items || [] : combineSourceSettings(sourceId),
  )
  const [defaultsMap, setDefaultsMap] = useState<Record<string, string>>(() => getSourceDefaultsRaw(sourceId))
  const [loginOpenKey, setLoginOpenKey] = useState<string | null>(null)
  const [loginUsername, setLoginUsername] = useState("")
  const [loginPassword, setLoginPassword] = useState("")
  const [busyKey, setBusyKey] = useState("")
  const [status, setStatus] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const timersRef = useRef<Record<string, any>>({})

  async function ensureSource(): Promise<any> {
    let src: any = SourceManager.shared.getSource(sourceId)
    if (src && typeof src.getSourceSettings === "function") return src
    const e = StorageManager.getExternalSources().find((s) => s.id === sourceId)
    if (!e) return src || null
    try {
      return await getOrCreateWasmSource(e)
    } catch {
      return src || null
    }
  }

  async function loadDynamicSettings() {
    if (isSubPage) return
    try {
      const src = await ensureSource()
      if (!src || typeof src.getSourceSettings !== "function") return
      const dyn = await src.getSourceSettings()
      const combined = combineSourceSettings(sourceId, Array.isArray(dyn) ? (dyn as SourceSettingItem[]) : null)
      setItems(combined)
      try {
        const current = getSourceDefaultsRaw(sourceId)
        const initial = buildSourceInitialDefaults(sourceId, combined)
        const missing: Record<string, string> = {}
        for (const k of Object.keys(initial)) {
          if (current[k] == null && initial[k]) missing[k] = initial[k]
        }
        if (Object.keys(missing).length > 0 && src && typeof src.setRuntimeDefaults === "function") {
          void src.setRuntimeDefaults(missing).catch(() => {})
        }
      } catch {
        // ignore default registration failures
      }
    } catch {
      // 动态设置不可用时保留静态设置
    }
  }

  useEffect(() => {
    void loadDynamicSettings()
    return () => {
      const timers = timersRef.current
      for (const k of Object.keys(timers)) clearTimeout(timers[k])
      timersRef.current = {}
    }
  }, [sourceId])

  useEffect(() => {
    return subscribeSourceSettingsChanged((id) => {
      if (id === sourceId) setDefaultsMap(getSourceDefaultsRaw(sourceId))
    })
  }, [sourceId])

  async function mergeRuntimeDefaults(src: any): Promise<void> {
    if (!src || typeof src.exportRuntimeDefaults !== "function") return
    try {
      const exported = await src.exportRuntimeDefaults()
      if (!exported || typeof exported !== "object") return
      const map = getSourceDefaultsRaw(sourceId)
      let changed = false
      for (const k of Object.keys(exported)) {
        const v = exported[k]
        if (typeof v === "string" && v && map[k] !== v) {
          map[k] = v
          changed = true
        }
      }
      if (changed) {
        saveSourceDefaultsRaw(sourceId, map)
        setDefaultsMap(map)
      }
    } catch {
      // ignore export failures
    }
  }

  async function runRefresh(item: SourceSettingItem) {
    const src: any = SourceManager.shared.getSource(sourceId)
    try {
      if (src && item.notification && typeof src.handleNotification === "function") {
        await src.handleNotification(item.notification)
        await mergeRuntimeDefaults(src)
      }
    } catch {
      // ignore notification failures
    }
    notifySourceSettingsChanged(sourceId)
    if (!isSubPage && Array.isArray(item.refreshes) && item.refreshes.includes("settings")) {
      await loadDynamicSettings()
    }
  }

  function scheduleRefresh(item: SourceSettingItem) {
    const key = item.key || `${item.type}:${item.title || ""}`
    const timers = timersRef.current
    if (timers[key]) clearTimeout(timers[key])
    timers[key] = setTimeout(() => {
      delete timers[key]
      void runRefresh(item)
    }, 500)
  }

  function updateSetting(item: SourceSettingItem, value: any) {
    if (!item.key) return
    const raw = encodeSettingValue(settingKindOf(item), value)
    const map = setSourceDefaultRaw(sourceId, item.key, raw)
    setDefaultsMap(map)
    const src: any = SourceManager.shared.getSource(sourceId)
    if (src && typeof src.setRuntimeDefaults === "function") {
      void src.setRuntimeDefaults({ [item.key]: raw }).catch(() => {})
    }
    scheduleRefresh(item)
  }

  function sourceUrls(item?: SourceSettingItem): string[] {
    const out: string[] = []
    const push = (u: any) => {
      if (typeof u === "string" && /^https?:/i.test(u.trim())) {
        const v = u.trim()
        if (!out.includes(v)) out.push(v)
      }
    }
    if (meta?.urls) meta.urls.forEach(push)
    push(ext?.baseURL)
    push(managerSource?.url)
    if (item?.url) push(item.url)
    return out
  }

  function resolveLoginUrl(item: SourceSettingItem, src: any): string {
    let raw = item.url || ""
    if (!raw && item.urlKey) {
      raw = decodeStoredString(getSourceDefaultsRaw(sourceId)[item.urlKey])
    }
    if (!raw) raw = src?.url || meta?.urls?.[0] || ext?.baseURL || ""
    if (raw && !/^https?:/i.test(raw)) {
      const base = String(src?.url || meta?.urls?.[0] || ext?.baseURL || "").replace(/\/+$/, "")
      if (base) raw = base + (raw.startsWith("/") ? raw : "/" + raw)
    }
    return raw
  }

  function isLoggedInKey(key: string): boolean {
    const marker = defaultsMap[key]
    if (marker) {
      try {
        if (decodePostcardString(marker)) return true
      } catch {
        // ignore
      }
    }
    return key === "login" && !!(defaultsMap["username"] && defaultsMap["password"])
  }

  function openBasicForm(item: SourceSettingItem) {
    const key = item.key || "login"
    if (loginOpenKey === key) {
      setLoginOpenKey(null)
      return
    }
    const map = getSourceDefaultsRaw(sourceId)
    setLoginUsername(decodeStoredString(map[key + ".username"]))
    setLoginPassword(decodeStoredString(map[key + ".password"]))
    setLoginOpenKey(key)
    setErrorMsg("")
    setStatus("")
  }

  async function doBasicLogin(item: SourceSettingItem) {
    const key = item.key || "login"
    if (busyKey) return
    const username = loginUsername.trim()
    const password = loginPassword
    if (!username || !password) {
      setErrorMsg("请输入账号和密码")
      return
    }
    setBusyKey(key)
    setErrorMsg("")
    setStatus("")
    try {
      const src: any = await ensureSource()
      let ok = true
      if (src && typeof src.handleBasicLogin === "function") {
        ok = await src.handleBasicLogin(key, username, password)
      }
      if (!ok) throw new Error("登录失败，请检查账号或密码")
      let map = getSourceDefaultsRaw(sourceId)
      if (src && typeof src.exportRuntimeDefaults === "function") {
        try {
          const exported = await src.exportRuntimeDefaults()
          if (exported && typeof exported === "object") {
            for (const k of Object.keys(exported)) {
              if (typeof exported[k] === "string" && exported[k]) map[k] = exported[k]
            }
          }
        } catch {
          // ignore
        }
      }
      map[key] = encodePostcardString("logged_in")
      map[key + ".username"] = encodePostcardString(username)
      map[key + ".password"] = encodePostcardString(password)
      saveSourceDefaultsRaw(sourceId, map)
      if (src && typeof src.setRuntimeDefaults === "function") {
        await src.setRuntimeDefaults(map).catch(() => {})
      }
      setDefaultsMap(map)
      setLoginOpenKey(null)
      setLoginPassword("")
      setStatus("登录成功")
      notifySourceSettingsChanged(sourceId)
      await loadDynamicSettings()
    } catch (e: any) {
      setErrorMsg(String(e?.message || e || "登录失败"))
    } finally {
      setBusyKey("")
    }
  }

  async function clearWebCookiesForSource(item?: SourceSettingItem) {
    const urls = sourceUrls(item)
    if (urls.length === 0) return
    try {
      const controller: any = new WebViewController()
      try {
        for (const u of urls) {
          try {
            const cookies = await controller.getCookies(u)
            if (Array.isArray(cookies)) {
              for (const c of cookies) {
                try {
                  await controller.deleteCookie(c)
                } catch {
                  // ignore
                }
              }
            }
          } catch {
            // ignore
          }
        }
      } finally {
        try {
          controller.dispose()
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  }

  async function doLogout(item: SourceSettingItem) {
    const key = item.key || "login"
    if (busyKey) return
    setBusyKey(key)
    setErrorMsg("")
    setStatus("")
    try {
      const src: any = SourceManager.shared.getSource(sourceId)
      const keys = [
        key,
        key + ".username",
        key + ".password",
        key + ".keys",
        key + ".values",
        key + ".cookies",
        key + ".codeVerifier",
        "username",
        "password",
        "token",
      ]
      if (Array.isArray(item.localStorageKeys)) {
        for (const ls of item.localStorageKeys) keys.push(key + ".ls." + ls)
      }
      if (src && typeof src.removeRuntimeDefaults === "function") {
        await src.removeRuntimeDefaults(keys).catch(() => {})
      }
      const map = removeSourceDefaultKeys(sourceId, [key])
      if (item.clearCookiesOnLogOut) await clearWebCookiesForSource(item)
      setDefaultsMap(map)
      setLoginOpenKey(null)
      setStatus("已退出登录")
      notifySourceSettingsChanged(sourceId)
      await loadDynamicSettings()
    } catch (e: any) {
      setErrorMsg(String(e?.message || e || "退出登录失败"))
    } finally {
      setBusyKey("")
    }
  }

  async function doWebLogin(item: SourceSettingItem) {
    const key = item.key || "login"
    if (busyKey) return
    setBusyKey(key)
    setErrorMsg("")
    setStatus("")
    let controller: any = null
    let supportsWeb = false
    try {
      const src: any = await ensureSource()
      supportsWeb = !!(src && typeof src.supportsWebLogin === "function" && src.supportsWebLogin())
      const rawUrl = resolveLoginUrl(item, src)
      if (!rawUrl) throw new Error("源未提供登录地址")
      const urls = [rawUrl, ...sourceUrls(item)]
      controller = new WebViewController()
      let closedBySuccess = false
      const dismissRef: { current: null | (() => void) } = { current: null }
      let lastSnapshot = ""
      let lastAttemptAt = 0
      let lastLoginOk = false
      let loginFailed = false
      const hostOf = (u: any): string => {
        const m = /^https?:\/\/([^\/:?#]+)/i.exec(String(u || ""))
        return m ? m[1].toLowerCase() : ""
      }
      const visitedHosts = new Set<string>()
      for (const u of urls) {
        const h = hostOf(u)
        if (h) visitedHosts.add(h)
      }

      const commitCookies = async (cookies: Record<string, string>): Promise<boolean> => {
        const keys = Object.keys(cookies)
        let map = getSourceDefaultsRaw(sourceId)
        map[key + ".keys"] = encodePostcardStringArray(keys)
        map[key + ".values"] = encodePostcardStringArray(keys.map((k) => cookies[k]))
        if (Array.isArray(item.localStorageKeys)) {
          for (const lsKey of item.localStorageKeys) {
            try {
              const v = await controller.evaluateJavaScript(
                `return localStorage.getItem(${JSON.stringify(lsKey)})`,
              )
              if (v != null) map[key + ".ls." + lsKey] = encodePostcardString(String(v))
            } catch {
              // ignore localStorage failure
            }
          }
        }
        saveSourceDefaultsRaw(sourceId, map)

        if (supportsWeb && typeof src.handleWebLogin === "function") {
          let ok = false
          try {
            ok = await src.handleWebLogin(key, cookies)
          } catch {
            ok = false
          }
          if (!ok) {
            loginFailed = true
            return false
          }
          loginFailed = false
          if (typeof src.exportRuntimeDefaults === "function") {
            try {
              const exported = await src.exportRuntimeDefaults()
              if (exported && typeof exported === "object") {
                map = getSourceDefaultsRaw(sourceId)
                for (const k of Object.keys(exported)) {
                  if (typeof exported[k] === "string" && exported[k]) map[k] = exported[k]
                }
              }
            } catch {
              // ignore
            }
          }
          map[key + ".keys"] = encodePostcardStringArray(keys)
          map[key + ".values"] = encodePostcardStringArray(keys.map((k) => cookies[k]))
          if (keys.length > 0) map[key] = encodePostcardString("logged_in")
          else delete map[key]
          saveSourceDefaultsRaw(sourceId, map)
          if (typeof src.setRuntimeDefaults === "function") {
            await src.setRuntimeDefaults(map).catch(() => {})
          }
          setDefaultsMap(map)
          lastLoginOk = keys.length > 0
          return true
        }

        if (keys.length > 0) map[key] = encodePostcardString("logged_in")
        else delete map[key]
        saveSourceDefaultsRaw(sourceId, map)
        if (src && typeof src.setRuntimeDefaults === "function") {
          await src.setRuntimeDefaults(map).catch(() => {})
        }
        setDefaultsMap(map)
        lastLoginOk = keys.length > 0
        return false
      }

      const collect = async (): Promise<Record<string, string>> => {
        const out: Record<string, string> = {}
        const seen = new Set<string>()
        for (const u of urls) {
          if (!u || seen.has(u)) continue
          seen.add(u)
          try {
            const list = await controller.getCookies(u)
            if (Array.isArray(list)) {
              for (const c of list) {
                if (c && c.name && c.value != null) out[String(c.name)] = String(c.value)
              }
            }
          } catch {
            // ignore
          }
        }
        try {
          const all = await controller.getAllCookies()
          if (Array.isArray(all)) {
            for (const c of all) {
              if (!c || !c.name || c.value == null) continue
              const domain = String(c.domain || "").replace(/^\./, "").toLowerCase()
              if (!domain) continue
              let match = false
              visitedHosts.forEach((h) => {
                if (h === domain || h.endsWith("." + domain)) match = true
              })
              if (match) out[String(c.name)] = String(c.value)
            }
          }
        } catch {
          // ignore
        }
        return out
      }

      const checkCookies = async () => {
        try {
          const cookies = await collect()
          if (Object.keys(cookies).length === 0) return
          const snapshot = JSON.stringify(cookies)
          const now = Date.now()
          const same = snapshot === lastSnapshot
          const retry = supportsWeb && !lastLoginOk && same && now - lastAttemptAt >= 3000
          if (same && !retry) return
          lastSnapshot = snapshot
          lastAttemptAt = now
          const ok = await commitCookies(cookies)
          if (ok) {
            closedBySuccess = true
            try {
              dismissRef.current?.()
            } catch {
              // ignore
            }
            try {
              controller.dismiss()
            } catch {
              // ignore
            }
          }
        } catch {
          // ignore
        }
      }

      const onEvent = (event: any) => {
        const h = hostOf(event?.state?.url)
        if (h) visitedHosts.add(h)
        void checkCookies()
      }
      try {
        await controller.addEventListener("loadFinish", onEvent)
      } catch {
        // ignore
      }
      try {
        await controller.addEventListener("redirect", onEvent)
      } catch {
        // ignore
      }
      try {
        await controller.addEventListener("stateChange", onEvent)
      } catch {
        // ignore
      }
      await controller.loadURL(rawUrl)
      if (!closedBySuccess) {
        let modalDone = false
        let modalFailed = false
        let modalPromise: Promise<any>
        try {
          modalPromise = Navigation.present({
            element: (
              <WebLoginModal
                controller={controller}
                title={item.title || "网页登录"}
                dismissRef={dismissRef}
              />
            ),
            modalPresentationStyle: "pageSheet",
          })
            .catch(() => {
              modalFailed = true
            })
            .finally(() => {
              modalDone = true
            })
        } catch {
          modalFailed = true
          modalDone = true
          modalPromise = Promise.resolve()
        }
        let fallbackPresented = false
        // 官方 Aidoku 通过 WebView 的 cookie 绑定实时监听登录状态；
        // 这里在登录页展示期间持续轮询 Cookie，AJAX 登录成功后同样会自动关闭。
        for (let i = 0; i < 900 && !closedBySuccess; i++) {
          await sleep(700)
          if (modalFailed && !fallbackPresented) {
            fallbackPresented = true
            modalDone = false
            void controller
              .present({ fullscreen: true, navigationTitle: item.title || "网页登录" })
              .catch(() => {})
              .finally(() => {
                modalDone = true
              })
            continue
          }
          if (modalDone) break
          await checkCookies()
        }
        await modalPromise.catch(() => {})
      }
      if (!closedBySuccess) {
        try {
          const cookies = await collect()
          if (Object.keys(cookies).length > 0) {
            const snapshot = JSON.stringify(cookies)
            if (snapshot !== lastSnapshot || (supportsWeb && !lastLoginOk)) {
              lastSnapshot = snapshot
              await commitCookies(cookies)
            }
          }
        } catch {
          // ignore
        }
      }
      if (lastLoginOk) setStatus(supportsWeb ? "网页登录已完成" : "已保存登录信息")
      else if (loginFailed) setErrorMsg("网页登录校验失败")
      else if (!closedBySuccess) setStatus("已关闭登录页面")
      if (lastLoginOk || closedBySuccess) {
        notifySourceSettingsChanged(sourceId)
        await loadDynamicSettings()
      }
    } catch (e: any) {
      setErrorMsg(String(e?.message || e || "网页登录失败"))
    } finally {
      try {
        controller?.dispose?.()
      } catch {
        // ignore
      }
      setBusyKey("")
    }
  }

  async function doOAuthLogin(item: SourceSettingItem) {
    const key = item.key || "login"
    if (busyKey) return
    setBusyKey(key)
    setErrorMsg("")
    setStatus("")
    let controller: any = null
    try {
      const src: any = await ensureSource()
      let authUrl = resolveLoginUrl(item, src)
      if (!authUrl) throw new Error("源未提供 OAuth 登录地址")
      let verifier = ""
      if (item.pkce) {
        verifier = randomCodeVerifier(128)
        const map = getSourceDefaultsRaw(sourceId)
        map[key + ".codeVerifier"] = encodePostcardString(verifier)
        saveSourceDefaultsRaw(sourceId, map)
        setDefaultsMap(map)
        const data = Data.fromRawString(verifier, "utf-8")
        const hash = data ? Crypto.sha256(data) : null
        const challenge = hash
          ? hash.toBase64String().replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
          : ""
        authUrl = appendQueryParams(authUrl, [
          ["code_challenge", challenge],
          ["code_challenge_method", "S256"],
          ["response_type", "code"],
        ])
      }
      const scheme = String(item.callbackScheme || "aidoku").toLowerCase().replace(/:$/, "")
      const prefix = scheme + ":"
      controller = new WebViewController()
      let callbackUrl = ""
      const inspect = (u: any) => {
        if (callbackUrl || typeof u !== "string" || !u) return
        if (u.toLowerCase().startsWith(prefix)) {
          callbackUrl = u
          try {
            controller.dismiss()
          } catch {
            // ignore
          }
        }
      }
      controller.shouldAllowRequest = async (request: any) => {
        const u = request && request.url ? String(request.url) : ""
        if (u.toLowerCase().startsWith(prefix)) {
          inspect(u)
          return false
        }
        return true
      }
      const onEvent = (event: any) => inspect(event?.state?.url)
      try {
        await controller.addEventListener("redirect", onEvent)
      } catch {
        // ignore
      }
      try {
        await controller.addEventListener("commit", onEvent)
      } catch {
        // ignore
      }
      try {
        await controller.addEventListener("loadFinish", onEvent)
      } catch {
        // ignore
      }
      try {
        await controller.addEventListener("loadError", onEvent)
      } catch {
        // ignore
      }
      await controller.loadURL(authUrl)
      if (!callbackUrl) {
        await controller.present({ fullscreen: true, navigationTitle: item.title || "登录" })
      }
      if (!callbackUrl) {
        setStatus("已取消登录")
        return
      }
      if (item.pkce && item.tokenUrl) {
        const code = queryParamOf(callbackUrl, "code")
        if (!code) throw new Error("回调地址缺少授权码")
        const redirectUri = queryParamOf(authUrl, "redirect_uri")
        const clientId = queryParamOf(authUrl, "client_id")
        const params = [
          "grant_type=authorization_code",
          `code=${encodeURIComponent(code)}`,
          `code_verifier=${encodeURIComponent(verifier)}`,
        ]
        if (redirectUri) params.push(`redirect_uri=${encodeURIComponent(redirectUri)}`)
        if (clientId) params.push(`client_id=${encodeURIComponent(clientId)}`)
        const resp = await fetch(item.tokenUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.join("&"),
          timeout: 30,
        } as any)
        if (!resp.ok) throw new Error(`令牌请求失败：HTTP ${resp.status}`)
        let resultText = ""
        try {
          resultText = await (resp as any).text()
        } catch {
          try {
            resultText = JSON.stringify(await (resp as any).json())
          } catch {
            resultText = ""
          }
        }
        if (!resultText) throw new Error("令牌响应为空")
        const map = getSourceDefaultsRaw(sourceId)
        map[key] = encodePostcardString(resultText)
        saveSourceDefaultsRaw(sourceId, map)
        if (src && typeof src.setRuntimeDefaults === "function") {
          await src.setRuntimeDefaults(map).catch(() => {})
        }
        setDefaultsMap(map)
        setStatus("登录成功")
        notifySourceSettingsChanged(sourceId)
        await loadDynamicSettings()
      } else {
        const map = getSourceDefaultsRaw(sourceId)
        map[key] = encodePostcardString(callbackUrl)
        saveSourceDefaultsRaw(sourceId, map)
        if (src && typeof src.setRuntimeDefaults === "function") {
          await src.setRuntimeDefaults(map).catch(() => {})
        }
        setDefaultsMap(map)
        if (item.notification && src && typeof src.handleNotification === "function") {
          await src.handleNotification(item.notification).catch(() => {})
          await mergeRuntimeDefaults(src)
        }
        setStatus("登录成功")
        notifySourceSettingsChanged(sourceId)
        await loadDynamicSettings()
      }
    } catch (e: any) {
      setErrorMsg(String(e?.message || e || "OAuth 登录失败"))
    } finally {
      try {
        controller?.dispose?.()
      } catch {
        // ignore
      }
      setBusyKey("")
    }
  }

  function handleLoginPress(item: SourceSettingItem) {
    if (busyKey) return
    const key = item.key || "login"
    if (isLoggedInKey(key)) {
      void Dialog.confirm({
        title: "退出",
        message: "你确定要注销吗？",
        confirmLabel: "确定",
        cancelLabel: "取消",
      }).then((ok) => {
        if (ok) void doLogout(item)
      })
      return
    }
    const method = String(item.method || "basic").toLowerCase()
    setErrorMsg("")
    setStatus("")
    if (method === "web") {
      void Dialog.confirm({
        title: "通过网页登录？",
        message: "在显示的网页中设置的所有Cookie都将提供给来源。请勿登录您不信任的任何来源。",
        confirmLabel: "登录",
        cancelLabel: "取消",
      }).then((ok) => {
        if (ok) void doWebLogin(item)
      })
    } else if (method === "oauth" || method === "o_auth") {
      void doOAuthLogin(item)
    } else {
      openBasicForm(item)
    }
  }

  async function clearSourceCache() {
    const ok = await Dialog.confirm({
      title: "清除图源缓存",
      message: "图源网址的缓存网络数据将被清除。这可能导致短期内加载时间增加。",
      confirmLabel: "清除",
      cancelLabel: "取消",
    })
    if (!ok) return
    try {
      clearCachedHome(sourceId)
      clearDiskImageCache()
      await clearWebCookiesForSource()
      const src: any = SourceManager.shared.getSource(sourceId)
      if (src && typeof src.clearCache === "function") {
        try {
          src.clearCache()
        } catch {
          // ignore
        }
      }
      setStatus("源缓存已清除")
      notifySourceSettingsChanged(sourceId)
    } catch (e: any) {
      setErrorMsg(String(e?.message || e || "清除缓存失败"))
    }
  }

  async function resetAllSettings() {
    const ok = await Dialog.confirm({
      title: "重置设置",
      message: `你确定要重置${sourceName}的所有设置吗？`,
      confirmLabel: "重置",
      cancelLabel: "取消",
    })
    if (!ok) return
    try {
      const oldMap = getSourceDefaultsRaw(sourceId)
      const keys = Object.keys(oldMap)
      const src: any = SourceManager.shared.getSource(sourceId)
      if (src && typeof src.removeRuntimeDefaults === "function" && keys.length > 0) {
        await src.removeRuntimeDefaults(keys).catch(() => {})
      }
      resetSourceDefaults(sourceId)
      setDefaultsMap({})
      setLoginOpenKey(null)
      setStatus("设置已重置")
      await loadDynamicSettings()
      notifySourceSettingsChanged(sourceId)
    } catch (e: any) {
      setErrorMsg(String(e?.message || e || "重置失败"))
    }
  }

  const lookup = useMemo(() => buildSettingValueLookup(items, defaultsMap), [items, defaultsMap])

  const sections = useMemo(() => {
    const out: {
      title?: string
      footer?: string
      items: SourceSettingItem[]
      requires?: string
      requiresFalse?: string
    }[] = []
    let pending: SourceSettingItem[] = []
    const flush = () => {
      if (pending.length > 0) {
        out.push({ items: pending })
        pending = []
      }
    }
    for (const item of items) {
      if (item.type === "group") {
        flush()
        out.push({
          title: item.title,
          footer: item.footer,
          items: item.items || [],
          requires: item.requires,
          requiresFalse: item.requiresFalse,
        })
      } else {
        pending.push(item)
      }
    }
    flush()
    return out
  }, [items])

  function renderLoginItem(item: SourceSettingItem, index: number) {
    const key = item.key || "login"
    const loggedIn = isLoggedInKey(key)
    const method = String(item.method || "basic").toLowerCase()
    const label = busyKey === key ? "处理中…" : loggedIn ? item.logoutTitle || "退出" : item.title || "登录"
    const showForm = !loggedIn && loginOpenKey === key && method !== "web" && method !== "oauth" && method !== "o_auth"

    return (
      <VStack key={`login-${key}-${index}`} spacing={8} padding={{ vertical: 2 }}>
        <Button
          buttonStyle="plain"
          disabled={!!busyKey}
          action={() => handleLoginPress(item)}
        >
          <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Text foregroundStyle={loggedIn ? "systemRed" : ACCENT} fontWeight="medium">
              {label}
            </Text>
            <Spacer />
            {loggedIn ? (
              <Text font="caption" foregroundStyle="secondaryLabel">已登录</Text>
            ) : undefined}
          </HStack>
        </Button>
        {showForm ? (
          <VStack
            alignment="leading"
            spacing={12}
            padding={12}
            background="rgba(118,118,128,0.08)"
            clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
          >
            <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={3}>
              输入的任何凭据都将直接提供给来源。请勿登录你不信任的任何来源。
            </Text>
            <VStack alignment="leading" spacing={6}>
              <Text font="caption" fontWeight="medium" foregroundStyle="secondaryLabel">
                {item.useEmail ? "邮箱" : "账号"}
              </Text>
              <HStack
                spacing={10}
                alignment="center"
                padding={{ horizontal: 12, vertical: 10 }}
                background="rgba(118,118,128,0.14)"
                clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
              >
                <Image
                  systemName={item.useEmail ? "envelope" : "person"}
                  font={15}
                  foregroundStyle="secondaryLabel"
                />
                <TextField
                  title=""
                  prompt={item.useEmail ? "请输入邮箱" : "请输入账号 / 邮箱"}
                  value={loginUsername}
                  onChanged={setLoginUsername}
                  autocorrectionDisabled
                  textInputAutocapitalization="never"
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                />
              </HStack>
            </VStack>
            <VStack alignment="leading" spacing={6}>
              <Text font="caption" fontWeight="medium" foregroundStyle="secondaryLabel">密码</Text>
              <HStack
                spacing={10}
                alignment="center"
                padding={{ horizontal: 12, vertical: 10 }}
                background="rgba(118,118,128,0.14)"
                clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
              >
                <Image systemName="lock" font={15} foregroundStyle="secondaryLabel" />
                <SecureField
                  title=""
                  prompt="请输入密码"
                  value={loginPassword}
                  onChanged={setLoginPassword}
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                />
              </HStack>
            </VStack>
            <Button
              buttonStyle="plain"
              disabled={!!busyKey}
              action={() => void doBasicLogin(item)}
            >
              <HStack
                alignment="center"
                frame={{ maxWidth: "infinity" }}
                padding={{ vertical: 11 }}
                background={busyKey ? "rgba(118,118,128,0.25)" : ACCENT}
                clipShape={{ type: "capsule", style: "continuous" }}
                contentShape="rect"
              >
                <Text foregroundStyle="white" fontWeight="semibold">
                  {busyKey === key ? "登录中…" : "登录"}
                </Text>
              </HStack>
            </Button>
            <Button
              buttonStyle="plain"
              disabled={!!busyKey}
              action={() => setLoginOpenKey(null)}
            >
              <Text
                foregroundStyle="secondaryLabel"
                frame={{ maxWidth: "infinity", alignment: "center" }}
                padding={{ vertical: 6 }}
                contentShape="rect"
              >
                取消
              </Text>
            </Button>
          </VStack>
        ) : undefined}
      </VStack>
    )
  }

  function renderItem(item: SourceSettingItem, index: number, disabled: boolean) {
    if (
      !item.key &&
      item.type !== "button" &&
      item.type !== "link" &&
      item.type !== "page" &&
      item.type !== "login"
    ) {
      return undefined
    }
    const key = item.key || ""
    let value: any = null
    if (key) {
      const raw = defaultsMap[key] || defaultSettingRaw(item)
      if (raw != null) value = decodeSettingValue(settingKindOf(item), raw)
    }

    switch (item.type) {
      case "segment": {
        const options = item.options || item.values || []
        const selected = Math.max(0, Math.min(options.length - 1, Number(value) || 0))
        return (
          <SegmentRow
            key={`segment-${key}-${index}`}
            title={item.title || key}
            options={options}
            selected={selected}
            disabled={disabled}
            onSelect={(idx) => updateSetting(item, idx)}
          />
        )
      }
      case "select": {
        const values = item.values || []
        const current = value == null ? values[0] || "" : String(value)
        return (
          <SelectSettingRow
            key={`select-${key}-${index}`}
            title={item.title || key}
            values={values}
            titles={item.titles}
            selected={current}
            disabled={disabled}
            authToOpen={item.authToOpen}
            onSelect={(v) => updateSetting(item, v)}
          />
        )
      }
      case "picker": {
        const values = item.values || []
        const titles = item.titles && item.titles.length === values.length ? item.titles : values
        const current = value == null ? "" : String(value)
        const idx = values.indexOf(current)
        const selectedLabel = idx >= 0 ? titles[idx] || current : current || "未选择"
        return (
          <MenuRow
            key={`picker-${key}-${index}`}
            title={item.title || key}
            desc={item.subtitle}
            valueLabel={selectedLabel}
            selectedLabel={selectedLabel}
            disabled={disabled}
            options={values.map((v, i) => ({ value: v, label: titles[i] || v }))}
            onSelect={(v) => updateSetting(item, v)}
          />
        )
      }
      case "switch":
      case "toggle": {
        return (
          <VStack
            key={`switch-${key}-${index}`}
            alignment="leading"
            spacing={2}
            opacity={disabled ? 0.5 : 1}
          >
            <Toggle
              title={item.title || key}
              value={!!value}
              onChanged={(v) => {
                if (disabled) return
                if (!v && item.authToDisable) {
                  void LocalAuth.authenticate("验证身份以关闭此设置").then((ok) => {
                    if (ok) updateSetting(item, v)
                  })
                } else {
                  updateSetting(item, v)
                }
              }}
            />
            {item.subtitle ? (
              <Text font="caption" foregroundStyle="secondaryLabel">{item.subtitle}</Text>
            ) : undefined}
          </VStack>
        )
      }
      case "text": {
        return (
          <TextSettingRow
            key={`text-${key}-${index}`}
            title={item.title || key}
            value={value == null ? "" : String(value)}
            placeholder={item.placeholder}
            secure={!!item.secure}
            disabled={disabled}
            keyboardType={item.keyboardType as any}
            autocorrectionDisabled={item.autocorrectionDisabled}
            autocapitalizationType={item.autocapitalizationType}
            onChange={(v) => updateSetting(item, v)}
          />
        )
      }
      case "stepper": {
        const min = item.minimumValue != null ? Number(item.minimumValue) : 0
        const max = item.maximumValue != null ? Number(item.maximumValue) : 100
        const step = item.stepValue && item.stepValue > 0 ? Number(item.stepValue) : 1
        const current =
          typeof value === "number"
            ? value
            : item.default != null
              ? Number(item.default)
              : item.defaultValue != null
                ? Number(item.defaultValue)
                : min
        return (
          <StepperRow
            key={`stepper-${key}-${index}`}
            title={item.title || key}
            subtitle={item.subtitle}
            value={Number.isFinite(current) ? current : min}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            onChange={(v) => updateSetting(item, v)}
          />
        )
      }
      case "multi-select":
      case "multi-single-select": {
        const values = item.values || []
        const included = Array.isArray(value) ? value.map(String) : []
        if (values.length > 0) {
          return (
            <MultiSelectSettingRow
              key={`multi-${key}-${index}`}
              title={item.title || key}
              values={values}
              titles={item.titles}
              included={included}
              disabled={disabled}
              authToOpen={item.authToOpen}
              onChange={(next) => updateSetting(item, next)}
            />
          )
        }
        return (
          <EditableListRow
            key={`multi-list-${key}-${index}`}
            title={item.title || key}
            placeholder={item.placeholder}
            entries={included}
            disabled={disabled}
            onChange={(next) => updateSetting(item, next)}
          />
        )
      }
      case "editable-list": {
        const entries = Array.isArray(value) ? value.map(String) : []
        if (item.inline) {
          return (
            <EditableListRow
              key={`list-inline-${key}-${index}`}
              title={item.title || key}
              placeholder={item.placeholder}
              entries={entries}
              disabled={disabled}
              onChange={(next) => updateSetting(item, next)}
            />
          )
        }
        return (
          <EditableListSettingRow
            key={`list-${key}-${index}`}
            title={item.title || key}
            placeholder={item.placeholder}
            entries={entries}
            disabled={disabled}
            onChange={(next) => updateSetting(item, next)}
          />
        )
      }
      case "button": {
        const run = () => {
          scheduleRefresh(item)
        }
        return (
          <Button
            key={`button-${key}-${index}`}
            buttonStyle="plain"
            disabled={disabled}
            action={() => {
              if (disabled) return
              if (item.confirmTitle || item.confirmText) {
                void Dialog.confirm({
                  title: item.confirmTitle || item.title || "确认",
                  message: item.confirmText || "",
                  confirmLabel: "确定",
                  cancelLabel: "取消",
                }).then((ok) => {
                  if (ok) run()
                })
              } else {
                run()
              }
            }}
          >
            <HStack
              spacing={8}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              contentShape="rect"
              padding={{ vertical: 4 }}
              opacity={disabled ? 0.5 : 1}
            >
              <Text foregroundStyle={item.destructive ? "systemRed" : ACCENT} fontWeight="medium">
                {item.title || key || "执行"}
              </Text>
              <Spacer />
            </HStack>
          </Button>
        )
      }
      case "link": {
        return (
          <Button
            key={`link-${key}-${index}`}
            buttonStyle="plain"
            disabled={disabled}
            action={() => {
              if (disabled || !item.url) return
              try {
                const s: any = Safari
                if (s && typeof s.present === "function") s.present(item.url)
                else if (s && typeof s.openURL === "function") s.openURL(item.url)
              } catch {
                try {
                  Safari.openURL(item.url)
                } catch {
                  // ignore
                }
              }
            }}
          >
            <HStack
              spacing={8}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              contentShape="rect"
              padding={{ vertical: 4 }}
              opacity={disabled ? 0.5 : 1}
            >
              <Text foregroundStyle={ACCENT}>{item.title || key || item.url || ""}</Text>
              <Spacer />
              <Image systemName="arrow.up.right" font={12} foregroundStyle="tertiaryLabel" />
            </HStack>
          </Button>
        )
      }
      case "page": {
        return (
          <PageSettingRow
            key={`page-${key}-${index}`}
            sourceId={sourceId}
            item={item}
            disabled={disabled}
          />
        )
      }
      case "login": {
        return renderLoginItem(item, index)
      }
      case "group": {
        return undefined
      }
      default: {
        if (!item.info && !key) return undefined
        return (
          <HStack
            key={`${item.type}-${key}-${index}`}
            spacing={8}
            padding={{ vertical: 4 }}
            opacity={disabled ? 0.5 : 1}
          >
            <Text foregroundStyle="label">{item.title || key || item.info || ""}</Text>
            <Spacer />
            {key && value != null ? (
              <Text font="caption" foregroundStyle="secondaryLabel">{String(value)}</Text>
            ) : undefined}
          </HStack>
        )
      }
    }
  }

  const langText = languages.length > 0 ? languages.map(languageDisplayName).join(" / ") : "未知"
  const badge = contentRating >= 2 ? "18+" : contentRating === 1 ? "17+" : ""
  const sectionHidden = (section: { requires?: string; requiresFalse?: string }) => {
    const reqOk = evaluateRequires(section.requires, lookup)
    const reqFalse = section.requiresFalse ? evaluateRequires(section.requiresFalse, lookup) : false
    return !reqOk || reqFalse
  }

  return (
    <List
      navigationTitle={pageItem ? pageItem.title || sourceName : "图源设置"}
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      {!isSubPage ? (
        <Section>
          <HStack spacing={12} alignment="center" padding={{ vertical: 4 }}>
            <RemoteImage
              url={iconUrl}
              width={48}
              height={48}
              cornerRadius={11}
              placeholderIcon={isLocal ? "books.vertical.fill" : "puzzlepiece.extension.fill"}
            />
            <VStack alignment="leading" spacing={2}>
              <HStack spacing={6} alignment="center">
                <Text font="headline" lineLimit={1}>{sourceName}</Text>
                <Text font="caption" foregroundStyle="secondaryLabel">v{sourceVersion}</Text>
                {badge ? (
                  <Text
                    font="caption"
                    foregroundStyle="secondaryLabel"
                    padding={{ horizontal: 5, vertical: 2 }}
                    background={
                      contentRating >= 2
                        ? "rgba(255,59,48,0.3)"
                        : "rgba(255,149,0,0.3)"
                    }
                    clipShape={{ type: "rect", cornerRadius: 6, style: "continuous" }}
                  >
                    {badge}
                  </Text>
                ) : undefined}
              </HStack>
              <Text font="caption" foregroundStyle="secondaryLabel">{langText}</Text>
            </VStack>
            <Spacer />
          </HStack>
        </Section>
      ) : undefined}

      {pageItem?.icon && pageItem?.info ? (
        <Section>
          <HStack spacing={12} alignment="center" padding={{ vertical: 4 }}>
            {pageItem.icon.type === "url" && pageItem.icon.url ? (
              <RemoteImage
                url={pageItem.icon.url}
                width={32}
                height={32}
                cornerRadius={8}
                placeholderIcon="square.grid.2x2.fill"
              />
            ) : (
              <Image
                systemName={pageItem.icon.name || "gear"}
                font={22}
                foregroundStyle={ACCENT}
              />
            )}
            <VStack alignment="leading" spacing={2}>
              <Text font="headline">{pageItem.title || ""}</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">{pageItem.info}</Text>
            </VStack>
            <Spacer />
          </HStack>
        </Section>
      ) : undefined}

      {status ? (
        <Section>
          <Text font="subheadline" foregroundStyle={ACCENT}>{status}</Text>
        </Section>
      ) : undefined}
      {errorMsg ? (
        <Section>
          <Text font="subheadline" foregroundStyle="systemRed">{errorMsg}</Text>
        </Section>
      ) : undefined}

      {sections.map((section, si) =>
        section.items.length === 0 || sectionHidden(section) ? undefined : (
          <Section key={`section-${si}`} title={section.title}>
            {section.items.map((item, idx) => {
              const reqOk = evaluateRequires(item.requires, lookup)
              const reqFalse = item.requiresFalse ? evaluateRequires(item.requiresFalse, lookup) : false
              const disabled = !reqOk || reqFalse
              return renderItem(item, idx, disabled)
            })}
            {section.footer ? (
              <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
                {section.footer}
              </Text>
            ) : undefined}
          </Section>
        ),
      )}

      {!isSubPage ? (
        <Section>
          <Button
            buttonStyle="plain"
            action={() => void clearSourceCache()}
          >
            <HStack
              spacing={8}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              contentShape="rect"
              padding={{ vertical: 4 }}
            >
              <Image systemName="trash" font={14} foregroundStyle={ACCENT} />
              <Text foregroundStyle={ACCENT} fontWeight="medium">清除图源缓存</Text>
              <Spacer />
            </HStack>
          </Button>
          {items.length > 0 || languages.length > 1 ? (
            <Button
              buttonStyle="plain"
              action={() => void resetAllSettings()}
            >
              <HStack
                spacing={8}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                contentShape="rect"
                padding={{ vertical: 4 }}
              >
                <Image systemName="arrow.counterclockwise" font={14} foregroundStyle={ACCENT} />
                <Text foregroundStyle={ACCENT} fontWeight="medium">重置设置</Text>
                <Spacer />
              </HStack>
            </Button>
          ) : undefined}
        </Section>
      ) : undefined}
    </List>
  )
}

