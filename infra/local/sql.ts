import { execFileSync } from 'node:child_process'

/** Vào database của máy dev bằng tài khoản quản trị, để kiểm thứ API không trả ra. */
export const sql = (query: string) =>
  execFileSync(
    'docker',
    [
      'exec',
      'omnistock-postgres-1',
      'psql',
      '-U',
      'postgres',
      '-Atq',
      '-d',
      process.env.DB_NAME ?? 'omnistock',
      '-c',
      query,
    ],
    { encoding: 'utf8' },
  ).trim()

/** Khách ở bàn này đã ngồi từng ấy phút: lùi giờ vào và mọi đồng hồ của bàn. */
export function seatedBack(session: string, minutes: number) {
  const back = `- interval '${minutes} minutes'`
  sql(`update table_session set opened_at = opened_at ${back} where id = '${session}'`)
  sql(`update table_clock set started_at = started_at ${back} where session_id = '${session}'`)
}

/**
 * Lùi một đơn vừa đóng về ngày trước, để có số liệu nhiều ngày mà không phải chờ. API không có và
 * không được có đường nào làm việc này. `at` là biểu thức SQL cho giờ đóng.
 */
export function closedBack(
  order: string,
  days: number,
  at = `closed_at - interval '${days} days'`,
) {
  sql(
    `update sales_order set business_date = business_date - ${days}, closed_at = ${at} where id = '${order}'`,
  )
}

/** Phiếu kho này nhận từ mấy ngày trước. */
export const receivedBack = (document: string, days: number) =>
  sql(
    `update stock_document set created_at = created_at - interval '${days} days' where id = '${document}'`,
  )

/** Bàn này mua vé buffet từ từng ấy phút trước: lùi cả giờ bắt đầu lẫn giờ hết. */
export const buffetBack = (order: string, minutes: number) =>
  sql(
    `update order_buffet set started_at = started_at - interval '${minutes} minutes', ends_at = ends_at - interval '${minutes} minutes' where order_id = '${order}'`,
  )
