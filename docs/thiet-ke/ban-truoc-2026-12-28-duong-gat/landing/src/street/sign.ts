import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Matrix4,
  Mesh,
  ShaderMaterial,
  type Texture,
  Vector4,
} from 'three'

/**
 * Tên nghề sơn thẳng lên tường. Màu sơn lấy sáng tối từ chính bề mặt tường đã nung,
 * nên bóng nắng, bóng đồ vật và vân vữa đi ngang qua chữ như sơn thật.
 * Chữ được chiếu từ chỗ máy quay dừng: đứng ở đó thì ngay ngắn, máy quay lệch đi thì chữ nằm theo tường.
 */
export function makeSign(text: string, white: boolean, wall: Texture) {
  const canvas = document.createElement('canvas')
  const pen = canvas.getContext('2d') as CanvasRenderingContext2D
  const font = '800 extra-condensed 300px "Archivo Variable"'
  pen.font = font
  const wide = Math.ceil(pen.measureText(text).width) + 40
  canvas.width = wide
  canvas.height = 440
  pen.font = font
  pen.fillStyle = '#fff'
  pen.fillText(text, 20, 330)
  const mask = new CanvasTexture(canvas)
  mask.anisotropy = 8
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
        wall: { value: wall },
        white: { value: white ? 1 : 0 },
        /** Mép trái, mép dưới, rộng, cao của tường. */
        brick: { value: new Vector4() },
        rest: { value: new Matrix4() },
        fit: { value: new Vector4() },
      },
      vertexShader: `
        varying vec3 seen;
        varying vec2 spot;
        uniform vec4 brick;
        uniform mat4 rest;
        void main() {
          seen = (rest * vec4(position, 1.0)).xyz;
          spot = (position.xy - brick.xy) / brick.zw;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 seen;
        varying vec2 spot;
        uniform vec4 fit;
        uniform sampler2D mask, wall;
        uniform float white;
        void main() {
          vec2 at = seen.xy / -seen.z * fit.xy + fit.zw;
          vec3 c = texture2D(wall, spot).rgb;
          float light = dot(c, vec3(0.3, 0.55, 0.15));
          // Vữa sần thì sơn bám không đều.
          float near = dot(textureLod(wall, spot, 5.0).rgb, vec3(0.3, 0.55, 0.15));
          float worn = smoothstep(-0.55, -0.12, (light - near) / max(near, 0.02)) * 0.07 + 0.93;
          vec3 pale = vec3(1.0, 0.985, 0.95) * mix(0.66, 1.0, smoothstep(0.0, 0.22, light));
          vec3 ink = vec3(0.007, 0.008, 0.042) + c * 0.02;
          gl_FragColor = vec4(mix(ink, pale, white), texture2D(mask, at).a * worn);
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.renderOrder = 1
  mesh.frustumCulled = false
  return { mesh, corners, wide, tall: 440 }
}
export type Sign = ReturnType<typeof makeSign>
