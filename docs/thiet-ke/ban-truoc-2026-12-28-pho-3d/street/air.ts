import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
} from 'three'

/** Hơi nóng: một tấm phẳng, nhiễu mịn trôi lên và tan ở mép. */
export function steam(w: number, h: number) {
  const plane = new PlaneGeometry(w, h)
  plane.translate(0, h / 2, 0)
  const mesh = new Mesh(
    plane,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 } },
      vertexShader: `
        varying vec2 at;
        void main() {
          at = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 at;
        uniform float time;
        float dice(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float haze(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x),
                     mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 p = at;
          p.x += (haze(vec2(at.y * 2.0 - time * 0.35, 3.0)) - 0.5) * 0.5 * at.y;
          float n = haze(vec2(p.x * 5.0, p.y * 3.0 - time * 0.55)) * 0.6
                  + haze(vec2(p.x * 11.0 + 7.0, p.y * 6.0 - time * 0.9)) * 0.4;
          float side = smoothstep(0.0, 0.35, p.x) * smoothstep(1.0, 0.65, p.x);
          float rise = smoothstep(0.0, 0.18, at.y) * smoothstep(1.0, 0.25, at.y);
          gl_FragColor = vec4(vec3(1.0), smoothstep(0.42, 0.95, n) * side * rise * 0.62);
        }`,
    }),
  )
  mesh.renderOrder = 5
  return mesh
}

/** Bụi li ti trong nắng, trôi chậm quanh chỗ máy quay đang nhìn. */
export function dust(count: number) {
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
  const cloud = new BufferGeometry()
  cloud.setAttribute('position', new BufferAttribute(seeds, 3))
  const points = new Points(
    cloud,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { time: { value: 0 }, box: { value: [1, 1, 1] }, dot: { value: 3 } },
      vertexShader: `
        uniform float time, dot;
        uniform vec3 box;
        varying float glow;
        void main() {
          vec3 p = fract(position + vec3(0.011, -0.007, 0.004) * time * (0.5 + position.y));
          glow = sin((p.x + position.z) * 40.0 + time * 0.8) * 0.5 + 0.5;
          gl_Position = projectionMatrix * viewMatrix * vec4((p - 0.5) * box + modelMatrix[3].xyz, 1.0);
          gl_PointSize = dot * (0.5 + position.z);
        }`,
      fragmentShader: `
        varying float glow;
        void main() {
          float d = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(1.0, 0.93, 0.78, d * glow * 0.4);
        }`,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = 6
  return points
}

/** Đổi một giá trị của hơi nóng hoặc bụi trước khi vẽ. */
export function tune(thing: Mesh | Points, name: string, value: unknown) {
  const uniform = (thing.material as ShaderMaterial).uniforms[name]
  if (uniform) uniform.value = value
}
