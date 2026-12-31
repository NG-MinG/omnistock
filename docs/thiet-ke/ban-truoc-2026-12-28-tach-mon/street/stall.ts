import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three'

type Triple = [number, number, number]
interface Part {
  tex: string
  who: string
  first: number
  verts: number
  start: number
  count: number
  low: Triple
  high: Triple
  paper?: [number, number][]
}
export interface Head {
  low: Triple
  size: Triple
  verts: number
  count: number
  big: boolean
  /** Mép trái, mép phải của tiệm. */
  span: [number, number]
  eye: Triple
  look: Triple
  /** Cao, rộng của khung hình ở khoảng cách 1 mét. */
  tall: number
  wide: number
  parts: Part[]
  pins: Record<string, Triple>
  /** Tư thế lúc món bay lên: dời x y z, xoay (quaternion), thứ tự từ 0 (bay trước) tới 1. */
  flight: Record<string, [number, number, number, number, number, number, number, number]>
}
/** Món tự chuyển động: chỗ nằm, chỗ bay, và ánh sáng của nó đang ở lượt nào. */
export interface Actor {
  mesh: Mesh
  home: Vector3
  away: Vector3
  turn: Quaternion
  order: number
  lift: { value: number }
}
export interface Stall {
  name: string
  head: Head
  group: Group
  actors: Map<string, Actor>
  /** Mức bay chung của tiệm, cho tường và mặt bàn. */
  lift: { value: number }
  textures: Texture[]
  paper?: Mesh
}

/** Đọc tệp do apps/studio/blender/bake.py xuất: phần đầu JSON, rồi vị trí, toạ độ bề mặt, tam giác. */
async function read(url: string) {
  const got = await fetch(url)
  if (!got.ok) throw new Error(`${url}: ${got.status}`)
  const data = await got.arrayBuffer()
  const size = new DataView(data).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))) as Head
  let at = 4 + size
  const position = new Uint16Array(data, at, head.verts * 4)
  at += position.byteLength
  const uv = new Uint16Array(data, at, head.verts * 2)
  at += uv.byteLength
  const index = head.big
    ? new Uint32Array(data, at, head.count)
    : new Uint16Array(data, at, head.count)
  return { head, position, uv, index }
}

const images = new TextureLoader()

/** Mỗi bề mặt có hai bản ánh sáng, lúc nằm yên và lúc đang bay; `lift` trộn giữa hai bản. */
function lit(map: Texture, air: Texture | undefined, lift: { value: number }) {
  const skin = new MeshBasicMaterial({ map })
  if (!air) return skin
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.air = { value: air }
    shader.uniforms.lift = lift
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform sampler2D air;\nuniform float lift;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        'diffuseColor *= mix(texture2D(map, vMapUv), texture2D(air, vMapUv), lift);',
      )
  }
  return skin
}

export async function loadStall(name: string, small: boolean, anisotropy: number): Promise<Stall> {
  const { head, position, uv, index } = await read(`/stalls/${name}.bin`)
  const names = [...new Set(head.parts.map((p) => p.tex))]
  const flies = Object.keys(head.flight).length > 0
  const load = async (file: string) => {
    const map = await images.loadAsync(`/stalls/${name}-${file}${small ? '-s' : ''}.webp`)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = anisotropy
    return map
  }
  const calmMaps = new Map<string, Texture>()
  const airMaps = new Map<string, Texture>()
  await Promise.all(
    names.flatMap((t) => [
      load(t).then((map) => calmMaps.set(t, map)),
      ...(flies && t !== 'pier' ? [load(`${t}-air`).then((map) => airMaps.set(t, map))] : []),
    ]),
  )
  const lift = { value: 0 }
  const skin = (tex: string, by: { value: number }) => {
    const map = calmMaps.get(tex)
    if (!map) throw new Error(`${name}: thiếu ${tex}`)
    return lit(map, airMaps.get(tex), by)
  }
  const places = new InterleavedBuffer(position, 4)
  const surface = new BufferAttribute(uv, 2, true)

  const group = new Group()
  const actors = new Map<string, Actor>()
  let paper: Mesh | undefined
  for (const part of head.parts) {
    const geometry = new BufferGeometry()
    const middle = part.low.map((v, k) => (v + (part.high[k] ?? 0)) / 2) as Triple
    // Vật tự chuyển động xoay quanh chân của nó, nên được đặt lại gốc; vật đứng yên dùng chung một dãy số.
    const own = part.who !== 'still'
    if (own) {
      const pivot: Triple = [middle[0], part.low[1], middle[2]]
      const points = new Float32Array(part.verts * 3)
      for (let i = 0; i < part.verts; i++) {
        for (let k = 0; k < 3; k++) {
          const raw = position[(part.first + i) * 4 + k] ?? 0
          points[i * 3 + k] =
            (head.low[k] ?? 0) + (raw / 65535) * (head.size[k] ?? 0) - (pivot[k] ?? 0)
        }
      }
      geometry.setAttribute('position', new BufferAttribute(points, 3))
      geometry.setAttribute(
        'uv',
        new BufferAttribute(uv.slice(part.first * 2, (part.first + part.verts) * 2), 2, true),
      )
      geometry.setIndex(new BufferAttribute(index.slice(part.start, part.start + part.count), 1))
      const mine = { value: 0 }
      const mesh = new Mesh(geometry, skin(part.tex, mine))
      mesh.position.set(...pivot)
      group.add(mesh)
      const [x, y, z, qx, qy, qz, qw, order] = head.flight[part.who] ?? [0, 0, 0, 0, 0, 0, 1, 0]
      actors.set(part.who, {
        mesh,
        home: new Vector3(...pivot),
        away: new Vector3(x, y, z),
        turn: new Quaternion(qx, qy, qz, qw),
        order,
        lift: mine,
      })
      if (part.paper) {
        const lines = geometry.clone()
        lines.setAttribute('uv', new BufferAttribute(new Float32Array(part.paper.flat()), 2))
        paper = new Mesh(lines)
        paper.position.copy(mesh.position)
        paper.renderOrder = 2
        group.add(paper)
      }
      continue
    }
    geometry.setAttribute('position', new InterleavedBufferAttribute(places, 3, 0, true))
    geometry.setAttribute('uv', surface)
    const shifted = index.slice(part.start, part.start + part.count)
    const wide = part.first + part.verts > 65535 ? new Uint32Array(shifted) : shifted
    for (let i = 0; i < wide.length; i++) wide[i] = (wide[i] ?? 0) + part.first
    geometry.setIndex(new BufferAttribute(wide, 1))
    const mesh = new Mesh(geometry, skin(part.tex, lift))
    mesh.position.set(...head.low)
    mesh.scale.set(...head.size)
    mesh.frustumCulled = false
    group.add(mesh)
  }
  const textures = [...calmMaps.values(), ...airMaps.values()]
  return { name, head, group, actors, lift, textures, ...(paper ? { paper } : {}) }
}
