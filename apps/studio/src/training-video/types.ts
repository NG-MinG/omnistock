export type RoleKey = 'tong-quan' | 'quan-tri' | 'nhan-vien' | 'bep' | 'khach-hang'

export type SubtitleCue = {
  text: string
  startMs: number
  endMs: number
}

export type TimelineScene = {
  id: string
  role: RoleKey
  audioFile: string
  audioLeadMs: number
  audioDurationMs: number
  durationMs: number
  startFrame: number
  durationInFrames: number
  vo: string
  cues: SubtitleCue[]
}

export type TimelineManifest = {
  fps: number
  width: number
  height: number
  voice: string
  rate: string
  totalFrames: number
  totalSeconds: number
  scenes: TimelineScene[]
}

export type SceneLayout =
  | { kind: 'intro' }
  | { kind: 'outro' }
  | { kind: 'single-desk'; image: string; caption?: string }
  | { kind: 'split-desk'; images: [string, string]; labels: [string, string] }
  | { kind: 'seq-desk'; images: string[]; labels: string[] }
  | { kind: 'single-phone'; image: string; badge?: string }
  | { kind: 'dual-phone'; images: [string, string]; labels: [string, string] }
  | { kind: 'triple-phone'; images: [string, string, string]; labels: [string, string, string] }
  | { kind: 'desk-phone'; desk: string; phone: string; deskLabel: string; phoneLabel: string }

export type SceneVisual = {
  id: string
  act: 0 | 1 | 2 | 3 | 4
  actLabel: string
  role: RoleKey
  roleLabel: string
  title: string
  summary: string
  /** 2–3 tight bullets (≤6–8 words each, explainer-video rule) */
  points: string[]
  /** Optional concise rule callout */
  rule?: string
  chime?: boolean
  layout: SceneLayout
}
