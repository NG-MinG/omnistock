import type { SettingView, SettingViewName, StoreView } from '@/api/generated/api'
import type { Line } from '@/features/people/trade-choice'
import { PRESET_KEYS, PRESETS, type PresetKey } from '@/lib/presets'
import { inheritedOf, levelOf } from './draft'

export type Answers = {
  line?: Line
  crew?: PresetKey
  online?: 'web' | 'channels' | 'both' | 'none'
  /** Giờ chốt ngày. */
  close?: string
}
export type Question = keyof Answers

export type Now = { line: Line | null; dayClosesAt: number }

/** Đã có ngành thì không hỏi lại (docs/specs/TEN-16, quy tắc 1). */
export const questionsFor = (now: Now): Question[] => [
  ...(now.line ? [] : (['line'] as const)),
  'crew',
  'online',
  'close',
]

type Level = readonly [SettingViewName, number]

/** Mức mà các câu trả lời muốn có. Mức không nằm trong câu hỏi thì không nhắc tới. */
export function levelsFor(all: SettingView[], a: Answers): Level[] {
  const levels: Level[] = []
  if (a.crew) {
    const { levels: wanted } = PRESETS[a.crew]
    for (const name of PRESET_KEYS) {
      const standard = all.find((s) => s.name === name)?.standard
      const value = wanted[name] ?? standard
      if (value !== undefined) levels.push([name, value])
    }
  }
  if (a.online) {
    levels.push(['SHOW_WEB_ORDERS', a.online === 'web' || a.online === 'both' ? 1 : 0])
    levels.push(['SHOW_CHANNELS', a.online === 'channels' || a.online === 'both' ? 1 : 0])
  }
  return levels
}

export type LevelStep = {
  setting: SettingView
  from: number
  to: number
  /** Cửa hàng đặt riêng khác mức mới nên không theo. */
  apart: string[]
}

/** Chỉ những mức thật sự đổi, xét ở mức chung của cả cửa hàng. */
export const stepsFor = (all: SettingView[], levels: Level[], stores: StoreView[]): LevelStep[] =>
  levels.flatMap(([name, to]) => {
    const setting = all.find((s) => s.name === name)
    if (!setting) return []
    const from = Number(levelOf(setting, '', {}))
    if (from === to) return []
    const apart = setting.stores
      .filter((o) => o.value !== to)
      .flatMap((o) => stores.find((s) => s.id === o.storeId)?.name ?? [])
    return [{ setting, from, to, apart }]
  })

/** Đúng mặc định thì bỏ mức riêng, như khi sửa tay. */
export const changesFor = (all: SettingView[], wanted: LevelStep[]) =>
  wanted.flatMap(({ setting: { name }, to }) => {
    const setting = all.find((s) => s.name === name)
    if (!setting || levelOf(setting, '', {}) === to) return []
    return [{ name, value: to === inheritedOf(setting, '') ? null : to }]
  })
