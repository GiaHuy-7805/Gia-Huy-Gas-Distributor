import { ExternalLink, UserRoundX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Button, Card, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate } from '../../../shared/utils/format'
import { ROLE_LABELS } from '../../auth/types'
import { settingsService } from '../services/settingsService'

type StaffFilter = 'DANG_LAM' | 'DA_NGHI' | 'ALL'

/**
 * Bảng rút gọn, chỉ đọc (UC-26, BR-26). Thêm, đổi vai trò, khóa/mở tài khoản và cho nghỉ việc
 * có hộp xác nhận riêng ở trang Người dùng (WF-04a), nên ở đây chỉ liên kết sang đó thay vì nhân đôi thao tác.
 */
export function StaffTab() {
  const { state, reload } = useLoadState(() => settingsService.listStaff())
  const [filter, setFilter] = useState<StaffFilter>('DANG_LAM')

  const staff = state.status === 'success' ? state.data : null
  const counts = useMemo(
    () => ({
      DANG_LAM: staff?.filter((member) => member.status === 'DANG_LAM').length ?? 0,
      DA_NGHI: staff?.filter((member) => member.status === 'DA_NGHI').length ?? 0,
      ALL: staff?.length ?? 0,
    }),
    [staff],
  )
  const visible = useMemo(() => (staff ?? []).filter((member) => filter === 'ALL' || member.status === filter), [staff, filter])

  if (state.status === 'loading') return <LoadingBlock label="Đang tải danh sách nhân viên…" />
  if (state.status === 'error') return <LoadErrorNotice error={state.error} onRetry={reload} />

  const filters: { id: StaffFilter; label: string }[] = [
    { id: 'DANG_LAM', label: `Đang làm (${counts.DANG_LAM})` },
    { id: 'DA_NGHI', label: `Đã nghỉ (${counts.DA_NGHI})` },
    { id: 'ALL', label: `Tất cả (${counts.ALL})` },
  ]

  return (
    <div className="space-y-4">
      <InlineNotice
        variant="info"
        action={
          <Button asChild size="sm" variant="outline">
            <Link to={ROUTE_PATHS.users}>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Mở trang Người dùng
            </Link>
          </Button>
        }
      >
        Đây là bảng xem nhanh. Thêm nhân viên, đổi vai trò, khóa tài khoản và cho nghỉ việc thực hiện ở trang Người dùng.
        Nhân viên nghỉ việc không bị xóa: tài khoản bị khóa, bỏ khỏi danh sách chọn người giao/bán, lịch sử được giữ (BR-26).
      </InlineNotice>

      <Card>
        <div className="flex flex-wrap gap-2 p-4" role="group" aria-label="Lọc theo trạng thái làm việc">
          {filters.map((item) => (
            <Button key={item.id} size="sm" variant={filter === item.id ? 'default' : 'outline'} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
              {item.label}
            </Button>
          ))}
        </div>
        {visible.length === 0 ? (
          <EmptyState title="Không có nhân viên nào">Không có ai ở trạng thái này.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Họ tên</TableHead>
                <TableHead>Vai trò</TableHead>
                <TableHead>Tài khoản</TableHead>
                <TableHead>Vào làm</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((member) => (
                <TableRow key={member.id} className={member.status === 'DA_NGHI' ? 'text-muted-foreground' : undefined}>
                  <TableCell className="font-semibold">{member.fullName}</TableCell>
                  <TableCell>{ROLE_LABELS[member.role]} <span className="text-xs text-muted-foreground">({member.role})</span></TableCell>
                  <TableCell>
                    {member.username}
                    {member.status === 'DA_NGHI' ? <span className="ml-1.5 inline-flex items-center gap-1 text-xs"><UserRoundX className="h-3.5 w-3.5" aria-hidden="true" />đã khóa</span> : null}
                  </TableCell>
                  <TableCell>{formatDate(member.joinedOn)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={member.status} />
                      {member.leftOn ? <span className="text-xs">từ {formatDate(member.leftOn)}</span> : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  )
}
