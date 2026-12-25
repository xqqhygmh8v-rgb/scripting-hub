// SkyDeck · 日落倒计时 Live Activity（独立文件注册，Scripting 官方要求）
// 文档：https://scriptingapp.github.io/guide/LiveActivity
// contentState 必须 JSON 可序列化：文案由主脚本按当前语言预先拼好传入，
// 倒计时用系统 TimerIntervalLabel 自行走字，JS 不需要常驻刷新。
// 本文件只渲染状态，不联网、不定位。

import {
  HStack,
  Image,
  LiveActivity,
  LiveActivityUI,
  LiveActivityUIExpandedBottom,
  LiveActivityUIExpandedCenter,
  Text,
  TimerIntervalLabel,
  VStack,
  type LiveActivityUIBuilder,
} from "scripting";

export type SunsetState = {
  /** 地点名 */
  place: string;
  /** 标题文案（已本地化，如「距日落」） */
  title: string;
  /** 日落时刻文案（已本地化，如「日落 17:03」） */
  sunsetLabel: string;
  /** 倒计时起点（ms 时间戳） */
  startMs: number;
  /** 日落时刻（ms 时间戳） */
  sunsetMs: number;
};

function ContentView(state: SunsetState) {
  return (
    <HStack spacing={10}>
      <Image systemName="sunset.fill" foregroundStyle="systemOrange" />
      <VStack alignment="leading" spacing={2}>
        <Text fontWeight="semibold">{`${state.title} · ${state.place}`}</Text>
        <Text foregroundStyle="secondaryLabel">{state.sunsetLabel}</Text>
      </VStack>
      <TimerIntervalLabel from={state.startMs} to={state.sunsetMs} countsDown={true} showsHours={true} />
    </HStack>
  );
}

const builder: LiveActivityUIBuilder<SunsetState> = (state) => (
  <LiveActivityUI
    content={<ContentView {...state} />}
    compactLeading={<Image systemName="sunset.fill" foregroundStyle="systemOrange" />}
    compactTrailing={
      <TimerIntervalLabel from={state.startMs} to={state.sunsetMs} countsDown={true} showsHours={true} />
    }
    minimal={<Image systemName="sunset.fill" foregroundStyle="systemOrange" />}
  >
    <LiveActivityUIExpandedCenter>
      <ContentView {...state} />
    </LiveActivityUIExpandedCenter>
    <LiveActivityUIExpandedBottom>
      <Text foregroundStyle="secondaryLabel">{`${state.place} · ${state.sunsetLabel}`}</Text>
    </LiveActivityUIExpandedBottom>
  </LiveActivityUI>
);

export const SunsetLiveActivity = LiveActivity.register("SkyDeckSunset", builder);
