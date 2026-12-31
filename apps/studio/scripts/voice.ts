/**
 * Đọc lời phim ra quay/voice/<cảnh>-<câu>.wav và ghi độ dài vào quay/voice.json.
 * Giọng VieNeu-TTS chạy ngay trên máy, không gửi lời đi đâu; cách cài ở README.
 * Câu nào chưa đổi chữ, đổi giọng thì giữ bản đã đọc.
 *   VIENEU_PYTHON=<python có gói vieneu> pnpm voice
 */
import { execFile, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { SPEECH } from '../src/service-film/films.ts'

const VOICE = 'Hải Đăng'
/** Người mới nghe hướng dẫn cần chậm hơn nhịp đọc tự nhiên của giọng này. */
const SPEED = 0.86
const run = promisify(execFile)
const out = join(import.meta.dirname, '../quay')
mkdirSync(join(out, 'voice'), { recursive: true })
const TRIM = 'silenceremove=start_periods=1:start_threshold=-50dB'

const lines = SPEECH.flatMap((s) =>
  s.lines.map((l, i) => {
    const file = join(out, 'voice', `${s.id}-${i}.wav`)
    return { id: s.id, i, file, raw: `${file}.raw`, note: `${VOICE} ${SPEED}: ${l.say ?? l.text}`, words: l.say ?? l.text }
  }),
)
const fresh = lines.filter(({ file, note }) => {
  const said = `${file}.txt`
  return !existsSync(file) || !existsSync(said) || readFileSync(said, 'utf8') !== note
})

if (fresh.length > 0) {
  const { status } = spawnSync(
    process.env.VIENEU_PYTHON ?? 'python3',
    [join(import.meta.dirname, 'voice.py')],
    {
      input: JSON.stringify({ voice: VOICE, jobs: fresh.map(({ raw, words }) => ({ file: raw, words })) }),
      stdio: ['pipe', 'inherit', 'inherit'],
    },
  )
  if (status !== 0) throw new Error('Chưa đọc được lời: xem README, mục "Phim hướng dẫn"')
}
await Promise.all(
  fresh.map(async ({ file, raw, note }) => {
    // Bỏ khoảng lặng hai đầu, đưa các câu về cùng độ to.
    const filter = `${TRIM},areverse,${TRIM},areverse,atempo=${SPEED},loudnorm=I=-17:TP=-2,aresample=48000`
    await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', filter, '-ac', '1', file])
    rmSync(raw)
    writeFileSync(`${file}.txt`, note)
  }),
)

const lengths: Record<string, number[]> = Object.fromEntries(SPEECH.map((s) => [s.id, []]))
await Promise.all(
  lines.map(async ({ id, i, file }) => {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
    const scene = lengths[id]
    if (scene) scene[i] = Math.round(Number(stdout) * 1000)
  }),
)
writeFileSync(join(out, 'voice.json'), JSON.stringify(lengths, null, 1))
const all = Object.values(lengths).flat()
console.info(`${all.length} câu, ${(all.reduce((a, b) => a + b, 0) / 1000).toFixed(0)} giây`)
