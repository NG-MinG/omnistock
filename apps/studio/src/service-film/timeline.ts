import type { Chapter, Scene } from './script.ts'

export const FPS = 30
export type Box = { x: number; y: number; w: number; h: number }
export type Who = 'desk' | 'phone'
/** Do apps/admin/film/stage.ts ghi lúc quay, tính theo mili giây từ đầu cảnh. */
export type Mark =
  | { t: number; kind: 'line'; index: number }
  | { t: number; kind: 'move' | 'press'; who: Who; x: number; y: number }
  | { t: number; kind: 'look'; who: Who; box: Box | null }
  | { t: number; kind: 'ring'; who: Who; box: Box; ms: number; note?: string }
export type Take = { ms: number; sizes: Partial<Record<Who, { width: number; height: number }>>; marks: Mark[] }
/** `lead`: số khung hình của câu dẫn, đứng ngay trước cảnh quay. `from` là lúc cảnh quay bắt đầu. */
export type Shot = { scene: Scene; take: Take; lead: number; from: number; frames: number }
export type Voice = Record<string, number[]>
export type Act = { chapter: Chapter; from: number; card: number; frames: number; shots: Shot[] }

/** Câu dẫn bắt đầu sau một nhịp, đọc xong còn đứng lại cho kịp nhìn. */
export const LEAD_IN = 0.6
const LEAD_OUT = 0.9
const toFrames = (ms: number) => Math.ceil((ms / 1000) * FPS)

/** Cảnh chỉ có chữ thì không quay: nhịp lấy theo lời đọc. */
export function spoken(lengths: number[]): Take {
  let t = 700
  const marks = lengths.map((ms, index): Mark => {
    const mark: Mark = { t, kind: 'line', index }
    t += ms + 900
    return mark
  })
  return { ms: t + 900, sizes: {}, marks }
}

export function plan(chapters: Chapter[], takes: Record<string, Take>, voice: Voice) {
  let at = 0
  const card = (id: string) => {
    const ms = voice[id]?.[0]
    return ms === undefined ? 0 : Math.ceil((LEAD_IN + ms / 1000 + LEAD_OUT) * FPS)
  }
  const acts = chapters.map((chapter): Act => {
    const from = at
    const opening = card(`chuong-${chapter.id}`)
    at += opening
    const shots = chapter.scenes.map((scene): Shot => {
      const take = takes[scene.id]
      if (!take) throw new Error(`Chưa quay cảnh ${scene.id}`)
      const lead = card(`dan-${scene.id}`)
      at += lead
      const shot = { scene, take, lead, from: at, frames: toFrames(take.ms) }
      at += shot.frames
      return shot
    })
    return { chapter, from, card: opening, frames: at - from, shots }
  })
  return { acts, frames: at }
}

type Cue = { text: string; from: number; to: number }
const opening = (text: string, from: number, frames: number): Cue => ({
  text,
  from: from / FPS + LEAD_IN,
  to: (from + frames) / FPS,
})

/** Mỗi câu hiện từ lúc đọc tới lúc sang câu sau. */
export function linesOf({ scene, take, from, frames }: Shot, lengths: number[]): Cue[] {
  const starts = take.marks.filter((m) => m.kind === 'line').map((m) => m.t)
  return scene.lines.map((line, i) => ({
    text: line.text,
    from: from / FPS + (starts[i] ?? 0) / 1000,
    to: Math.min(
      from / FPS + (starts[i + 1] ?? Number.POSITIVE_INFINITY) / 1000,
      from / FPS + ((starts[i] ?? 0) + (lengths[i] ?? 0) + 1500) / 1000,
      (from + frames) / FPS,
    ),
  }))
}

/** Phụ đề cả phim, gồm câu dẫn. */
export const cuesOf = (acts: Act[], voice: Voice) =>
  acts.flatMap(({ chapter, from, card, shots }) => [
    ...(chapter.lead ? [opening(chapter.lead.text, from, card)] : []),
    ...shots.flatMap((s) => [
      ...(s.scene.lead ? [opening(s.scene.lead.text, s.from - s.lead, s.lead)] : []),
      ...linesOf(s, voice[s.scene.id] ?? []),
    ]),
  ])
