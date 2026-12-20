// ============================================================
// LogsView — 运行日志查看页
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useState,
} from "scripting"
import type { Color } from "scripting"
import { clearLogs, getLogs, LogEntry } from "../utils/logger"
import { HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"

function levelColor(level: LogEntry["level"]): Color {
  if (level === "error") return "systemRed"
  if (level === "warn") return "systemOrange"
  return "systemBlue"
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString("zh-CN", { hour12: false })
  } catch {
    return new Date(ts).toLocaleTimeString()
  }
}

export function LogsView() {
  const [logs, setLogs] = useState<LogEntry[]>(() => getLogs())

  useEffect(() => {
    setLogs(getLogs())
  }, [])

  return (
    <List
      navigationTitle="日志"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      {logs.length === 0 ? (
        <Section>
          <VStack alignment="center" spacing={6} padding={{ vertical: 24 }}>
            <Image systemName="doc.text" font={28} foregroundStyle="tertiaryLabel" />
            <Text font="subheadline" foregroundStyle="secondaryLabel">暂无日志</Text>
          </VStack>
        </Section>
      ) : (
        <Section title={`最近日志 (${logs.length})`}>
          {logs.map((entry, idx) => (
            <HStack key={`${entry.ts}-${idx}`} spacing={8} alignment="top" padding={{ vertical: 4 }}>
              <Text font="caption2" foregroundStyle={levelColor(entry.level)}>{formatTime(entry.ts)}</Text>
              <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font="caption" fontWeight="semibold" foregroundStyle={levelColor(entry.level)}>
                  {`[${entry.scope}] ${entry.level.toUpperCase()}`}
                </Text>
                <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={6}>{entry.message}</Text>
              </VStack>
            </HStack>
          ))}
        </Section>
      )}
      {logs.length > 0 ? (
        <Section>
          <Button
            buttonStyle="plain"
            action={() => {
              clearLogs()
              setLogs([])
            }}
          >
            <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
              <Image systemName="trash.fill" font={15} foregroundStyle="systemRed" />
              <Text foregroundStyle="systemRed">清空日志</Text>
              <Spacer />
            </HStack>
          </Button>
        </Section>
      ) : undefined}
    </List>
  )
}
