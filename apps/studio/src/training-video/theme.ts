import { Easing } from 'remotion'
import type { RoleKey } from './types'

/**
 * Brand palette grounded in Omnistock's design system (`omnistock-design` SKILL.md):
 * - Light indigo-tinted canvas (#f4f5fb) — NO dark-navy neon template.
 * - App indigo (#4652e0), Logo indigo (#323dd1), Ink (#020558).
 * - Warn (#b45309) for shortage/approval/alert moments.
 */
export const COLORS = {
  bg: '#f4f5fb',
  bgDeep: '#e9ecf8',
  surface: '#ffffff',
  surfaceMuted: '#f7f8fd',
  primary: '#4652e0',
  primaryLogo: '#323dd1',
  primarySoft: '#e8eafe',
  primaryTint: '#eef0ff',
  ink: '#020558',
  text: '#141738',
  textMuted: '#4e5478',
  textSubtle: '#767c9d',
  line: '#dde1f0',
  warn: '#b45309',
  warnBg: '#fef3c7',
  warnBorder: '#f5d08a',
  emerald: '#0f766e',
  emeraldBg: '#e6f6f4',
  emeraldBorder: '#99dcd5',
  rose: '#be123c',
  roseBg: '#ffe4e9',
} as const

export const ROLE_META: Record<
  RoleKey,
  { label: string; color: string; soft: string; border: string }
> = {
  'tong-quan': {
    label: 'Toàn hệ thống',
    color: COLORS.primaryLogo,
    soft: COLORS.primarySoft,
    border: '#c7ccfc',
  },
  'quan-tri': {
    label: 'Quản trị · Chủ quán',
    color: '#323dd1',
    soft: '#e8eafe',
    border: '#c3c9fc',
  },
  'nhan-vien': {
    label: 'Nhân viên · Thu ngân',
    color: '#0f766e',
    soft: '#e5f5f3',
    border: '#a5ddd6',
  },
  bep: {
    label: 'Bếp & Bar',
    color: '#b45309',
    soft: '#fef3c7',
    border: '#f5d08a',
  },
  'khach-hang': {
    label: 'Khách hàng · QR',
    color: '#4f46e5',
    soft: '#ecebfe',
    border: '#cbc8fb',
  },
}

/**
 * Motion Personality: Corporate / Premium (from LottieFiles/motion-design-skill):
 * - Clean, decisive deceleration on entrance
 * - Smooth acceleration on exit
 * - No linear spatial motion, subtle overshoot (0–3%)
 */
export const MOTION = {
  enterEase: Easing.bezier(0.05, 0.7, 0.1, 1),
  standardEase: Easing.bezier(0.2, 0, 0, 1),
  exitEase: Easing.bezier(0.3, 0, 1, 1),
  softEase: Easing.inOut(Easing.cubic),
  enterFrames: 18,
  exitFrames: 10,
  staggerFrames: 5, // ~167ms @ 30fps — stays well inside 500ms budget
  springConfig: { damping: 24, stiffness: 160, mass: 0.9 },
} as const

export const FONT_FAMILY = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", Inter, system-ui, sans-serif'

export const SHADOWS = {
  window: '0 24px 64px -20px rgba(2, 5, 88, 0.20), 0 4px 16px -4px rgba(2, 5, 88, 0.08)',
  phone: '0 28px 60px -18px rgba(2, 5, 88, 0.28), 0 8px 20px -6px rgba(2, 5, 88, 0.12)',
  card: '0 10px 28px -12px rgba(2, 5, 88, 0.12), 0 1px 4px rgba(2, 5, 88, 0.05)',
  pill: '0 6px 20px -8px rgba(50, 61, 209, 0.22)',
} as const
