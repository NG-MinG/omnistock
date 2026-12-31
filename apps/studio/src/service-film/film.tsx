import '@fontsource-variable/plus-jakarta-sans/wght.css'
import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, Audio, Easing, Freeze, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion'
import { filmOf, type Still } from './films'
import type { Role } from './script'
import { type Act, type Box, FPS, LEAD_IN, type Mark, plan, type Shot, type Take, type Voice, type Who } from './timeline'

const OUT = Easing.bezier(0.16, 1, 0.3, 1)
const GLIDE = Easing.bezier(0.45, 0, 0.2, 1)
const BRAND = '#4652e0'
/** Mỗi vai một nền: nhìn màu là biết đang ở máy của ai. */
const FIELD: Record<Role, { back: string; ink: string; quiet: string }> = {
  owner: { back: '#020558', ink: '#ffffff', quiet: '#b9c0f8' },
  staff: { back: '#4652e0', ink: '#ffffff', quiet: '#e4e7ff' },
  guest: { back: '#dfe3ff', ink: '#020558', quiet: '#3a4080' },
}
const EDGE = 160
const type = (size: number, weight: number): CSSProperties => ({
  fontFamily: '"Plus Jakarta Sans Variable"',
  fontSize: size,
  fontWeight: weight,
  lineHeight: size > 60 ? 1.16 : 1.36,
  textWrap: 'balance',
})
const ease = (frame: number, from: number, length: number, easing = OUT) =>
  interpolate(frame, [from, from + length], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing,
  })
const mix = (a: number, b: number, k: number) => a + (b - a) * k

/** Máy quay: đứng ở đâu, gần bao nhiêu. Luôn nằm trong mép màn hình. */
function cameraAt(marks: Mark[], who: Who, size: { width: number; height: number }, ms: number) {
  const wide = { x: size.width / 2, y: size.height / 2, zoom: 1 }
  const aim = (box: Box | null) => {
    if (!box) return wide
    const zoom = Math.max(1, Math.min(1.55, size.width / (box.w + 260), size.height / (box.h + 120)))
    const keep = (v: number, full: number) => Math.min(full - full / zoom / 2, Math.max(full / zoom / 2, v))
    return { x: keep(box.x + box.w / 2, size.width), y: keep(box.y + box.h / 2, size.height), zoom }
  }
  let at = wide
  for (const m of marks) {
    if (m.kind !== 'look' || m.who !== who || m.t > ms) continue
    const k = GLIDE(Math.min(1, (ms - m.t) / 900))
    const to = aim(m.box)
    at = { x: mix(at.x, to.x, k), y: mix(at.y, to.y, k), zoom: mix(at.zoom, to.zoom, k) }
  }
  return at
}

const TRAVEL = 800

function Pointer({ marks, who, size, ms }: { marks: Mark[]; who: Who; size: { width: number; height: number }; ms: number }) {
  let at = { x: size.width * 0.62, y: size.height * 0.78 }
  let last = Number.NEGATIVE_INFINITY
  let press = Number.NEGATIVE_INFINITY
  for (const m of marks) {
    if ((m.kind !== 'move' && m.kind !== 'press') || m.who !== who || m.t > ms) continue
    if (m.kind === 'press') press = m.t
    else {
      const k = GLIDE(Math.min(1, (ms - m.t) / TRAVEL))
      at = { x: mix(at.x, m.x, k), y: mix(at.y, m.y, k) }
      last = m.t
    }
  }
  const since = ms - press
  const wave = Math.min(1, since / 450)
  const dip = since < 260 ? 1 - 0.18 * Math.sin((since / 260) * Math.PI) : 1
  const ripple = since < 450 && (
    <circle r={8 + 26 * OUT(wave)} fill={BRAND} opacity={0.38 * (1 - wave)} />
  )
  // Ngón tay chỉ hiện quanh lúc chạm; chuột thì ở lại.
  const shown =
    who === 'desk'
      ? Math.min(1, Math.max(0, ms / 300))
      : Math.min(1, (ms - last) / 200) * (ms - Math.max(last + TRAVEL, press) < 500 ? 1 : Math.max(0, 1 - (ms - Math.max(last + TRAVEL, press) - 500) / 250))
  return (
    <svg width={size.width} height={size.height} style={{ position: 'absolute', inset: 0, opacity: Math.max(0, shown), overflow: 'visible' }}>
      <title>Con trỏ</title>
      <g transform={`translate(${at.x} ${at.y})`}>
        {ripple}
        {who === 'desk' ? (
          <path
            transform={`scale(${dip * 1.25})`}
            d="M0 0v19.2l4.9-4.5 3.2 7.3 3.7-1.6-3.2-7.2h6.7z"
            fill="#0b0e33"
            stroke="#fff"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        ) : (
          <circle r={17 * dip} fill="rgb(20 24 90 / 0.34)" stroke="#fff" strokeWidth={2.5} />
        )}
      </g>
    </svg>
  )
}

/** Nhãn cạnh chỗ đang chỉ. Nằm ngoài khung máy quay nên chữ luôn một cỡ, và luôn ở trong màn hình. */
function Notes({ shot, who, scale, width, camera, ms }: { shot: Shot; who: Who; scale: number; width: number; camera: { x: number; y: number; zoom: number }; ms: number }) {
  const size = shot.take.sizes[who]
  if (!size) return null
  const k = scale * camera.zoom
  const height = size.height * scale
  const live = shot.take.marks.filter((m) => m.kind === 'ring' && m.who === who && m.note && ms >= m.t && ms <= m.t + m.ms).at(-1)
  if (live?.kind !== 'ring') return null
  const x = (v: number) => (v - camera.x) * k + width / 2
  const y = (v: number) => (v - camera.y) * k + height / 2
  const [left, right] = [Math.max(0, x(live.box.x)), Math.min(width, x(live.box.x + live.box.w))]
  const [top, bottom] = [y(live.box.y), y(live.box.y + live.box.h)]
  const middle = (left + right) / 2
  // Chỗ chỉ ở nửa nào thì nhãn canh theo mép nửa đó, để không tràn ra ngoài.
  // Nhãn dài gần mép thì lùi vào, không để bị ép dòng hay dính viền máy.
  const wide = (live.note?.length ?? 0) * (who === 'phone' ? 15.5 : 18) + 44
  const side: CSSProperties = middle < width / 2 ? { left: Math.max(16, Math.min(left - 4, width - 16 - wide)) } : { right: Math.max(16, width - right - 4) }
  const under = bottom + 96 < height
  const show = Math.min(ease(ms, live.t + 120, 260), Math.max(0, (live.t + live.ms - ms) / 200), 1)
  return (
    <div
      style={{
        position: 'absolute',
        ...side,
        top: under ? bottom + 22 : undefined,
        bottom: under ? undefined : height - top + 22,
        maxWidth: Math.min(620, width - 32),
        padding: who === 'phone' ? '10px 18px' : '12px 22px',
        borderRadius: 14,
        background: '#020558',
        color: '#fff',
        boxShadow: '0 0 0 3px #fff, 0 14px 34px rgb(1 2 40 / 0.4)',
        ...type(who === 'phone' ? 28 : 32, 650),
        lineHeight: 1.25,
        opacity: show,
        transform: `translateY(${(1 - show) * (under ? -10 : 10)}px)`,
      }}
    >
      {live.note}
    </div>
  )
}

function Screen({ shot, who, width, style, still }: { shot: Shot; who: Who; width: number; style: CSSProperties; still?: number }) {
  const frame = useCurrentFrame()
  const ms = still ?? (frame / FPS) * 1000
  const { take, scene } = shot
  const size = take.sizes[who]
  if (!size) throw new Error(`${scene.id}: không quay ${who}`)
  const scale = width / size.width
  const camera = still === undefined ? cameraAt(take.marks, who, size, ms) : { x: size.width / 2, y: size.height / 2, zoom: 1 }
  const phone = who === 'phone'
  const video = <OffthreadVideo muted src={staticFile(`${scene.id}-${who}.mp4`)} style={{ width: size.width, height: size.height, display: 'block' }} />
  return (
    <div
      style={{
        position: 'absolute',
        width,
        height: size.height * scale,
        borderRadius: phone ? 44 : 18,
        overflow: 'hidden',
        background: '#fff',
        outline: phone ? '12px solid #0b0e33' : 'none',
        boxShadow: '0 28px 70px rgb(1 2 40 / 0.34)',
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: size.width,
          height: size.height,
          transformOrigin: '0 0',
          transform: `scale(${scale * camera.zoom}) translate(${size.width / 2 / camera.zoom - camera.x}px, ${size.height / 2 / camera.zoom - camera.y}px)`,
        }}
      >
        {still === undefined ? video : <Freeze frame={Math.round((still / 1000) * FPS)}>{video}</Freeze>}
        {still === undefined &&
          take.marks.map((m) => {
            if (m.kind !== 'ring' || m.who !== who || ms < m.t || ms > m.t + m.ms) return null
            const k = OUT(Math.min(1, (ms - m.t) / 450))
            const pad = mix(18, 5, k)
            const box: CSSProperties = {
              position: 'absolute',
              left: m.box.x - pad,
              top: m.box.y - pad,
              width: m.box.w + pad * 2,
              height: m.box.h + pad * 2,
              borderRadius: 12,
              boxShadow: `0 0 0 3px ${BRAND}`,
              opacity: Math.min(k, (m.t + m.ms - ms) / 250),
            }
            return <div key={m.t} style={box} />
          })}
        {still === undefined && <Pointer marks={take.marks} who={who} size={size} ms={ms} />}
      </div>
      {still === undefined && <Notes shot={shot} who={who} scale={scale} width={width} camera={camera} ms={ms} />}
    </div>
  )
}

function Caption({ shot, size, color }: { shot: Shot; size: number; color: string }) {
  const frame = useCurrentFrame()
  const ms = (frame / FPS) * 1000
  const now = shot.take.marks.filter((m) => m.kind === 'line' && m.t <= ms).at(-1)
  if (now?.kind !== 'line') return null
  const k = ease(frame, (now.t / 1000) * FPS, 10)
  return <div style={{ ...type(size, 550), color, opacity: k, transform: `translateY(${(1 - k) * 10}px)` }}>{shot.scene.lines[now.index]?.text}</div>
}

function Speech({ shot }: { shot: Shot }) {
  return shot.take.marks.map(
    (m) =>
      m.kind === 'line' && (
        <Sequence key={m.index} from={Math.round((m.t / 1000) * FPS)}>
          <Audio src={staticFile(`voice/${shot.scene.id}-${m.index}.wav`)} />
        </Sequence>
      ),
  )
}

/** `bare`: chỉ màn hình, không chữ, để nằm sau câu dẫn. */
function Working({ shot, bare }: { shot: Shot; bare?: boolean }) {
  const { scene } = shot
  const field = FIELD[scene.role]
  if (scene.layout === 'phone') {
    return (
      <AbsoluteFill style={{ background: field.back }}>
        <div style={{ position: 'absolute', left: EDGE, top: 250, width: 880, visibility: bare ? 'hidden' : 'visible' }}>
          <div style={{ ...type(32, 600), color: field.quiet }}>{scene.who}</div>
          <div style={{ ...type(72, 700), color: field.ink, marginTop: 14 }}>{scene.title}</div>
          <div style={{ marginTop: 56, minHeight: 200 }}>
            <Caption shot={shot} size={40} color={field.ink} />
          </div>
        </div>
        <Screen shot={shot} who="phone" width={484} style={{ left: 1210, top: 56 }} />
      </AbsoluteFill>
    )
  }
  return (
    <AbsoluteFill style={{ background: field.back }}>
      {scene.layout === 'duo' ? (
        <>
          <Screen shot={shot} who="desk" width={1180} style={{ left: EDGE, top: 136 }} />
          <Screen shot={shot} who="phone" width={420} style={{ left: 1392, top: 48 }} />
        </>
      ) : (
        <Screen shot={shot} who="desk" width={1600} style={{ left: EDGE, top: 30 }} />
      )}
      <div style={{ position: 'absolute', left: EDGE, width: 1600, top: 930, height: 150, display: 'grid', gridTemplateColumns: '500px 1fr', columnGap: 40, alignItems: 'center', visibility: bare ? 'hidden' : 'visible' }}>
        <div>
          <div style={{ ...type(28, 550), color: field.quiet }}>{scene.who}</div>
          <div style={{ ...type(36, 700), color: field.ink }}>{scene.title}</div>
        </div>
        <Caption shot={shot} size={36} color={field.ink} />
      </div>
    </AbsoluteFill>
  )
}

/** Câu dẫn: màn hình sắp dùng nằm mờ phía sau, đọc xong thì hiện rõ rồi mới thao tác. */
function Lead({ act, shot }: { act: Act; shot: Shot }) {
  const { scene, lead } = shot
  const field = FIELD[scene.role]
  const frame = useCurrentFrame()
  const enter = ease(frame, 2, 20)
  const leave = ease(frame, lead - 20, 20, GLIDE)
  const order = act.shots.filter((s) => s.lead > 0).indexOf(shot) + 1
  const total = act.shots.filter((s) => s.lead > 0).length
  return (
    <AbsoluteFill>
      <Freeze frame={0}>
        <Working shot={shot} bare />
      </Freeze>
      <AbsoluteFill style={{ background: field.back, opacity: 0.9 * (1 - leave) }} />
      <AbsoluteFill style={{ justifyContent: 'center', paddingLeft: EDGE, opacity: enter * (1 - Math.min(1, leave * 1.6)), transform: `translateY(${(1 - enter) * 30}px)` }}>
        <div style={{ ...type(36, 600), color: field.quiet }}>{total > 1 ? `${act.chapter.title}: việc ${order} trong ${total}` : act.chapter.title}</div>
        <div style={{ ...type(104, 750), color: field.ink, marginTop: 20, maxWidth: scene.layout === 'phone' ? 960 : undefined }}>{scene.title}</div>
        <div style={{ ...type(48, 550), color: field.ink, marginTop: 44, width: scene.layout === 'phone' ? 940 : 1240, minHeight: 140 }}>{scene.lead?.text}</div>
        <div style={{ ...type(36, 600), color: field.quiet, marginTop: 28 }}>{scene.who}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

const Logo = ({ size }: { size: number }) => (
  <svg viewBox="0 0 32 32" width={size} height={size}>
    <title>Omnistock</title>
    <rect width="32" height="32" rx="9" fill="#fff" />
    <path d="M9 23V10l7 8 7-8v13" fill="none" stroke="#323dd1" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
)

/** Mở đầu và kết: chữ bên trái, hai màn hình thật tràn khỏi mép phải. */
function Titles({ shot, behind }: { shot: Shot; behind: [Shot, Still][] }) {
  const field = FIELD[shot.scene.role]
  const k = ease(useCurrentFrame(), 4, 28)
  const place = (who: Who, i: number, desks: number): { width: number; style: CSSProperties } => {
    const by = 120 + i * 100
    const slide: CSSProperties = { opacity: k, transform: `translateX(${(1 - k) * by}px)` }
    if (desks === 0) return { width: 400, style: { left: i ? 1470 : 1010, top: i ? 200 : 90, ...slide } }
    if (who === 'phone') return { width: 360, style: { left: 1480, top: 300, ...slide } }
    return { width: 1240, style: { left: i ? 1130 : 1010, top: i ? 420 : 150, ...slide } }
  }
  const desks = behind.filter(([, s]) => s.who === 'desk').length
  return (
    <AbsoluteFill style={{ background: field.back }}>
      {behind.map(([from, { who, ms }], i) => (
        <Screen key={from.scene.id} shot={from} who={who} still={ms} {...place(who, i, desks)} />
      ))}
      <div style={{ position: 'absolute', left: EDGE, top: 150, display: 'flex', alignItems: 'center', gap: 18, color: field.ink, ...type(36, 700) }}>
        <Logo size={56} />
        Omnistock
      </div>
      <div style={{ position: 'absolute', left: EDGE, top: 330, width: 780 }}>
        <div style={{ ...type(96, 750), color: field.ink }}>{shot.scene.title}</div>
        <div style={{ marginTop: 48, minHeight: 170 }}>
          <Caption shot={shot} size={40} color={field.quiet} />
        </div>
      </div>
    </AbsoluteFill>
  )
}

function Card({ act }: { act: Act }) {
  const role = act.shots[0]?.scene.role ?? 'owner'
  const field = FIELD[role]
  const frame = useCurrentFrame()
  const rise = (from: number): CSSProperties => {
    const k = ease(frame, from, 18)
    return { opacity: k, transform: `translateY(${(1 - k) * 34}px)` }
  }
  return (
    <AbsoluteFill style={{ background: field.back, justifyContent: 'center', paddingLeft: EDGE }}>
      <div style={{ ...type(120, 750), color: field.ink, ...rise(2) }}>{act.chapter.title}</div>
      <div style={{ ...type(48, 550), color: field.ink, marginTop: 36, width: 1300, ...rise(8) }}>{act.chapter.lead?.text}</div>
      <div style={{ ...type(38, 550), color: field.quiet, marginTop: 40, width: 1400, ...rise(14) }}>
        {act.shots.map((s) => s.scene.layout !== 'title' && <div key={s.scene.id} style={{ marginTop: 10 }}>{s.scene.title}</div>)}
      </div>
    </AbsoluteFill>
  )
}

const part = (from: number, durationInFrames: number, name: string, children: ReactNode) => (
  <Sequence key={name} from={from} durationInFrames={durationInFrames} name={name}>
    {children}
  </Sequence>
)

/** Đọc câu dẫn trên nền của nó. */
const Said = ({ id }: { id: string }) => (
  <Sequence from={Math.round(LEAD_IN * FPS)}>
    <Audio src={staticFile(`voice/${id}-0.wav`)} />
  </Sequence>
)

export function ServiceFilm({ id, takes, voice }: { id: string; takes: Record<string, Take>; voice: Voice }) {
  const { chapters, behind } = filmOf(id)
  const { acts } = plan(chapters, takes, voice)
  const shots = acts.flatMap((a) => a.shots)
  const find = (id: string) => {
    const shot = shots.find((s) => s.scene.id === id)
    if (!shot) throw new Error(`Không có cảnh ${id}`)
    return shot
  }
  const screens = behind.map((s): [Shot, Still] => [find(s.scene), s])
  return (
    <AbsoluteFill>
      {acts.map((act) => act.card > 0 && part(act.from, act.card, act.chapter.title, <><Card act={act} /><Said id={`chuong-${act.chapter.id}`} /></>))}
      {acts.flatMap((act) =>
        act.shots.map(
          (shot) =>
            shot.lead > 0 &&
            part(shot.from - shot.lead, shot.lead, `dan-${shot.scene.id}`, <><Lead act={act} shot={shot} /><Said id={`dan-${shot.scene.id}`} /></>),
        ),
      )}
      {shots.map((shot) =>
        part(
          shot.from,
          shot.frames,
          shot.scene.id,
          <>
            {shot.scene.layout === 'title' ? <Titles shot={shot} behind={screens} /> : <Working shot={shot} />}
            <Speech shot={shot} />
          </>,
        ),
      )}
    </AbsoluteFill>
  )
}
