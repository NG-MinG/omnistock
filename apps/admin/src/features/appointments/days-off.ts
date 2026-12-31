import type { WorkerView } from '@/api/generated/api'

/** 1 là thứ Hai, 7 là Chủ nhật, như máy chủ. */
const weekdayOf = (day: string) => new Date(day).getUTCDay() || 7

export const isOff = (worker: WorkerView, day: string) =>
  (worker.weeklyOff ?? []).includes(weekdayOf(day)) || (worker.daysOff ?? []).includes(day)
