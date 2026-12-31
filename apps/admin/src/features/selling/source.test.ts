import { describe, expect, it } from 'vitest'
import type { Item, StoreMenu } from '@/api/generated/api'
import { menuOn } from './source'

const item = (id: string, over: Partial<Item> = {}) =>
  ({
    id,
    name: id,
    price: 100,
    usualPrice: 100,
    channelPrices: [],
    notSoldOn: [],
    lacksOptionsOn: [],
    optionGroupIds: [],
    ...over,
  }) as unknown as Item

const menu = {
  categories: [
    {
      id: 'c',
      items: [
        item('m', { notSoldOn: ['SHOPEE'] }),
        item('l', { channelPrices: [{ channel: 'SHOPEE', price: 120 }] }),
        item('only-online', { notSoldOn: ['DIRECT'] }),
        item('sized', { optionGroupIds: ['size'], lacksOptionsOn: ['ZALO'] }),
      ],
    },
  ],
  optionGroups: [
    {
      id: 'size',
      minSelect: 1,
      maxSelect: 1,
      options: [
        { id: 'small', soldOut: true, notSoldOn: ['ZALO'] },
        { id: 'large', soldOut: false, notSoldOn: ['SHOPEE', 'ZALO'] },
      ],
    },
  ],
  products: [{ id: 'p', variants: [{ itemId: 'm' }, { itemId: 'l' }] }],
} as unknown as StoreMenu

const names = (m: StoreMenu) => m.categories.flatMap((c) => c.items.map((i) => i.id))

describe('hàng của một kênh', () => {
  it('bỏ hàng và loại không bán ở kênh, giữ giá của kênh', () => {
    const shopee = menuOn(menu, 'SHOPEE')
    expect(names(shopee)).toEqual(['l', 'only-online', 'sized'])
    expect(shopee.categories[0]?.items[0]?.price).toBe(120)
    expect(shopee.products[0]?.variants.map((v) => v.itemId)).toEqual(['l'])
  })

  it('tại cửa hàng cũng là một kênh', () => {
    expect(names(menuOn(menu, 'DIRECT'))).toEqual(['m', 'l', 'sized'])
  })

  it('bỏ tùy chọn không bán ở kênh; hết nốt thứ còn lại thì hàng hết', () => {
    const at = (channel: 'SHOPEE' | 'DIRECT' | 'ZALO') => {
      const shown = menuOn(menu, channel)
      const sized = shown.categories[0]?.items.find((i) => i.id === 'sized')
      return [shown.optionGroups[0]?.options.map((o) => o.id), sized && !!sized.soldOut]
    }
    expect(at('SHOPEE')).toEqual([['small'], true])
    expect(at('DIRECT')).toEqual([['small', 'large'], false])
    expect(at('ZALO')).toEqual([[], undefined])
  })
})
