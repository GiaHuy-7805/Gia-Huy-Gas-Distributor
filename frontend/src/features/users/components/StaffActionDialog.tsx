import { Loader2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Switch,
  Label,
} from '../../../shared/ui'
import { formatDate, todayIso } from '../../../shared/utils/format'
import { ROLE_LABELS, type Role } from '../../auth/types'
import { staffService } from '../services/staffService'
import { MAX_REASON_LENGTH, REASON_REQUIRED, type StaffUser } from '../types'
import { validateDate } from '../validation'
import { Field, FormAlert, RolePicker } from './formParts'

export type StaffAction =
  | { kind: 'roles'; staff: StaffUser }
  | { kind: 'lock'; staff: StaffUser }
  | { kind: 'unlock'; staff: StaffUser }
  | { kind: 'leave'; staff: StaffUser }
  | { kind: 'reinstate'; staff: StaffUser }

interface StaffActionDialogProps {
  action: StaffAction
  onClose: () => void
  onDone: (message: string) => void
  onConflict: () => void
}

interface DialogCopy {
  title: string
  description: string
  confirmLabel: string
  destructive: boolean
}

const roleName = (role: Role | undefined) => (role ? ROLE_LABELS[role] : '—')

function buildCopy(action: StaffAction, nextRole: Role | null): DialogCopy {
  const name = action.staff.fullName
  switch (action.kind) {
    case 'roles':
      return {
        title: 'Đổi vai trò',
        description: `Chọn vai trò mới cho ${name}. Quyền truy cập thay đổi theo vai trò ngay sau khi lưu.`,
        confirmLabel: nextRole ? `Đổi sang ${roleName(nextRole)}` : 'Đổi vai trò',
        destructive: action.staff.roles.includes('ADMIN') && nextRole !== 'ADMIN',
      }
    case 'lock':
      return {
        title: 'Khóa tài khoản',
        description: `Bạn sắp khóa tài khoản đăng nhập của ${name}.`,
        confirmLabel: 'Khóa tài khoản',
        destructive: true,
      }
    case 'unlock':
      return {
        title: 'Mở khóa tài khoản',
        description: `Cho phép ${name} đăng nhập trở lại.`,
        confirmLabel: 'Mở khóa',
        destructive: false,
      }
    case 'leave':
      return {
        title: 'Cho nghỉ việc',
        description: `Bạn sắp chuyển ${name} sang trạng thái đã nghỉ việc.`,
        confirmLabel: 'Cho nghỉ việc',
        destructive: true,
      }
    case 'reinstate':
      return {
        title: 'Mở lại hồ sơ nhân viên',
        description: `Cho ${name} quay lại làm việc.`,
        confirmLabel: 'Mở lại hồ sơ',
        destructive: false,
      }
  }
}

function ImpactList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border bg-muted/50 p-3 text-sm">
      <p className="font-semibold">{title}</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">{children}</ul>
    </div>
  )
}

/**
 * Hộp thoại xác nhận cho các thao tác nguy hiểm của BR-26: đổi vai trò, khóa/mở khóa,
 * cho nghỉ việc, mở lại. Mỗi thao tác nêu rõ tác động và hiện lý do backend từ chối (nếu có).
 */
export function StaffActionDialog({ action, onClose, onDone, onConflict }: StaffActionDialogProps) {
  const { staff } = action
  const [role, setRole] = useState<Role | null>(action.kind === 'roles' ? (staff.roles[0] ?? null) : null)
  const [reason, setReason] = useState('')
  const [leftDate, setLeftDate] = useState(todayIso())
  const [unlockAccount, setUnlockAccount] = useState(true)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const copy = buildCopy(action, role)
  const reasonRequired =
    action.kind === 'lock' ? REASON_REQUIRED.lock
      : action.kind === 'leave' ? REASON_REQUIRED.leave
        : action.kind === 'roles' ? REASON_REQUIRED.roles
          : action.kind === 'reinstate' ? REASON_REQUIRED.reinstate
            : false
  const showReason = action.kind !== 'unlock'
  const reasonValue = reason.trim() === '' ? null : reason.trim()

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setFormError(null)

    const errors: Record<string, string> = {}
    if (reasonRequired && reasonValue === null) errors.reason = 'Vui lòng nhập lý do'
    if (reasonValue !== null && reasonValue.length > MAX_REASON_LENGTH) errors.reason = `Lý do tối đa ${MAX_REASON_LENGTH} ký tự`
    if (action.kind === 'roles' && role === null) errors.roles = 'Vui lòng chọn vai trò'
    if (action.kind === 'roles' && role !== null && staff.roles.length === 1 && staff.roles[0] === role) {
      errors.roles = 'Vai trò mới trùng với vai trò hiện tại.'
    }
    if (action.kind === 'leave') {
      const dateError = validateDate(leftDate, 'ngày nghỉ việc')
      if (dateError) errors.leftDate = dateError
      else if (staff.hiredDate && leftDate < staff.hiredDate) errors.leftDate = 'Ngày nghỉ việc không được trước ngày vào làm'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const version = staff.version
      switch (action.kind) {
        case 'roles':
          await staffService.changeRoles(staff.id, { roles: role ? [role] : [], reason: reasonValue, version })
          onDone(`Đã đổi vai trò của ${staff.fullName} sang ${roleName(role ?? undefined)}.`)
          break
        case 'lock':
          await staffService.lockAccount(staff.id, { reason: reasonValue, version })
          onDone(`Đã khóa tài khoản ${staff.username}.`)
          break
        case 'unlock':
          await staffService.unlockAccount(staff.id, { version })
          onDone(`Đã mở khóa tài khoản ${staff.username}.`)
          break
        case 'leave':
          await staffService.markLeft(staff.id, { leftDate, reason: reasonValue, version })
          onDone(`${staff.fullName} đã chuyển sang nghỉ việc. Lịch sử đơn, giao hàng, hóa đơn được giữ nguyên.`)
          break
        case 'reinstate':
          await staffService.reinstate(staff.id, { unlockAccount, reason: reasonValue, version })
          onDone(
            unlockAccount
              ? `Đã mở lại hồ sơ ${staff.fullName} và mở khóa tài khoản.`
              : `Đã mở lại hồ sơ ${staff.fullName}. Tài khoản vẫn đang khóa; hãy mở khóa khi cho phép đăng nhập.`,
          )
          break
      }
    } catch (error) {
      const serverErrors = getFieldErrors(error)
      setFieldErrors(serverErrors)
      setFormError(Object.keys(serverErrors).length > 0 ? null : getErrorMessage(error))
      if (error instanceof ApiError && error.status === 409) onConflict()
    } finally {
      setSubmitting(false)
    }
  }

  const demotesAdmin = action.kind === 'roles' && staff.roles.includes('ADMIN') && role !== null && role !== 'ADMIN'

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto" onInteractOutside={(event) => event.preventDefault()}>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.description}</DialogDescription>
          </DialogHeader>

          {action.kind === 'roles' ? (
            <>
              <RolePicker legend="Vai trò mới" value={role} onChange={setRole} error={fieldErrors.roles} />
              <ImpactList title="Tác động">
                <li>Hiện tại: <strong className="text-foreground">{roleName(staff.roles[0])}</strong> → mới: <strong className="text-foreground">{roleName(role ?? undefined)}</strong>.</li>
                <li>Menu và quyền thao tác của {staff.fullName} đổi theo vai trò mới.</li>
                {demotesAdmin ? <li className="font-medium text-destructive">Tài khoản này sẽ mất toàn quyền quản trị.</li> : null}
              </ImpactList>
            </>
          ) : null}

          {action.kind === 'lock' ? (
            <ImpactList title="Tác động">
              <li>{staff.fullName} không đăng nhập được cho tới khi bạn mở khóa.</li>
              <li>Hồ sơ vẫn ở trạng thái đang làm; đơn, giao hàng, hóa đơn cũ giữ nguyên.</li>
            </ImpactList>
          ) : null}

          {action.kind === 'unlock' ? (
            <ImpactList title="Tác động">
              <li>{staff.fullName} đăng nhập lại được với mật khẩu hiện có.</li>
            </ImpactList>
          ) : null}

          {action.kind === 'leave' ? (
            <>
              <Field label="Ngày nghỉ việc" required error={fieldErrors.leftDate}>
                {(props) => <Input {...props} type="date" value={leftDate} min={staff.hiredDate ?? undefined} onChange={(event) => setLeftDate(event.target.value)} />}
              </Field>
              <ImpactList title="Tác động khi cho nghỉ việc">
                <li>Chuyển trạng thái sang <strong className="text-foreground">Đã nghỉ</strong>, ghi ngày nghỉ.</li>
                <li>Tự khóa đăng nhập của tài khoản <strong className="text-foreground">{staff.username}</strong>.</li>
                <li>Bỏ khỏi danh sách chọn người bán và người giao khi lập đơn mới.</li>
                <li>Không xóa dữ liệu: đơn, giao hàng, hóa đơn cũ vẫn giữ tên {staff.fullName}.</li>
                <li>Có thể mở lại sau nếu nhân viên quay lại.</li>
              </ImpactList>
            </>
          ) : null}

          {action.kind === 'reinstate' ? (
            <>
              <ImpactList title="Tác động">
                <li>Chuyển trạng thái về <strong className="text-foreground">Đang làm</strong>, xóa ngày nghỉ ({formatDate(staff.leftDate)}).</li>
                <li>Có thể chọn lại làm người bán hoặc người giao theo vai trò {roleName(staff.roles[0])}.</li>
              </ImpactList>
              <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
                <div className="space-y-1">
                  <Label htmlFor="reinstate-unlock">Mở khóa tài khoản luôn</Label>
                  <p className="text-xs text-muted-foreground">
                    Tắt nếu muốn mở khóa sau. Khi cho nghỉ việc, tài khoản đã bị khóa tự động.
                  </p>
                </div>
                <Switch id="reinstate-unlock" checked={unlockAccount} onCheckedChange={setUnlockAccount} />
              </div>
            </>
          ) : null}

          {showReason ? (
            <Field
              label="Lý do"
              required={reasonRequired}
              error={fieldErrors.reason}
              hint={reasonRequired ? undefined : 'Không bắt buộc.'}
            >
              {(props) => (
                <textarea
                  {...props}
                  value={reason}
                  maxLength={MAX_REASON_LENGTH}
                  rows={3}
                  onChange={(event) => setReason(event.target.value)}
                  className="flex min-h-20 w-full resize-y rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-colors duration-fast placeholder:text-muted-foreground hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 aria-[invalid=true]:border-destructive"
                />
              )}
            </Field>
          ) : null}

          <FormAlert message={formError} />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Hủy</Button>
            <Button type="submit" variant={copy.destructive ? 'destructive' : 'default'} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {copy.confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
