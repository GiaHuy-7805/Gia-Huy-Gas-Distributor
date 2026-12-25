import { UserRoundX } from 'lucide-react'
import { Card } from '../../../shared/ui'
import { EmptyState } from '../../../shared/components/StateBlocks'

/**
 * Hiệu suất nhân viên: CHƯA triển khai có chủ đích. Tài liệu (Use case, Business rules, wireframe WF-14)
 * không định nghĩa chỉ số hiệu suất nào, và backend chưa có dữ liệu đơn theo người bán/người giao.
 * Không tự bịa chỉ số; không có nút giả.
 */
export function StaffTab() {
  return (
    <Card>
      <EmptyState
        icon={UserRoundX}
        title="Chưa có báo cáo hiệu suất nhân viên"
      />
    </Card>
  )
}
