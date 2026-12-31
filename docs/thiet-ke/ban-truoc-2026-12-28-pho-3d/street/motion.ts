import type { Mesh, Vector3 } from 'three'
import type { Stall } from './stall'

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const out = (v: number) => 1 - (1 - clamp(v)) ** 3
const smooth = (v: number) => {
  const t = clamp(v)
  return t * t * (3 - 2 * t)
}
/** Rơi rồi nảy hai nhịp nhỏ dần. Trả về độ cao còn lại, từ 1 về 0. */
function fall(v: number) {
  if (v <= 0) return 1
  if (v >= 1) return 0
  if (v < 0.5) return 1 - (v / 0.5) ** 2
  if (v < 0.8) return 0.09 * (1 - ((v - 0.65) / 0.15) ** 2)
  return 0.02 * (1 - ((v - 0.9) / 0.1) ** 2)
}

/** Cử động của từng món, theo số giây kể từ lúc máy quay tới tiệm. Tên món do bake.py đặt. */
const moves: Record<string, (m: Mesh, home: Vector3, t: number, no: number) => void> = {
  drop(m, home, t, no) {
    const v = (t - no * 0.16) / 0.95
    m.visible = v > 0
    m.position.y = home.y + 0.55 * fall(v)
    m.rotation.set((1 - out(v)) * 2.4, (1 - out(v)) * (no % 2 ? -3 : 3), 0)
  },
  shirt(m, home, t, no) {
    const v = (t - no * 0.13) / 0.6
    m.visible = v > 0
    m.position.y = home.y + 0.4 * (1 - out(v)) ** 1.6
    m.rotation.y = (1 - out(v)) * (no % 2 ? -0.5 : 0.5)
  },
  glasses(m, home, t) {
    const v = (t - 1) / 0.7
    m.visible = v > 0
    m.position.y = home.y + 0.25 * (1 - out(v))
    m.rotation.x = (1 - out(v)) * -0.8
  },
  /** Nắp phin nhấc lên cho hơi bay ra, mỗi 6 giây một lần. */
  lid(m, home, t) {
    const v = (t % 6) - 0.5
    const up = smooth(v / 0.7) * (1 - smooth((v - 1.6) / 0.6))
    m.position.set(home.x + up * 0.03, home.y + up * 0.045, home.z)
    m.rotation.z = -up * 0.5
  },
  /** Đôi đũa nhấc lên, gõ hai cái rồi nằm xuống. */
  stick(m, home, t, no) {
    const up = smooth((t - 0.2) / 0.5) * (1 - smooth((t - 2) / 0.6))
    const tap = up * Math.max(0, Math.sin((t - 0.8) * 9)) * (t > 0.8 && t < 1.85 ? 1 : 0)
    m.position.y = home.y + up * 0.06
    m.rotation.set(0, (no ? 1 : -1) * up * (0.09 - tap * 0.075), up * 0.22)
  },
  press(m, home, t, no) {
    const s = t - 0.35 - no * 0.35
    const push = s > 0 && s < 1.4 ? Math.sin((s / 0.7) * Math.PI) ** 2 : 0
    m.position.y = home.y - push * 0.012
  },
  cap(m, home, t, no) {
    const s = t - 1 - no * 0.3
    const up = smooth(s / 0.6) * (1 - smooth((s - 1.1) / 0.6))
    m.position.y = home.y + up * 0.05
    m.rotation.y = up * 3
  },
  chair(m, _home, t) {
    m.rotation.y = (1 - out(t / 2.4)) * -1.1 + Math.sin(t * 0.6) * 0.04 * out(t / 3)
  },
}

export function play(stall: Stall, t: number) {
  for (const [who, mesh] of stall.actors) {
    const [kind = '', no = '0'] = who.split('-')
    moves[kind]?.(mesh, mesh.userData.home as Vector3, t, Number(no))
  }
}
