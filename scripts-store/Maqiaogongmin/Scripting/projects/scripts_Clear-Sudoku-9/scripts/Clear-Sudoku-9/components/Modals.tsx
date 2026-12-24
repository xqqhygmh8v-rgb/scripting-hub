import {
  Button,
  Circle,
  HStack,
  Image,
  Navigation,
  NavigationStack,
  Picker,
  RoundedRectangle,
  ScrollView,
  Spacer,
  Text,
  Toggle,
  VStack,
  ZStack,
  useColorScheme,
  useState,
} from "scripting"
import { getDailyDifficulty } from "../sudoku"
import {
  ACHIEVEMENTS,
  DIFFICULTY_META,
  Difficulty,
  GameSettings,
  GameStats,
  LanguageMode,
  Palette,
  ThemeMode,
  formatTime,
  getDateKey,
  getPalette,
  isZh,
} from "../types"

/* -------------------------------------------------------------------------- */
/*  New Game / Select Difficulty Modal                                         */
/* -------------------------------------------------------------------------- */

export function NewGameModal(props: {
  palette: Palette
  theme: ThemeMode
  zh: boolean
  onSelect: (difficulty: Difficulty) => void
}) {
  const { palette, theme, zh, onSelect } = props
  const dismiss = Navigation.useDismiss()
  const difficulties: Difficulty[] = ["easy", "medium", "hard", "expert"]

  return (
    <NavigationStack
      preferredColorScheme={
        theme === "system" ? undefined : palette.isDark ? "dark" : "light"
      }
    >
      <VStack
        spacing={18}
        padding={20}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
        navigationTitle={zh ? "新游戏" : "New Game"}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: (
            <Button
              title={zh ? "取消" : "Cancel"}
              action={() => dismiss()}
            />
          ),
        }}
      >
        <Text
          font={24}
          fontWeight="bold"
          foregroundStyle={palette.text}
          padding={{ top: 8, bottom: 4 }}
        >
          {zh ? "选择难度" : "Select Difficulty"}
        </Text>

        <VStack spacing={14} frame={{ maxWidth: "infinity" }}>
          {difficulties.map((d) => {
            const meta = DIFFICULTY_META[d]
            const borderCol = palette.isDark
              ? meta.borderDark
              : meta.borderLight
            return (
              <ZStack
                key={d}
                frame={{
                  maxWidth: "infinity",
                  minHeight: 92,
                  maxHeight: 92,
                }}
                onTapGesture={() => {
                  onSelect(d)
                  dismiss()
                }}
              >
                <RoundedRectangle
                  cornerRadius={18}
                  fill={palette.card}
                  stroke={{
                    shapeStyle: borderCol,
                    strokeStyle: { lineWidth: 1.5 },
                  }}
                />
                <HStack
                  padding={{ horizontal: 22 }}
                  frame={{ maxWidth: "infinity" }}
                >
                  <VStack alignment="leading" spacing={6}>
                    <Text
                      font={22}
                      fontWeight="bold"
                      foregroundStyle={meta.color}
                    >
                      {zh ? meta.labelZh : meta.labelEn}
                    </Text>
                    <Text font={15} foregroundStyle={palette.textMuted}>
                      {zh ? meta.descZh : meta.descEn}
                    </Text>
                  </VStack>
                  <Spacer />
                  <Image
                    systemName="chevron.right"
                    foregroundStyle={palette.textMuted}
                    font={14}
                  />
                </HStack>
              </ZStack>
            )
          })}
        </VStack>

        <Spacer />
      </VStack>
    </NavigationStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Daily Challenge Modal                                                      */
/* -------------------------------------------------------------------------- */

const MONTH_NAMES_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

export function DailyChallengeModal(props: {
  palette: Palette
  theme: ThemeMode
  zh: boolean
  completions: Record<string, boolean>
  onPlayDaily: (dateKey: string) => void
}) {
  const { palette, theme, zh, completions, onPlayDaily } = props
  const dismiss = Navigation.useDismiss()
  const today = new Date()
  const todayKey = getDateKey(today)

  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [selectedKey, setSelectedKey] = useState(todayKey)

  const selectedDiff = getDailyDifficulty(selectedKey)
  const selectedMeta = DIFFICULTY_META[selectedDiff]
  const selectedDone = Boolean(completions[selectedKey])

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const weeks: Array<Array<number | null>> = []
  let currentWeek: Array<number | null> = new Array(firstDayOfMonth).fill(null)
  for (let day = 1; day <= daysInMonth; day++) {
    currentWeek.push(day)
    if (currentWeek.length === 7) {
      weeks.push(currentWeek)
      currentWeek = []
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null)
    weeks.push(currentWeek)
  }

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear(viewYear - 1)
      setViewMonth(11)
    } else {
      setViewMonth(viewMonth - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear(viewYear + 1)
      setViewMonth(0)
    } else {
      setViewMonth(viewMonth + 1)
    }
  }

  const formatSelectedDate = (key: string) => {
    const [y, m, d] = key.split("-").map(Number)
    if (zh) return `${y} 年 ${m} 月 ${d} 日`
    return `${d} ${MONTH_NAMES_EN[(m || 1) - 1]} ${y}`
  }

  const monthTitle = zh
    ? `${viewYear} 年 ${viewMonth + 1} 月`
    : `${MONTH_NAMES_EN[viewMonth]} ${viewYear}`

  const dayHeaders = zh
    ? ["日", "一", "二", "三", "四", "五", "六"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  return (
    <NavigationStack
      preferredColorScheme={
        theme === "system" ? undefined : palette.isDark ? "dark" : "light"
      }
    >
      <ScrollView
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
        navigationTitle={zh ? "每日挑战" : "Daily Challenge"}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: (
            <Button title={zh ? "关闭" : "Close"} action={() => dismiss()} />
          ),
        }}
      >
        <VStack spacing={16} padding={18} frame={{ maxWidth: "infinity" }}>
          {/* Today's / Selected Puzzle Card */}
          <VStack
            spacing={16}
            padding={18}
            frame={{ maxWidth: "infinity" }}
            background={palette.card}
            clipShape={{ type: "rect", cornerRadius: 20 }}
            overlay={
              <RoundedRectangle
                cornerRadius={20}
                stroke={{
                  shapeStyle: palette.cardBorder,
                  strokeStyle: { lineWidth: 1 },
                }}
              />
            }
          >
            <HStack spacing={14} frame={{ maxWidth: "infinity" }}>
              <ZStack frame={{ width: 44, height: 44 }}>
                <Circle fill={palette.accentBlue} />
                <Image
                  systemName="calendar"
                  foregroundStyle="#FFFFFF"
                  font={20}
                />
              </ZStack>
              <VStack alignment="leading" spacing={3}>
                <Text
                  font={19}
                  fontWeight="bold"
                  foregroundStyle={palette.text}
                >
                  {selectedKey === todayKey
                    ? zh
                      ? "今日谜题"
                      : "Today's Puzzle"
                    : zh
                      ? "所选日期"
                      : "Selected Puzzle"}
                </Text>
                <Text font={14} foregroundStyle={palette.textMuted}>
                  {formatSelectedDate(selectedKey)}
                </Text>
              </VStack>
              <Spacer />
              {selectedDone ? (
                <Image
                  systemName="checkmark.circle.fill"
                  foregroundStyle={palette.accentGreen}
                  font={22}
                />
              ) : null}
            </HStack>

            <HStack spacing={8}>
              <Text font={15} foregroundStyle={palette.textMuted}>
                {zh ? "难度" : "Difficulty"}
              </Text>
              <Text
                font={15}
                fontWeight="bold"
                foregroundStyle={selectedMeta.color}
              >
                {zh ? selectedMeta.labelZh : selectedMeta.labelEn}
              </Text>
            </HStack>

            <ZStack
              frame={{
                maxWidth: "infinity",
                minHeight: 48,
                maxHeight: 48,
              }}
              background={palette.accentBlue}
              clipShape={{ type: "rect", cornerRadius: 12 }}
              onTapGesture={() => {
                onPlayDaily(selectedKey)
                dismiss()
              }}
            >
              <Text font={16} fontWeight="bold" foregroundStyle="#FFFFFF">
                {selectedDone
                  ? zh
                    ? "再次挑战"
                    : "Play Again"
                  : zh
                    ? "开始每日挑战"
                    : "Play Today's Challenge"}
              </Text>
            </ZStack>
          </VStack>

          {/* Calendar Grid Card */}
          <VStack
            spacing={14}
            padding={16}
            frame={{ maxWidth: "infinity" }}
            background={palette.card}
            clipShape={{ type: "rect", cornerRadius: 20 }}
            overlay={
              <RoundedRectangle
                cornerRadius={20}
                stroke={{
                  shapeStyle: palette.cardBorder,
                  strokeStyle: { lineWidth: 1 },
                }}
              />
            }
          >
            <HStack
              padding={{ horizontal: 6 }}
              frame={{ maxWidth: "infinity" }}
            >
              <ZStack
                frame={{ width: 34, height: 34 }}
                onTapGesture={goPrevMonth}
              >
                <Image
                  systemName="chevron.left"
                  foregroundStyle={palette.accentBlue}
                  font={16}
                />
              </ZStack>
              <Spacer />
              <Text font={17} fontWeight="bold" foregroundStyle={palette.text}>
                {monthTitle}
              </Text>
              <Spacer />
              <ZStack
                frame={{ width: 34, height: 34 }}
                onTapGesture={goNextMonth}
              >
                <Image
                  systemName="chevron.right"
                  foregroundStyle={palette.accentBlue}
                  font={16}
                />
              </ZStack>
            </HStack>

            <HStack spacing={0} frame={{ maxWidth: "infinity" }}>
              {dayHeaders.map((label) => (
                <Text
                  key={label}
                  font={12}
                  fontWeight="medium"
                  foregroundStyle={palette.textMuted}
                  frame={{ maxWidth: "infinity" }}
                >
                  {label}
                </Text>
              ))}
            </HStack>

            <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
              {weeks.map((week, wi) => (
                <HStack
                  key={`w-${wi}`}
                  spacing={0}
                  frame={{ maxWidth: "infinity" }}
                >
                  {week.map((day, di) => {
                    if (day === null) {
                      return (
                        <ZStack
                          key={`e-${wi}-${di}`}
                          frame={{
                            maxWidth: "infinity",
                            minHeight: 40,
                            maxHeight: 40,
                          }}
                        />
                      )
                    }
                    const key = `${viewYear}-${String(viewMonth + 1).padStart(
                      2,
                      "0"
                    )}-${String(day).padStart(2, "0")}`
                    const isFuture = key > todayKey
                    const isSelected = key === selectedKey
                    const isToday = key === todayKey
                    const isDone = Boolean(completions[key])

                    return (
                      <ZStack
                        key={key}
                        frame={{
                          maxWidth: "infinity",
                          minHeight: 40,
                          maxHeight: 40,
                        }}
                        onTapGesture={() => {
                          if (!isFuture) setSelectedKey(key)
                        }}
                      >
                        {isSelected ? (
                          <Circle
                            fill={palette.actionActiveBg}
                            stroke={{
                              shapeStyle: palette.accentBlue,
                              strokeStyle: { lineWidth: 2 },
                            }}
                            frame={{ width: 36, height: 36 }}
                          />
                        ) : isToday ? (
                          <Circle
                            stroke={{
                              shapeStyle: palette.accentBlue,
                              strokeStyle: { lineWidth: 1.2 },
                            }}
                            frame={{ width: 36, height: 36 }}
                          />
                        ) : null}
                        <VStack spacing={1}>
                          <Text
                            font={15}
                            fontWeight={
                              isSelected || isToday ? "bold" : "medium"
                            }
                            foregroundStyle={
                              isFuture
                                ? palette.textMuted
                                : isDone
                                  ? palette.accentGreen
                                  : isSelected
                                    ? palette.accentBlue
                                    : palette.text
                            }
                            opacity={isFuture ? 0.42 : 1}
                          >
                            {String(day)}
                          </Text>
                          {isDone ? (
                            <Circle
                              fill={palette.accentGreen}
                              frame={{ width: 4, height: 4 }}
                            />
                          ) : null}
                        </VStack>
                      </ZStack>
                    )
                  })}
                </HStack>
              ))}
            </VStack>
          </VStack>
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Statistics Modal                                                           */
/* -------------------------------------------------------------------------- */

export function StatisticsModal(props: {
  palette: Palette
  theme: ThemeMode
  zh: boolean
  stats: GameStats
}) {
  const { palette, theme, zh, stats } = props
  const dismiss = Navigation.useDismiss()
  const difficulties: Difficulty[] = ["easy", "medium", "hard", "expert"]

  const renderMetric = (label: string, val: number) => (
    <VStack spacing={4} frame={{ maxWidth: "infinity" }}>
      <Text font={26} fontWeight="bold" foregroundStyle={palette.text}>
        {String(val)}
      </Text>
      <Text font={13} foregroundStyle={palette.textMuted}>
        {label}
      </Text>
    </VStack>
  )

  return (
    <NavigationStack
      preferredColorScheme={
        theme === "system" ? undefined : palette.isDark ? "dark" : "light"
      }
    >
      <ScrollView
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
        navigationTitle={zh ? "统计" : "Statistics"}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          confirmationAction: (
            <Button title={zh ? "完成" : "Done"} action={() => dismiss()} />
          ),
        }}
      >
        <VStack spacing={14} padding={18} frame={{ maxWidth: "infinity" }}>
          <VStack
            spacing={16}
            padding={18}
            frame={{ maxWidth: "infinity" }}
            background={palette.card}
            clipShape={{ type: "rect", cornerRadius: 18 }}
            overlay={
              <RoundedRectangle
                cornerRadius={18}
                stroke={{
                  shapeStyle: palette.cardBorder,
                  strokeStyle: { lineWidth: 1 },
                }}
              />
            }
          >
            <Text font={20} fontWeight="bold" foregroundStyle={palette.text}>
              {zh ? "总览" : "Overall"}
            </Text>
            <HStack spacing={0} frame={{ maxWidth: "infinity" }}>
              {renderMetric(zh ? "对局" : "Games", stats.totalGames)}
              {renderMetric(zh ? "胜场" : "Wins", stats.wins)}
              {renderMetric(zh ? "完美" : "Perfect", stats.perfectWins)}
              {renderMetric(zh ? "星星" : "Stars", stats.stars)}
            </HStack>
          </VStack>

          {difficulties.map((d) => {
            const meta = DIFFICULTY_META[d]
            const ds = stats.byDifficulty[d]
            const avgTime =
              ds.wins > 0 ? formatTime(ds.totalTime / ds.wins) : "--:--"
            const bestTime =
              ds.bestTime !== null ? formatTime(ds.bestTime) : "--:--"
            const winRate =
              ds.played > 0
                ? `${Math.round((ds.wins / ds.played) * 100)}%`
                : "0%"

            return (
              <VStack
                key={d}
                alignment="leading"
                spacing={10}
                padding={18}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                background={palette.card}
                clipShape={{ type: "rect", cornerRadius: 18 }}
                overlay={
                  <RoundedRectangle
                    cornerRadius={18}
                    stroke={{
                      shapeStyle: palette.cardBorder,
                      strokeStyle: { lineWidth: 1 },
                    }}
                  />
                }
              >
                <Text font={19} fontWeight="bold" foregroundStyle={meta.color}>
                  {zh ? meta.labelZh : meta.labelEn}
                </Text>
                {ds.played === 0 ? (
                  <Text font={14} foregroundStyle={palette.textMuted}>
                    {zh ? "暂无对局记录" : "No games played yet"}
                  </Text>
                ) : (
                  <HStack spacing={0} frame={{ maxWidth: "infinity" }}>
                    <VStack
                      alignment="leading"
                      spacing={2}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}
                    >
                      <Text
                        font={16}
                        fontWeight="bold"
                        foregroundStyle={palette.text}
                      >
                        {`${ds.wins}/${ds.played}`}
                      </Text>
                      <Text font={12} foregroundStyle={palette.textMuted}>
                        {zh ? "胜场" : "Wins"}
                      </Text>
                    </VStack>
                    <VStack
                      alignment="leading"
                      spacing={2}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}
                    >
                      <Text
                        font={16}
                        fontWeight="bold"
                        foregroundStyle={palette.text}
                      >
                        {winRate}
                      </Text>
                      <Text font={12} foregroundStyle={palette.textMuted}>
                        {zh ? "胜率" : "Rate"}
                      </Text>
                    </VStack>
                    <VStack
                      alignment="leading"
                      spacing={2}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}
                    >
                      <Text
                        font={16}
                        fontWeight="bold"
                        foregroundStyle={palette.text}
                      >
                        {bestTime}
                      </Text>
                      <Text font={12} foregroundStyle={palette.textMuted}>
                        {zh ? "最佳" : "Best"}
                      </Text>
                    </VStack>
                    <VStack
                      alignment="leading"
                      spacing={2}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}
                    >
                      <Text
                        font={16}
                        fontWeight="bold"
                        foregroundStyle={palette.text}
                      >
                        {avgTime}
                      </Text>
                      <Text font={12} foregroundStyle={palette.textMuted}>
                        {zh ? "平均" : "Avg"}
                      </Text>
                    </VStack>
                  </HStack>
                )}
              </VStack>
            )
          })}
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Settings Modal (live reactive theme & language)                            */
/* -------------------------------------------------------------------------- */

export function SettingsModal(props: {
  initialSettings: GameSettings
  onChange: (next: GameSettings) => void
}) {
  const { initialSettings, onChange } = props
  const dismiss = Navigation.useDismiss()
  const systemScheme = useColorScheme()
  const systemIsDark = systemScheme !== "light"
  const [local, setLocal] = useState<GameSettings>(initialSettings)

  const palette = getPalette(local.theme, systemIsDark)
  const zh = isZh(local.language)

  const update = (patch: Partial<GameSettings>) => {
    const next = { ...local, ...patch }
    setLocal(next)
    onChange(next)
  }

  const renderToggleRow = (
    icon: string,
    iconBg: string,
    title: string,
    desc: string,
    value: boolean,
    onChanged: (v: boolean) => void,
    showDivider: boolean
  ) => (
    <VStack spacing={0} frame={{ maxWidth: "infinity" }}>
      <Toggle
        value={value}
        onChanged={onChanged}
        toggleStyle="switch"
        padding={{ vertical: 10 }}
      >
        <HStack
          spacing={12}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
        >
          <ZStack frame={{ width: 30, height: 30 }}>
            <Circle fill={iconBg} />
            <Image systemName={icon} foregroundStyle="#FFFFFF" font={14} />
          </ZStack>
          <VStack
            alignment="leading"
            spacing={2}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
          >
            <Text font={16} foregroundStyle={palette.text}>
              {title}
            </Text>
            <Text font={12} foregroundStyle={palette.textMuted}>
              {desc}
            </Text>
          </VStack>
        </HStack>
      </Toggle>
      {showDivider ? (
        <HStack spacing={0} frame={{ maxWidth: "infinity" }}>
          <ZStack frame={{ width: 42, height: 1 }} />
          <ZStack
            frame={{ maxWidth: "infinity", minHeight: 1, maxHeight: 1 }}
            background={palette.divider}
          />
        </HStack>
      ) : null}
    </VStack>
  )

  return (
    <NavigationStack
      preferredColorScheme={
        local.theme === "system" ? undefined : palette.isDark ? "dark" : "light"
      }
    >
      <ScrollView
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
        navigationTitle={zh ? "设置" : "Settings"}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          confirmationAction: (
            <Button title={zh ? "完成" : "Done"} action={() => dismiss()} />
          ),
        }}
      >
        <VStack
          alignment="leading"
          spacing={14}
          padding={18}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
        >
          <Text
            font={13}
            fontWeight="semibold"
            foregroundStyle={palette.textMuted}
            padding={{ horizontal: 6 }}
          >
            {zh ? "外观" : "Appearance"}
          </Text>

          <VStack
            spacing={12}
            padding={16}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            background={palette.card}
            clipShape={{ type: "rect", cornerRadius: 18 }}
            overlay={
              <RoundedRectangle
                cornerRadius={18}
                stroke={{
                  shapeStyle: palette.cardBorder,
                  strokeStyle: { lineWidth: 1 },
                }}
              />
            }
          >
            <HStack
              spacing={12}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
            >
              <ZStack frame={{ width: 30, height: 30 }}>
                <Circle fill="#BF5AF2" />
                <Image
                  systemName="circle.lefthalf.filled"
                  foregroundStyle="#FFFFFF"
                  font={14}
                />
              </ZStack>
              <VStack alignment="leading" spacing={2}>
                <Text font={16} foregroundStyle={palette.text}>
                  {zh ? "外观主题" : "Appearance"}
                </Text>
                <Text font={12} foregroundStyle={palette.textMuted}>
                  {zh
                    ? "选择浅色、深色或护眼纸张"
                    : "Choose light, dark, or sepia"}
                </Text>
              </VStack>
              <Spacer />
            </HStack>

            <Picker
              title={zh ? "外观主题" : "Appearance"}
              value={local.theme}
              onChanged={(v) => update({ theme: v as ThemeMode })}
              pickerStyle="segmented"
            >
              <Text tag="system">{zh ? "跟随" : "System"}</Text>
              <Text tag="light">{zh ? "浅色" : "Light"}</Text>
              <Text tag="dark">{zh ? "深色" : "Dark"}</Text>
              <Text tag="sepia">{zh ? "护眼" : "Sepia"}</Text>
            </Picker>

            <ZStack
              frame={{ maxWidth: "infinity", minHeight: 1, maxHeight: 1 }}
              background={palette.divider}
            />

            <HStack
              spacing={12}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
            >
              <ZStack frame={{ width: 30, height: 30 }}>
                <Circle fill={palette.accentBlue} />
                <Image systemName="globe" foregroundStyle="#FFFFFF" font={14} />
              </ZStack>
              <Text font={16} foregroundStyle={palette.text}>
                {zh ? "语言" : "Language"}
              </Text>
              <Spacer />
              <Picker
                title={zh ? "语言" : "Language"}
                pickerStyle="menu"
                value={local.language}
                onChanged={(v) => update({ language: v as LanguageMode })}
              >
                <Text tag="system">{zh ? "跟随系统" : "System"}</Text>
                <Text tag="en">English</Text>
                <Text tag="zh">简体中文</Text>
              </Picker>
            </HStack>
          </VStack>

          <Text
            font={13}
            fontWeight="semibold"
            foregroundStyle={palette.textMuted}
            padding={{ horizontal: 6, top: 4 }}
          >
            {zh ? "游戏设置" : "Game Settings"}
          </Text>

          <VStack
            spacing={0}
            padding={{ horizontal: 16, vertical: 6 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            background={palette.card}
            clipShape={{ type: "rect", cornerRadius: 18 }}
            overlay={
              <RoundedRectangle
                cornerRadius={18}
                stroke={{
                  shapeStyle: palette.cardBorder,
                  strokeStyle: { lineWidth: 1 },
                }}
              />
            }
          >
            {renderToggleRow(
              "number",
              "#0A84FF",
              zh ? "高亮相同数字" : "Highlight Same Numbers",
              zh
                ? "高亮显示与所选数字相同的格子"
                : "Highlight cells with the same value",
              local.highlightSame,
              (v) => update({ highlightSame: v }),
              true
            )}
            {renderToggleRow(
              "square.grid.3x3.fill",
              "#BF5AF2",
              zh ? "高亮行/列/宫" : "Highlight Row/Column/Box",
              zh
                ? "选中时高亮相关行列与宫格"
                : "Highlight related cells when selecting",
              local.highlightRelated,
              (v) => update({ highlightRelated: v }),
              true
            )}
            {renderToggleRow(
              "exclamationmark.triangle.fill",
              "#FF453A",
              zh ? "显示错误" : "Show Mistakes",
              zh ? "用红色标出错误数字" : "Highlight incorrect numbers in red",
              local.showMistakes,
              (v) => update({ showMistakes: v }),
              true
            )}
            {renderToggleRow(
              "wand.and.stars",
              "#FF9F0A",
              zh ? "自动清除笔记" : "Auto-Remove Notes",
              zh
                ? "填入数字时移除相关候选笔记"
                : "Remove notes when placing a number",
              local.autoRemoveNotes,
              (v) => update({ autoRemoveNotes: v }),
              true
            )}
            {renderToggleRow(
              "clock.fill",
              "#5E5CE6",
              zh ? "显示计时器" : "Show Timer",
              zh ? "在游戏过程中显示用时" : "Display elapsed time during play",
              local.showTimer,
              (v) => update({ showTimer: v }),
              true
            )}
            {renderToggleRow(
              "iphone.radiowaves.left.and.right",
              "#636366",
              zh ? "关闭触感反馈" : "Mute Haptics",
              zh ? "关闭游戏内震动反馈" : "Disable in-game haptic feedback",
              local.muteSounds,
              (v) => update({ muteSounds: v }),
              false
            )}
          </VStack>
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Achievements Modal                                                         */
/* -------------------------------------------------------------------------- */

export function AchievementsModal(props: {
  palette: Palette
  theme: ThemeMode
  zh: boolean
  unlockedIds: string[]
}) {
  const { palette, theme, zh, unlockedIds } = props
  const dismiss = Navigation.useDismiss()

  const rows: Array<[(typeof ACHIEVEMENTS)[0], (typeof ACHIEVEMENTS)[0] | null]> = []
  for (let i = 0; i < ACHIEVEMENTS.length; i += 2) {
    rows.push([ACHIEVEMENTS[i], ACHIEVEMENTS[i + 1] ?? null])
  }

  const renderCard = (def: (typeof ACHIEVEMENTS)[0]) => {
    const unlocked = unlockedIds.includes(def.id)
    return (
      <VStack
        key={def.id}
        spacing={10}
        padding={14}
        frame={{ maxWidth: "infinity", minHeight: 164, maxHeight: 164 }}
        background={palette.card}
        clipShape={{ type: "rect", cornerRadius: 18 }}
        overlay={
          <RoundedRectangle
            cornerRadius={18}
            stroke={{
              shapeStyle: unlocked ? palette.accentYellow : palette.cardBorder,
              strokeStyle: { lineWidth: unlocked ? 1.5 : 1 },
            }}
          />
        }
      >
        <ZStack frame={{ width: 52, height: 52 }}>
          <Circle
            fill={unlocked ? palette.accentYellow : palette.cardElevated}
          />
          <Image
            systemName={def.icon}
            foregroundStyle={unlocked ? "#000000" : palette.textMuted}
            font={22}
          />
        </ZStack>
        <Text
          font={15}
          fontWeight="bold"
          foregroundStyle={unlocked ? palette.text : palette.textMuted}
          lineLimit={1}
        >
          {zh ? def.titleZh : def.titleEn}
        </Text>
        <Text
          font={12}
          foregroundStyle={palette.textMuted}
          multilineTextAlignment="center"
          lineLimit={2}
        >
          {zh ? def.descZh : def.descEn}
        </Text>
      </VStack>
    )
  }

  return (
    <NavigationStack
      preferredColorScheme={
        theme === "system" ? undefined : palette.isDark ? "dark" : "light"
      }
    >
      <ScrollView
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
        navigationTitle={zh ? "成就" : "Achievements"}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          confirmationAction: (
            <Button title={zh ? "完成" : "Done"} action={() => dismiss()} />
          ),
        }}
      >
        <VStack spacing={16} padding={18} frame={{ maxWidth: "infinity" }}>
          <HStack spacing={20} padding={{ vertical: 8 }}>
            <VStack spacing={4}>
              <Text font={32} fontWeight="bold" foregroundStyle={palette.text}>
                {String(unlockedIds.length)}
              </Text>
              <Text font={13} foregroundStyle={palette.textMuted}>
                {zh ? "已解锁" : "Unlocked"}
              </Text>
            </VStack>
            <Text font={28} foregroundStyle={palette.textMuted}>
              /
            </Text>
            <VStack spacing={4}>
              <Text
                font={32}
                fontWeight="bold"
                foregroundStyle={palette.textMuted}
              >
                {String(ACHIEVEMENTS.length)}
              </Text>
              <Text font={13} foregroundStyle={palette.textMuted}>
                {zh ? "总数" : "Total"}
              </Text>
            </VStack>
          </HStack>

          <VStack spacing={12} frame={{ maxWidth: "infinity" }}>
            {rows.map(([left, right], idx) => (
              <HStack
                key={`ach-r-${idx}`}
                spacing={12}
                frame={{ maxWidth: "infinity" }}
              >
                {renderCard(left)}
                {right ? (
                  renderCard(right)
                ) : (
                  <ZStack
                    frame={{
                      maxWidth: "infinity",
                      minHeight: 164,
                      maxHeight: 164,
                    }}
                  />
                )}
              </HStack>
            ))}
          </VStack>
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}
