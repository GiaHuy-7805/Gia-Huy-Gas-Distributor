import { Eye, EyeOff, Loader2, Wand2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from '../../../shared/ui'
import { todayIso } from '../../../shared/utils/format'
import type { Role } from '../../auth/types'
import { staffService } from '../services/staffService'
import type { CreateStaffRequest, StaffUser, UpdateStaffProfileRequest } from '../types'
import {
  LIMITS,
  normalizeOptional,
  validateCreateStaff,
  validateUpdateProfile,
  type FieldErrorMap,
} from '../validation'
import { Field, FormAlert, RolePicker } from './formParts'

interface StaffFormDialogProps {
  /** `null` = tạo mới; có giá trị = sửa hồ sơ của nhân viên đó. */
  staff: StaffUser | null
  onClose: () => void
  onSaved: (saved: StaffUser, message: string) => void
  /** Gọi khi backend báo xung đột phiên bản để trang tải lại danh sách khi đóng hộp thoại. */
  onConflict: () => void
}

/** Sinh mật khẩu ngẫu nhiên 12 ký tự (có chữ và số), bỏ các ký tự dễ nhầm như 0/O, 1/l/I. */
function generatePassword(): string {
  const letters = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const pool = letters + digits
  const bytes = crypto.getRandomValues(new Uint32Array(12))
  const chars = Array.from(bytes, (value) => pool[value % pool.length])
  chars[0] = letters[bytes[0] % letters.length]
  chars[1] = digits[bytes[1] % digits.length]
  return chars.join('')
}

export function StaffFormDialog({ staff, onClose, onSaved, onConflict }: StaffFormDialogProps) {
  const isEdit = staff !== null
  const [fullName, setFullName] = useState(staff?.fullName ?? '')
  const [username, setUsername] = useState(staff?.username ?? '')
  const [phone, setPhone] = useState(staff?.phone ?? '')
  const [email, setEmail] = useState(staff?.email ?? '')
  const [hiredDate, setHiredDate] = useState(staff?.hiredDate ?? todayIso())
  const [role, setRole] = useState<Role | null>(null)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<FieldErrorMap>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setFormError(null)

    const profile = {
      fullName: fullName.trim(),
      phone: normalizeOptional(phone),
      email: normalizeOptional(email),
      hiredDate,
    }

    let request: CreateStaffRequest | UpdateStaffProfileRequest
    let clientErrors: FieldErrorMap
    if (staff) {
      request = { ...profile, version: staff.version }
      clientErrors = validateUpdateProfile(request)
    } else {
      request = { ...profile, username: username.trim(), roles: role ? [role] : [], initialPassword: password }
      clientErrors = validateCreateStaff(request)
    }
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    setSubmitting(true)
    try {
      if (staff) {
        const saved = await staffService.updateProfile(staff.id, request as UpdateStaffProfileRequest)
        onSaved(saved, `Đã cập nhật hồ sơ ${saved.fullName}.`)
      } else {
        const saved = await staffService.create(request as CreateStaffRequest)
        onSaved(saved, `Đã thêm nhân viên ${saved.fullName} (tài khoản ${saved.username}).`)
      }
    } catch (error) {
      const serverErrors = getFieldErrors(error)
      setErrors(serverErrors)
      setFormError(Object.keys(serverErrors).length > 0 ? null : getErrorMessage(error))
      if (error instanceof ApiError && error.status === 409) onConflict()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting) onClose() }}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto" onInteractOutside={(event) => event.preventDefault()}>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>{isEdit ? 'Sửa hồ sơ nhân viên' : 'Thêm nhân viên'}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? 'Cập nhật thông tin cá nhân và ngày vào làm. Vai trò và trạng thái được đổi bằng các thao tác riêng.'
                : 'Tạo hồ sơ, gán vai trò và cấp tài khoản đăng nhập cho nhân viên mới.'}
            </DialogDescription>
          </DialogHeader>

          <FormAlert message={formError} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Họ và tên" required error={errors.fullName}>
                {(props) => (
                  <Input {...props} value={fullName} maxLength={LIMITS.fullName} autoComplete="off" autoFocus
                    onChange={(event) => setFullName(event.target.value)} />
                )}
              </Field>
            </div>
            <Field
              label="Tên đăng nhập"
              required={!isEdit}
              error={errors.username}
              hint={isEdit ? 'Không đổi được tên đăng nhập sau khi tạo.' : 'Chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.'}
            >
              {(props) => (
                <Input {...props} value={username} maxLength={LIMITS.username} readOnly={isEdit} disabled={isEdit}
                  autoComplete="off" autoCapitalize="none" spellCheck={false}
                  onChange={(event) => setUsername(event.target.value)} />
              )}
            </Field>
            <Field label="Ngày vào làm" required error={errors.hiredDate}>
              {(props) => <Input {...props} type="date" value={hiredDate} onChange={(event) => setHiredDate(event.target.value)} />}
            </Field>
            <Field label="Số điện thoại" error={errors.phone}>
              {(props) => (
                <Input {...props} type="tel" inputMode="tel" value={phone} maxLength={LIMITS.phone} autoComplete="off"
                  onChange={(event) => setPhone(event.target.value)} />
              )}
            </Field>
            <Field label="Email" error={errors.email}>
              {(props) => (
                <Input {...props} type="email" value={email} maxLength={LIMITS.email} autoComplete="off"
                  onChange={(event) => setEmail(event.target.value)} />
              )}
            </Field>
          </div>

          {!isEdit ? (
            <>
              <RolePicker legend="Vai trò" value={role} onChange={setRole} error={errors.roles} />
              <Field
                label="Mật khẩu ban đầu"
                required
                error={errors.initialPassword}
                hint={`Từ ${LIMITS.passwordMin} đến ${LIMITS.passwordMax} ký tự, có cả chữ và số. Nhân viên sẽ phải đổi mật khẩu ở lần đăng nhập đầu.`}
              >
                {(props) => (
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input {...props} type={showPassword ? 'text' : 'password'} value={password} maxLength={LIMITS.passwordMax}
                        autoComplete="new-password" className="pr-10 font-mono"
                        onChange={(event) => setPassword(event.target.value)} />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        aria-pressed={showPassword}
                        className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                    <Button type="button" variant="outline"
                      onClick={() => { setPassword(generatePassword()); setShowPassword(true) }}>
                      <Wand2 className="h-4 w-4" aria-hidden="true" /> Tạo ngẫu nhiên
                    </Button>
                  </div>
                )}
              </Field>
            </>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Hủy</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {isEdit ? 'Lưu thay đổi' : 'Thêm nhân viên'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
