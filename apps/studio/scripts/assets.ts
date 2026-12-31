/**
 * Tải vật thể, chất liệu, ánh sáng của Poly Haven về `kho/` (không đưa vào kho mã).
 * Tất cả theo giấy phép CC0: dùng thương mại được, không phải ghi nguồn. https://polyhaven.com/license
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const models = [
  'plastic_crate_01', 'plastic_crate_02', 'food_apple_01', 'food_lime_01', 'food_pears_asian_01',
  'lemon', 'yellow_onion', 'bananas', 'long_life_food', 'cardboard_box_01', 'wicker_basket_01',
  'wicker_basket_02', 'wooden_bowl_01', 'potted_plant_01', 'potted_plant_04', 'pachira_aquatica_01',
  'BarberShopChair_01', 'wooden_crate_01', 'hanging_industrial_lamp', 'croissant', 'round_spectacles',
  'food_ginger_01', 'brass_pan_01', 'wooden_cutting_board', 'plastic_monobloc_chair_01', 'metal_stool_01',
  'rollershutter_door', 'wooden_display_shelves_01', 'ceramic_vase_01', 'tea_set_01',
]
const textures = [
  'plastered_wall_04', 'yellow_plaster', 'painted_plaster_wall', 'wood_table_worn', 'wood_table_001',
  'cotton_jersey', 'denim_fabric', 'rough_linen', 'terry_cloth', 'waffle_pique_cotton', 'knitted_fleece',
  'terrazzo_tiles',
]
const hdris = ['comfy_cafe', 'photo_studio_loft_hall']
const maps = ['Diffuse', 'Rough', 'nor_gl']

interface File {
  url: string
  md5: string
  include?: Record<string, File>
}
const root = join(import.meta.dirname, '../kho')

async function save(file: File, to: string) {
  if (existsSync(to)) return
  const body = Buffer.from(await (await fetch(file.url)).arrayBuffer())
  if (createHash('md5').update(body).digest('hex') !== file.md5) throw new Error(`Sai mã: ${to}`)
  mkdirSync(dirname(to), { recursive: true })
  writeFileSync(to, body)
}
const about = async (id: string) => (await fetch(`https://api.polyhaven.com/files/${id}`)).json()

const jobs: (() => Promise<unknown>)[] = [
  ...models.map((id) => async () => {
    const file: File = (await about(id)).blend['1k'].blend
    await save(file, join(root, id, `${id}.blend`))
    for (const [path, f] of Object.entries(file.include ?? {})) await save(f, join(root, id, path))
  }),
  ...textures.map((id) => async () => {
    const all = await about(id)
    for (const m of maps) await save(all[m]['2k'].jpg, join(root, id, `${m}.jpg`))
  }),
  ...hdris.map((id) => async () => save((await about(id)).hdri['1k'].hdr, join(root, `${id}.hdr`))),
]
const failed: string[] = []
await Promise.all(
  Array.from({ length: 10 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((e) => failed.push(String(e)))
  }),
)
if (failed.length) throw new Error(failed.join('\n'))
