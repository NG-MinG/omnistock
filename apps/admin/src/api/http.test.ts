import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, configureHttp, http } from './http'

const reply = (r: Response | Error) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      if (r instanceof Error) throw r
      return r
    }),
  )
configureHttp({ token: async () => 't', tenantId: () => 'q1' })
afterEach(() => vi.unstubAllGlobals())
test('gửi token và quán', async () => {
  reply(Response.json([1]))
  expect(await http('/x')).toEqual([1])
  const h = vi.mocked(fetch).mock.calls[0]?.[1]?.headers as Headers
  expect(h.get('x-tenant-id')).toBe('q1')
  expect(h.get('authorization')).toBe('Bearer t')
})
test('204', async () => {
  reply(new Response(null, { status: 204 }))
  expect(await http('/x')).toBeUndefined()
})
test('403 không body', async () => {
  reply(new Response(null, { status: 403 }))
  await expect(http('/x')).rejects.toMatchObject({ status: 403, code: 'HTTP_403' })
})
test('lỗi có code và trường', async () => {
  reply(
    Response.json(
      { code: 'VALIDATION_FAILED', detail: 'd', errors: [{ field: 'name', message: 'm' }] },
      { status: 400 },
    ),
  )
  await expect(http('/x')).rejects.toMatchObject({
    code: 'VALIDATION_FAILED',
    fields: [{ field: 'name' }],
  })
})
test('mất mạng', async () => {
  reply(new TypeError('x'))
  await expect(http('/x')).rejects.toBeInstanceOf(ApiError)
})
