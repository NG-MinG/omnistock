import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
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
  /** Tường: mép trái, mép phải, chân, đỉnh, mặt tường. */
  wall: [number, number, number, number, number]
  eye: Triple
  look: Triple
  /** Cao, rộng của khung hình ở khoảng cách 1 mét. */
  tall: number
  wide: number
  parts: Part[]
  pins: Record<string, Triple>
}
export interface Stall {
  name: string
  head: Head
  group: Group
  textures: Record<string, Texture>
  /** Nắng đã quét được bao nhiêu: 0 là chỉ còn đèn viền, 1 là đủ sáng. */
  sun: { value: number }
  paper?: Mesh
}

/**
 * Nắng quét từ trái sang như có người kéo rèm. Dùng chung cho đồ vật và chữ trên tường,
 * nên `spot` là vị trí thật trong tiệm.
 */
export const sunrise = `
  uniform float sun;
  float risen(vec3 spot) {
    float far = spot.x * 0.35 - spot.y * 0.15;
    return smoothstep(-0.4, 0.4, mix(-1.42, 1.2, sun) - far);
  }`

/** Bề mặt có hai lớp ánh sáng nướng sẵn; `sun` trộn từ lớp tối sang lớp nắng. */
function skin(map: Texture, dark: Texture, sun: { value: number }) {
  const material = new MeshBasicMaterial({ map })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dark = { value: dark }
    shader.uniforms.sun = sun
    shader.vertexShader = `varying vec3 spot;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nspot = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    )
    shader.fragmentShader =
      `uniform sampler2D dark;\nvarying vec3 spot;\n${sunrise}\n${shader.fragmentShader}`.replace(
        '#include <map_fragment>',
        'diffuseColor.rgb *= mix(texture2D(dark, vMapUv).rgb, texture2D(map, vMapUv).rgb, risen(spot));',
      )
  }
  return material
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

export async function loadStall(name: string, small: boolean, anisotropy: number): Promise<Stall> {
  const { head, position, uv, index } = await read(`/stalls/${name}.bin`)
  const skins = new Map<string, MeshBasicMaterial>()
  const textures: Record<string, Texture> = {}
  const sun = { value: 1 }
  const load = async (file: string) => {
    const map = await images.loadAsync(`/stalls/${name}-${file}${small ? '-s' : ''}.webp`)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = anisotropy
    textures[file] = map
    return map
  }
  await Promise.all(
    [...new Set(head.parts.map((p) => p.tex))].map(async (tex) => {
      const [map, dark] = await Promise.all([load(tex), load(`${tex}-toi`)])
      skins.set(tex, skin(map, dark, sun))
    }),
  )
  const places = new InterleavedBuffer(position, 4)
  const surface = new BufferAttribute(uv, 2, true)

  const group = new Group()
  let paper: Mesh | undefined
  for (const part of head.parts) {
    const geometry = new BufferGeometry()
    const middle = part.low.map((v, k) => (v + (part.high[k] ?? 0)) / 2) as Triple
    // Tờ bill có chữ chạy nên là khối riêng; mọi thứ khác dùng chung một dãy số.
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
      const mesh = new Mesh(geometry, skins.get(part.tex))
      mesh.position.set(...pivot)
      group.add(mesh)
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
    const mesh = new Mesh(geometry, skins.get(part.tex))
    mesh.position.set(...head.low)
    mesh.scale.set(...head.size)
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return { name, head, group, textures, sun, ...(paper ? { paper } : {}) }
}
