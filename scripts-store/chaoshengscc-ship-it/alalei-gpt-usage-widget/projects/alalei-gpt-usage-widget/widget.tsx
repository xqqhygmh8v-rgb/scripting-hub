import {
  Widget,
  ZStack,
  VStack,
  HStack,
  Image,
  Text,
  Capsule,
} from 'scripting'
import { loadConfig, loadCache, saveCache, bgPath, UsageCache } from './config'
import { fetchUsage } from './api'
import {
  remainingPercent,
  resetInLabel,
  resetAtLabel,
  tokenExp,
  UsageWindow,
} from './util'

const INK = '#1B2A4A'
const SUB = '#7C8DB0'
const BLUE = '#2F7CF6'
const TRACK = '#D9E4F8'
const RED = '#D64541'
const AMBER = '#E67E22'

function loadBg() {
  return UIImage.fromFile(bgPath)
}

function fmtClock(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** 一个限额窗：标题行 + 进度条 + 重置文案，普通流式排版（不再绝对定位，避免互相遮挡） */
function WindowBlock({
  title,
  window,
  resetText,
  scale,
}: {
  title: string
  window: UsageWindow | null
  resetText: string
  scale: number
}) {
  const remain = remainingPercent(window)
  const barColor = remain === null ? TRACK : remain <= 10 ? RED : remain <= 25 ? AMBER : BLUE
  return (
    <VStack alignment={'leading'} spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <HStack spacing={scale * 0.035} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Text font={scale * 0.054} fontWeight={'semibold'} foregroundStyle={INK} lineLimit={1}>
          {title}
        </Text>
        <Text font={scale * 0.054} fontWeight={'bold'} foregroundStyle={barColor} lineLimit={1}>
          {remain === null ? '--' : `剩余 ${remain}%`}
        </Text>
      </HStack>
      <ZStack
        alignment={'leading'}
        padding={{ top: scale * 0.024 }}
        frame={{ width: scale * 0.86, height: scale * 0.064 }}
      >
        <Capsule fill={TRACK} frame={{ width: scale * 0.86, height: scale * 0.064 }} />
        {remain !== null && remain > 0 ? (
          <Capsule
            fill={barColor}
            frame={{
              width: Math.max(scale * 0.86 * (remain / 100), scale * 0.064),
              height: scale * 0.064,
            }}
          />
        ) : (
          <ZStack />
        )}
      </ZStack>
      <Text font={scale * 0.036} foregroundStyle={SUB} padding={{ top: scale * 0.016 }} lineLimit={1}>
        {resetText}
      </Text>
    </VStack>
  )
}

function WidgetView({
  cache,
  status,
}: {
  cache: UsageCache | null
  status: '在线' | '缓存' | '未设置' | 'token过期'
}) {
  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const bg = loadBg()
  const five = cache?.windows.fiveHour ?? null
  const weekly = cache?.windows.weekly ?? null
  const statusColor = status === '在线' ? BLUE : status === 'token过期' ? RED : AMBER

  return (
    <ZStack alignment={'topLeading'}>
      <Image image={bg!} resizable frame={{ width: W, height: H }} clipped />

      {/* 状态徽标：右上角绝对定位（单元素，不与流式内容冲突） */}
      <ZStack
        padding={{ top: H * 0.055, trailing: W * 0.06 }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topTrailing' }}
      >
        <HStack
          spacing={W * 0.014}
          padding={{ vertical: H * 0.012, horizontal: W * 0.028 }}
          background={{
            style: 'rgba(255,255,255,0.8)',
            shape: { type: 'rect', cornerRadius: W * 0.04 },
          }}
        >
          <Capsule fill={statusColor} frame={{ width: W * 0.022, height: W * 0.022 }} />
          <Text font={W * 0.036} fontWeight={'semibold'} foregroundStyle={statusColor} lineLimit={1}>
            {status}
          </Text>
        </HStack>
      </ZStack>

      {/* 主体：单列流式布局，从上到下排满 */}
      <VStack
        alignment={'leading'}
        spacing={0}
        padding={{ top: H * 0.05, leading: W * 0.07, trailing: W * 0.07 }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <HStack spacing={W * 0.03} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={W * 0.068} fontWeight={'heavy'} foregroundStyle={INK} lineLimit={1}>
            GPT 用量
          </Text>
          <Text font={W * 0.038} foregroundStyle={SUB} lineLimit={1}>
            Codex{cache?.planType ? ` · ${cache.planType}` : ''}
          </Text>
        </HStack>

        {cache ? (
          <VStack alignment={'leading'} spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <VStack padding={{ top: H * 0.055 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
              <WindowBlock
                title="5 小时限额"
                window={five}
                resetText={five ? resetInLabel(five) : '暂无数据'}
                scale={W}
              />
            </VStack>
            <VStack padding={{ top: H * 0.05 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
              <WindowBlock
                title="每周限额"
                window={weekly}
                resetText={weekly ? resetAtLabel(weekly) : '暂无数据'}
                scale={W}
              />
            </VStack>

            {/* 底部信息沉到左下角，避开右下角的机器人插画 */}
            <VStack padding={{ top: H * 0.14 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
              <Capsule fill={'rgba(27,42,74,0.10)'} frame={{ width: W * 0.44, height: 1 }} />
            </VStack>

            <VStack alignment={'leading'} spacing={0} padding={{ top: H * 0.028 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
              <Text font={W * 0.044} fontWeight={'semibold'} foregroundStyle={INK} lineLimit={1}>
                完全重置 ×{cache.resets.length}
              </Text>
              <Text font={W * 0.037} foregroundStyle={SUB} padding={{ top: H * 0.014 }} lineLimit={1}>
                {cache.resets.length > 0 && cache.resets[0].expiresLabel
                  ? `最近 ${cache.resets[0].expiresLabel} 到期`
                  : '暂无存着的重置'}
              </Text>
              <Text font={W * 0.037} foregroundStyle={SUB} padding={{ top: H * 0.01 }} lineLimit={1}>
                剩余额度 {cache.creditsBalance ?? '--'} · 更新 {fmtClock(cache.updatedAt)}
              </Text>
            </VStack>
          </VStack>
        ) : (
          <VStack alignment={'leading'} spacing={0} padding={{ top: H * 0.08 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <Text font={W * 0.052} fontWeight={'semibold'} foregroundStyle={INK} lineLimit={1}>
              {status === 'token过期' ? 'token 已过期' : '还没设置 token'}
            </Text>
            <Text font={W * 0.038} foregroundStyle={SUB} padding={{ top: H * 0.015 }} lineLimit={2}>
              点开脚本，按设置页步骤粘贴 ChatGPT 登录 token
            </Text>
          </VStack>
        )}
      </VStack>
    </ZStack>
  )
}

const REFRESH_MINUTES = 30

async function present() {
  const config = loadConfig()
  let cache = loadCache()
  let status: '在线' | '缓存' | '未设置' | 'token过期' = cache ? '缓存' : '未设置'

  if (config.accessToken.trim()) {
    const exp = tokenExp(config.accessToken)
    if (exp && exp * 1000 < Date.now()) {
      status = 'token过期'
    } else {
      const r = await fetchUsage(config.accessToken, config.accountId)
      if (r.ok) {
        cache = r.cache
        saveCache(r.cache)
        status = '在线'
      } else if (r.reason === 'expired') {
        status = 'token过期'
      }
    }
  }

  Widget.present(<WidgetView cache={cache} status={status} />, {
    reloadPolicy: {
      policy: 'after',
      date: new Date(Date.now() + REFRESH_MINUTES * 60 * 1000),
    },
  })
}

present()
