import { calm, whenAble } from './able'

/**
 * Phim nằm đè lên ảnh tĩnh cùng khung hình. Không có JavaScript, đang tắt chuyển động, tiết kiệm dữ liệu
 * hay mạng yếu thì người xem vẫn có đủ ảnh, nên trang không bao giờ phụ thuộc vào phim.
 */
function mount(box: HTMLElement) {
  const { film, tall, once } = box.dataset
  const portrait = tall !== undefined && matchMedia('(max-aspect-ratio: 1/1)').matches
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.loop = once === undefined
  video.preload = 'auto'
  video.ariaHidden = 'true'
  video.tabIndex = -1
  video.src = `/media/${film}${portrait ? '-tall' : ''}.mp4`

  let held = false
  const hold = box.querySelector<HTMLButtonElement>('.hold')
  hold?.addEventListener('click', () => {
    held = !held
    hold.ariaPressed = String(held)
    if (held) video.pause()
    else void video.play()
  })

  // Chỉ thay ảnh khi phim đã có hình, và chỉ chạy khi đang nhìn thấy.
  video.addEventListener(
    'canplay',
    () => {
      box.querySelector('picture')?.after(video)
      if (hold) hold.hidden = false
      new IntersectionObserver(
        ([seen]) => {
          if (seen?.isIntersecting && !held && !video.ended)
            video.play().catch(() => video.remove())
          else video.pause()
        },
        { threshold: 0.4 },
      ).observe(box)
    },
    { once: true },
  )
  calm.addEventListener('change', () => {
    video.pause()
    video.remove()
    if (hold) hold.hidden = true
  })
}

function start() {
  const near = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        near.unobserve(target)
        mount(target as HTMLElement)
      }
    },
    { rootMargin: '60% 0px' },
  )
  for (const box of document.querySelectorAll('.film')) near.observe(box)
}

whenAble(start)
