import { Beef, CupSoda, Fish, GlassWater, Milk, Sandwich, Shirt, Soup } from 'lucide-react'
import { expect, test } from 'vitest'
import { foodIcon } from './food-icon'

test('từ đứng trước quyết định hình, cụm dài thắng từ ngắn', () => {
  expect(foodIcon('Bún bò Huế')).toBe(Soup)
  expect(foodIcon('Bắp bò cắt lát nấu bún')).toBe(Beef)
  expect(foodIcon('Trà sữa')).toBe(CupSoda)
  expect(foodIcon('TRÀ ĐÁ')).toBe(GlassWater)
  expect(foodIcon('Bánh mì thịt')).toBe(Sandwich)
  expect(foodIcon('Nước cốt dừa')).toBe(Milk)
  expect(foodIcon('Áo thun in logo Bún bò')).toBe(Shirt)
})

test('không đoán khi không chắc, và không nhầm dấu', () => {
  expect(foodIcon('Bơ')).toBeNull()
  expect(foodIcon('Cả nhà')).toBeNull()
  expect(foodIcon('Combo số 1')).toBeNull()
  expect(foodIcon('cá kho'.normalize('NFD'))).toBe(Fish)
})
