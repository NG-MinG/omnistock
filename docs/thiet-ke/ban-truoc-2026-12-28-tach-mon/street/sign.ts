import {
  CanvasTexture,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector2,
} from 'three'

/**
 * Tên nghề sơn thẳng lên tường. Màu sơn lấy sáng tối từ chính bề mặt tường đã nung,
 * nên bóng nắng, bóng đồ vật và vân vữa đi ngang qua chữ như sơn thật.
 */
export function makeSign(text: string, white: boolean, wall: Texture, air: Texture | undefined) {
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
  const mesh = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        mask: { value: mask },
        wall: { value: wall },
        air: { value: air ?? wall },
        lift: { value: 0 },
        white: { value: white ? 1 : 0 },
        low: { value: new Vector2() },
        size: { value: new Vector2(1, 1) },
        place: { value: new Matrix4() },
      },
      vertexShader: `
        varying vec2 at;
        varying vec2 brick;
        uniform vec2 low, size;
        uniform mat4 place;
        void main() {
          at = uv;
          brick = ((place * vec4(position, 1.0)).xy - low) / size;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 at;
        varying vec2 brick;
        uniform sampler2D mask, wall, air;
        uniform float lift, white;
        void main() {
          vec3 c = mix(texture2D(wall, brick), texture2D(air, brick), lift).rgb;
          float light = dot(c, vec3(0.3, 0.55, 0.15));
          // Vữa sần thì sơn bám không đều.
          float near = dot(textureLod(wall, brick, 5.0).rgb, vec3(0.3, 0.55, 0.15));
          float worn = smoothstep(-0.55, -0.12, (light - near) / max(near, 0.02)) * 0.07 + 0.93;
          vec3 pale = vec3(1.0, 0.985, 0.95) * mix(0.66, 1.0, smoothstep(0.0, 0.22, light));
          vec3 ink = vec3(0.007, 0.008, 0.042) + c * 0.02;
          gl_FragColor = vec4(mix(ink, pale, white), texture2D(mask, at).a * worn);
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.renderOrder = 1
  /** Chiều rộng trên chiều cao chữ hoa, và phần thừa quanh chữ, để xếp khung cho khớp. */
  return { mesh, ratio: wide / 440, wide, tall: 440 }
}
export type Sign = ReturnType<typeof makeSign>
