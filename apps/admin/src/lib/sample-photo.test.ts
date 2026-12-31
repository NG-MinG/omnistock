import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { samplePhoto } from './sample-photo'

const kind = (name: string) => samplePhoto(name)?.small.match(/([a-z]+)-nho/)?.[1]

it('chọn ảnh theo từ đứng trước, cụm dài thắng', () => {
  expect(kind('Bún bò Huế')).toBe('bun')
  expect(kind('Bún chả Hà Nội')).toBe('buncha')
  expect(kind('Trà sữa trân châu')).toBe('trasua')
  expect(kind('Trà đá')).toBe('tra')
  expect(kind('Bắp bò Mỹ')).toBe('thitbo')
})

it('không có ảnh đúng thì không ghép tạm', () => {
  for (const name of ['Cá kho', 'Bia Hà Nội', 'Cơm', 'Combo trưa', 'Áo thun in logo Bún bò'])
    expect(samplePhoto(name)).toBeNull()
})

it('ảnh nào cũng có đủ hai cỡ và có ghi nguồn', () => {
  const folder = 'src/assets/anh-mau'
  const sources = readFileSync(`${folder}/NGUON.md`, 'utf8')
  const names = readdirSync(folder).filter((f) => f.endsWith('.webp'))
  expect(names.length).toBeGreaterThan(0)
  for (const file of names) {
    const name = file.replace(/(-nho)?\.webp$/, '')
    expect(names).toContain(`${name}-nho.webp`)
    expect(names).toContain(`${name}.webp`)
    expect(sources).toMatch(new RegExp(`^\\| ${name} +\\|`, 'm'))
  }
})
