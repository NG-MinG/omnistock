import { Quaternion } from 'three'
import type { Actor, Stall } from './stall'

const clamp = (v: number) => Math.min(1, Math.max(0, v))
export const smooth = (v: number) => {
  const t = clamp(v)
  return t * t * (3 - 2 * t)
}
const flat = new Quaternion()
const nod = new Quaternion()

/** Cử động riêng lúc đã nằm yên, theo giây. Tên món do bake.py đặt. */
const idle: Record<string, (a: Actor, t: number, no: number) => void> = {
  /** Nắp phin nhấc lên cho hơi bay ra, mỗi 6 giây một lần. */
  lid({ mesh, lift }, t) {
    const v = (t % 6) - 2.5
    const up = smooth(v / 0.7) * (1 - smooth((v - 1.6) / 0.6)) * (1 - lift.value)
    mesh.position.x += up * 0.03
    mesh.position.y += up * 0.045
    mesh.rotateZ(-up * 0.5)
  },
  press({ mesh, lift }, t, no) {
    const s = (t % 7) - 3 - no * 0.35
    const push = s > 0 && s < 1.4 ? Math.sin((s / 0.7) * Math.PI) ** 2 : 0
    mesh.position.y -= push * 0.012 * (1 - lift.value)
  },
}

/** Đặt mọi món của tiệm theo mức bay `up`: 0 là nằm đúng chỗ, 1 là lơ lửng hết. */
export function play(stall: Stall, up: number, t: number) {
  stall.lift.value = smooth(up)
  let i = 0
  for (const [who, actor] of stall.actors) {
    const { mesh, home, away, turn, order, lift } = actor
    // Món trên cùng bay trước, về sau cùng.
    const v = smooth(up * 1.55 - order * 0.55)
    lift.value = v
    i++
    const bob = v * Math.sin(t * 1.1 + i * 1.7) * 0.05
    mesh.position.copy(home).addScaledVector(away, v * (1 + bob))
    mesh.quaternion.slerpQuaternions(flat, turn, v)
    if (v > 0) mesh.quaternion.multiply(nod.set(bob * 0.6, bob, 0, 1).normalize())
    const [kind = '', no = '0'] = who.split('-')
    idle[kind]?.(actor, t, Number(no))
  }
}
