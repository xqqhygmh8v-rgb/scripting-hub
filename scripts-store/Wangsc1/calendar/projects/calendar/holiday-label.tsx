import { Text } from 'scripting'
import type { holidayTextLayout } from './calendar-geometry'
import { rest, work } from './theme'

// 使用原生默认字重；字框与今日/选中底形在布局时已经分开，无需遮罩。
export function holidayLabel(g: ReturnType<typeof holidayTextLayout>, off: boolean, left = 0, top = 0) {
  return <Text font={g.font} foregroundStyle={off ? rest : work} lineLimit={1} fixedSize
    position={{ x: left + g.x, y: top + g.y }}>{off ? '休' : '班'}</Text>
}
