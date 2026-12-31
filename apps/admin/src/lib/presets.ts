import type { SettingViewName } from '@/api/generated/api'

export type PresetKey = 'lean' | 'standard' | 'strict'
type Preset = { label: string; hint: string; levels: Partial<Record<SettingViewName, number>> }

/** Mức nào mẫu nào cũng phải nói, để đổi qua lại không sót lại mức của mẫu trước. */
export const PRESET_KEYS = [
  'SHOW_KITCHEN',
  'COOK_START',
  'SERVE_FIRST',
  'CLOSE_WHEN_PAID',
  'LATE_CANCEL',
  'PETTY_CASH',
] as const satisfies SettingViewName[]

/** docs/specs/TEN-12, quy tắc 9. Mẫu Chuẩn là mức sẵn có của máy chủ, nên không ghi số ở đây. */
export const PRESETS: Record<PresetKey, Preset> = {
  lean: {
    label: 'Gọn, 1–3 người',
    hint: 'Không dùng màn hình bếp. Hủy món khỏi chờ duyệt, chi vặt tới 200.000 ₫.',
    levels: {
      SHOW_KITCHEN: 0,
      COOK_START: 0,
      SERVE_FIRST: 0,
      CLOSE_WHEN_PAID: 1,
      LATE_CANCEL: 1,
      PETTY_CASH: 200_000,
    },
  },
  standard: {
    label: 'Chuẩn',
    hint: 'Có màn hình bếp. Thu đủ thì bàn tự đóng.',
    levels: {},
  },
  strict: {
    label: 'Chặt, có quản lý trực',
    hint: 'Phải ghi đã mang ra, đóng bàn bằng tay, việc nào cũng chờ duyệt.',
    levels: {
      SHOW_KITCHEN: 1,
      COOK_START: 1,
      SERVE_FIRST: 1,
      CLOSE_WHEN_PAID: 0,
      LATE_CANCEL: 0,
      PETTY_CASH: 0,
    },
  },
}
