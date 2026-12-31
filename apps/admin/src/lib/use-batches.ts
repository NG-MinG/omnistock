import { useInfiniteQuery } from '@tanstack/react-query'
import type { Problem } from '@/api/generated/api'

export const BATCH = 100

type Slice<C> = { before?: C; size: number }

/** Giữ đúng một mẻ; dòng dư ra chỉ để biết còn nữa. */
export const batchOf = <R>(rows: R[]) => rows.slice(0, BATCH)

/** Mã để xin mẻ sau, hoặc `undefined` khi đã hết. */
export const nextBatch = <R extends { id: string | number }>(rows: R[]): R['id'] | undefined =>
  rows.length > BATCH ? rows[BATCH - 1]?.id : undefined

/**
 * Danh sách dài, tải từng mẻ từ mới tới cũ. Tải lại thì tải lại mọi mẻ đã mở, nên có dòng mới chen
 * vào cũng không lặp, không sót.
 */
export function useBatches<P, R extends { id: string | number }>(
  key: readonly unknown[],
  load: (slice: Slice<R['id']>) => Promise<P>,
  rowsOf: (page: P) => R[],
) {
  const query = useInfiniteQuery<P, Problem, P[], readonly unknown[], { before?: R['id'] }>({
    queryKey: [...key, 'batches'],
    queryFn: ({ pageParam }) => load({ size: BATCH + 1, ...pageParam }),
    initialPageParam: {},
    getNextPageParam: (page) => {
      const before = nextBatch(rowsOf(page))
      return before === undefined ? undefined : { before }
    },
    select: (data) => data.pages,
  })
  return { query, first: query.data?.[0], rows: query.data?.flatMap((p) => batchOf(rowsOf(p))) }
}
