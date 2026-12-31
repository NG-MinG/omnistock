import { GraduationCap } from 'lucide-react'
import { Bar } from '@/components/bar'

/** Khách lỡ vào chỗ tập huấn phải biết mặt hàng gọi ở đây không ai làm (TEN-5). */
export function TrainingBar() {
  return <Bar icon={GraduationCap}>Đang tập huấn, đơn ở đây không có thật.</Bar>
}
