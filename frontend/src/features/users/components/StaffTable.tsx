import { KeyRound, Lock, LockOpen, Pencil, RotateCcw, ShieldCheck, UserX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, Button, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatDateTime } from '../../../shared/utils/format'
import { ROLE_LABELS } from '../../auth/types'
import type { StaffUser } from '../types'
import type { StaffAction } from './StaffActionDialog'

interface StaffTableProps {
  items: readonly StaffUser[]
  /** Offset STT theo trang hiện tại. */
  startIndex?: number
  /** Id người đang đăng nhập/xem thử, dùng để chặn tự khóa/hạ quyền. */
  viewerId: string | null
  /** ADMIN (USER_WRITE) mới thấy cột thao tác. MANAGER chỉ xem. */
  canWrite: boolean
  onEdit: (staff: StaffUser) => void
  onAction: (action: StaffAction) => void
}

const SELF_REASON = 'Bạn không thể tự thực hiện thao tác này trên tài khoản của chính mình.'

interface RowActionProps {
  label: string
  icon: ReactNode
  onClick: () => void
  disabledReason?: string
  destructive?: boolean
}

/** Nút thao tác trong dòng; khi bị chặn vẫn giải thích lý do (title + aria-label). */
function RowAction({ label, icon, onClick, disabledReason, destructive = false }: RowActionProps) {
  const disabled = Boolean(disabledReason)
  return (
    <span title={disabledReason}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={onClick}
        aria-label={disabledReason ? `${label} — ${disabledReason}` : label}
        className={destructive && !disabled ? 'text-destructive hover:bg-destructive/10' : undefined}
      >
        {icon}
        {label}
      </Button>
    </span>
  )
}

export function StaffTable({ items, startIndex = 0, viewerId, canWrite, onEdit, onAction }: StaffTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-12 text-center">STT</TableHead>
          <TableHead>Họ tên</TableHead>
          <TableHead>Tài khoản</TableHead>
          <TableHead>Vai trò</TableHead>
          <TableHead>Ngày vào làm</TableHead>
          <TableHead>Trạng thái</TableHead>
          <TableHead>Đăng nhập</TableHead>
          {canWrite ? <TableHead>Thao tác</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((staff, index) => {
          const isSelf = staff.id === viewerId
          const left = staff.employmentStatus === 'DA_NGHI'
          const locked = staff.accountStatus === 'LOCKED'
          return (
            <TableRow key={staff.id} className={left ? 'text-muted-foreground' : undefined}>
              <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{startIndex + index + 1}</TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                  {staff.fullName}
                  {isSelf ? <Badge variant="info">Bạn</Badge> : null}
                </div>
                <div className="text-xs text-muted-foreground">
                  {[staff.phone, staff.email].filter(Boolean).join(' · ') || 'Chưa có liên hệ'}
                </div>
              </TableCell>
              <TableCell>
                <div className="font-mono text-sm">{staff.username}</div>
                {staff.mustChangePassword ? (
                  <div className="flex items-center gap-1 text-xs text-warning">
                    <KeyRound className="h-3 w-3" aria-hidden="true" /> Chờ đổi mật khẩu
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">Đăng nhập: {formatDateTime(staff.lastLoginAt)}</div>
                )}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <span>{staff.roles.map((role) => ROLE_LABELS[role]).join(', ')}</span>
                </div>
                <div className="font-mono text-xs text-muted-foreground">{staff.roles.join(', ')}</div>
              </TableCell>
              <TableCell>{formatDate(staff.hiredDate)}</TableCell>
              <TableCell>
                <StatusBadge status={staff.employmentStatus} />
                {left ? <div className="mt-1 text-xs text-muted-foreground">Nghỉ {formatDate(staff.leftDate)}</div> : null}
              </TableCell>
              <TableCell>
                {locked ? (
                  <Badge variant="destructive"><Lock className="h-3 w-3" aria-hidden="true" /> Đã khóa</Badge>
                ) : (
                  <Badge variant="success">Đang hoạt động</Badge>
                )}
              </TableCell>
              {canWrite ? (
                <TableCell>
                  <div className="flex flex-wrap gap-0.5">
                    <RowAction label="Sửa" icon={<Pencil className="h-4 w-4" aria-hidden="true" />} onClick={() => onEdit(staff)} />
                    {left ? (
                      <RowAction label="Mở lại" icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />} onClick={() => onAction({ kind: 'reinstate', staff })} />
                    ) : (
                      <>
                        <RowAction
                          label="Đổi vai trò"
                          icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                          disabledReason={isSelf ? SELF_REASON : undefined}
                          onClick={() => onAction({ kind: 'roles', staff })}
                        />
                        {locked ? (
                          <RowAction label="Mở khóa" icon={<LockOpen className="h-4 w-4" aria-hidden="true" />} onClick={() => onAction({ kind: 'unlock', staff })} />
                        ) : (
                          <RowAction
                            label="Khóa"
                            destructive
                            icon={<Lock className="h-4 w-4" aria-hidden="true" />}
                            disabledReason={isSelf ? SELF_REASON : undefined}
                            onClick={() => onAction({ kind: 'lock', staff })}
                          />
                        )}
                        <RowAction
                          label="Cho nghỉ việc"
                          destructive
                          icon={<UserX className="h-4 w-4" aria-hidden="true" />}
                          disabledReason={isSelf ? SELF_REASON : undefined}
                          onClick={() => onAction({ kind: 'leave', staff })}
                        />
                      </>
                    )}
                  </div>
                </TableCell>
              ) : null}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
