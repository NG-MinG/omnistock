import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DataTexture,
  Matrix4,
  Mesh,
  RedFormat,
  ShaderMaterial,
  type Texture,
  Vector4,
} from 'three'
import { type Stall, sunrise } from './stall'

/**
 * Tên nghề sơn thẳng lên tường. Màu sơn lấy sáng tối từ chính bề mặt tường đã nung,
 * nên bóng nắng, bóng đồ vật và vân vữa đi ngang qua chữ như sơn thật.
 * Chữ được chiếu từ chỗ máy quay dừng: đứng ở đó thì ngay ngắn, máy quay lệch đi thì chữ nằm theo tường.
 */
export function makeSign(text: string, white: boolean, stall: Stall) {
  const { wall, 'wall-toi': dark } = stall.textures as Record<string, Texture>
  const [l, r, low, high] = stall.head.wall
  const canvas = document.createElement('canvas')
  const pen = canvas.getContext('2d') as CanvasRenderingContext2D
  const font = '600 300px "Plus Jakarta Sans Variable"'
  pen.font = font
  pen.letterSpacing = '-7px'
  pen.wordSpacing = '26px'
  const wide = Math.ceil(pen.measureText(text).width) + 40
  // Vẽ nét hơn cỡ gốc: chữ có thể rộng cả nghìn điểm ảnh trên màn hình.
  const fine = innerWidth < 700 ? 1.5 : 2.4
  canvas.width = wide * fine
  canvas.height = 440 * fine
  pen.scale(fine, fine)
  pen.font = font
  pen.letterSpacing = '-7px'
  pen.wordSpacing = '26px'
  pen.fillStyle = '#fff'
  pen.fillText(text, 20, 330)
  const mask = new CanvasTexture(canvas)
  mask.anisotropy = 8
  // Mỗi cột thuộc chữ cái thứ mấy, để cả chữ cái trồi lên cùng lúc chứ không bị xô nghiêng.
  const turns = new Uint8Array(1024)
  const letters = [...text]
  letters.forEach((_, k) => {
    const from = 20 + pen.measureText(letters.slice(0, k).join('')).width
    turns.fill((255 * k) / letters.length, k ? Math.round((from / wide) * 1024) : 0)
  })
  const order = new DataTexture(turns, 1024, 1, RedFormat)
  order.needsUpdate = true
  const shape = new BufferGeometry()
  const corners = new BufferAttribute(new Float32Array(12), 3)
  shape.setAttribute('position', corners)
  shape.setIndex([0, 1, 2, 2, 1, 3])
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        mask: { value: mask },
        order: { value: order },
        wall: { value: wall },
        dark: { value: dark },
        sun: stall.sun,
        /** Chữ đã trồi lên bao nhiêu, từ 0 tới 1. */
        rise: { value: 1 },
        white: { value: white ? 1 : 0 },
        /** Mép trái, mép dưới, rộng, cao của tường. */
        brick: { value: new Vector4(l, low, r - l, high - low) },
        rest: { value: new Matrix4() },
        fit: { value: new Vector4() },
      },
      vertexShader: `
        varying vec3 seen;
        varying vec2 place;
        varying vec3 spot;
        uniform vec4 brick;
        uniform mat4 rest;
        void main() {
          seen = (rest * vec4(position, 1.0)).xyz;
          spot = position;
          place = (position.xy - brick.xy) / brick.zw;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 seen;
        varying vec2 place;
        varying vec3 spot;
        uniform vec4 fit;
        uniform sampler2D mask, order, wall, dark;
        uniform float white, rise;
        ${sunrise}
        void main() {
          vec2 at = seen.xy / -seen.z * fit.xy + fit.zw;
          // Từng chữ trồi lên từ sau món hàng, chữ bên trái trước.
          float t = clamp(rise * 1.7 - texture2D(order, vec2(at.x, 0.5)).r * 0.75, 0.0, 1.0);
          at.y += pow(1.0 - t, 4.0) * 1.1;
          vec3 c = mix(texture2D(dark, place).rgb, texture2D(wall, place).rgb, risen(spot));
          float light = dot(c, vec3(0.3, 0.55, 0.15));
          vec3 pale = vec3(1.0, 0.985, 0.96) * mix(0.3, 1.0, smoothstep(0.0, 0.16, light));
          vec3 ink = vec3(0.007, 0.008, 0.042) + c * 0.02;
          gl_FragColor = vec4(mix(ink, pale, white), texture2D(mask, at).a * step(at.y, 1.0));
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.renderOrder = 1
  mesh.frustumCulled = false
  return { mesh, corners, wide, tall: 440 }
}
export type Sign = ReturnType<typeof makeSign>
