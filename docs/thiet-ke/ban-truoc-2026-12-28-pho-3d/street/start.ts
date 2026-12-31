import { calm, whenAble } from '../able'

/** Thử card đồ họa bằng một canvas nháp; máy phải vẽ bằng CPU thì để ảnh tĩnh. */
function drawable() {
  const gl = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

whenAble(async () => {
  const street = document.querySelector<HTMLElement>('.street')
  if (!street || !drawable()) return
  const { open } = await import('./stage')
  const close = await open(street)
  calm.addEventListener('change', close, { once: true })
})
