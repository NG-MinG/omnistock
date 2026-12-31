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
