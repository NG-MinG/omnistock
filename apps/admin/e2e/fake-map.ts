import { createServer } from 'node:http'

/**
 * Bản đồ giả cho test trình duyệt, trả lời theo đúng dạng của TrackAsia. Playwright tự mở, tự tắt.
 * Quãng đường nằm sẵn trong mã địa chỉ: `m2400` là 2.400 m. Gõ chữ có "hỏng" thì trả lỗi.
 */
const PORT = 8097
const PLACES = [
  {
    id: 'm2400',
    name: '227 Đường Nguyễn Văn Cừ',
    address: '227 Đường Nguyễn Văn Cừ, Phường Chợ Quán, Thành phố Hồ Chí Minh',
  },
  {
    id: 'm9000',
    name: '1 Đường Võ Văn Ngân',
    address: '1 Đường Võ Văn Ngân, Phường Thủ Đức, Thành phố Hồ Chí Minh',
  },
  // Địa điểm có tên: hai nơi khác nhau nhưng địa chỉ giống hệt, như các nhà ga sân bay.
  {
    id: 'm2700',
    name: 'Cửa Đông - Chợ Bến Thành',
    address: 'Phường Bến Thành, Thành phố Hồ Chí Minh',
  },
  {
    id: 'm2800',
    name: 'Cửa Nam - Chợ Bến Thành',
    address: 'Phường Bến Thành, Thành phố Hồ Chí Minh',
  },
]

createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://localhost:${PORT}`)
  const ask = (name: string) => url.searchParams.get(name) ?? ''
  const reply = (status: number, body: unknown) => {
    response.writeHead(status, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify(body))
  }
  if (url.pathname === '/') return reply(200, {})
  if (url.pathname.endsWith('/autocomplete/json')) {
    if (ask('input').includes('hỏng')) return reply(503, {})
    return reply(200, {
      status: 'OK',
      predictions: PLACES.map((p) => ({
        place_id: p.id,
        name: p.name,
        formatted_address: p.address,
      })),
    })
  }
  if (url.pathname.endsWith('/details/json')) {
    const place = PLACES.find((p) => p.id === ask('place_id'))
    if (!place) return reply(400, { status: 'INVALID_REQUEST' })
    return reply(200, {
      status: 'OK',
      result: {
        name: place.name,
        formatted_address: place.address,
        address_components: [
          { long_name: 'Thành phố Hồ Chí Minh', types: ['administrative_area_level_1'] },
        ],
        geometry: { location: { lat: 10.7769, lng: 106.7 + Number(place.id.slice(1)) / 1e6 } },
      },
    })
  }
  const metres = Number(ask('destination').split('.')[2]) - 700_000
  return reply(200, { status: 'OK', routes: [{ legs: [{ distance: { value: metres } }] }] })
}).listen(PORT, 'localhost')
