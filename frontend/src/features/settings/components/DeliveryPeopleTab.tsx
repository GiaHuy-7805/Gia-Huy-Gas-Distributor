import { BarChart3, Loader2, Pencil, Plus, Search, UserCheck, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import type { FieldErrors } from '../../../shared/api/types'
import { EmptyState, LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { FormField } from '../../../shared/components/FormField'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { deliveryPersonService } from '../../orders/services/deliveryPersonService'
import type { DeliveryPerson } from '../../orders/types'
import { validateDeliveryPerson } from '../utils'

type StatusFilter = 'DANG_LAM' | 'DA_NGHI' | 'ALL'

interface DeliveryPeopleTabProps {
  /** `true` với ADMIN (`DELIVERY_PERSON_WRITE`); `false` với MANAGER chỉ xem. */
  canWrite?: boolean
}

/**
 * Danh sách người giao hàng (chỉ là danh sách tên để phân công, KHÔNG phải tài khoản): không có username, mật khẩu,
 * vai trò, quyền hay lịch sử đăng nhập. Dùng `deliveryPersonService` của module Đơn hàng, là nguồn duy nhất;
 * Danh sách đơn chỉ cho gán người đang làm, còn đơn cũ giữ nguyên tên người giao đã chụp trên đơn.
 */
export function DeliveryPeopleTab({ canWrite = true }: DeliveryPeopleTabProps = {}) {
  const { state, reload } = useLoadState(() => deliveryPersonService.list())
  const [filter, setFilter] = useState<StatusFilter>('DANG_LAM')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<DeliveryPerson | 'new' | null>(null)
  const [toggling, setToggling] = useState<DeliveryPerson | null>(null)
  const [toggleError, setToggleError] = useState<string | null>(null)
  const [togglingBusy, setTogglingBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const people = state.status === 'success' ? state.data : null
  const counts = useMemo(
    () => ({
      DANG_LAM: people?.filter((person) => person.status === 'DANG_LAM').length ?? 0,
      DA_NGHI: people?.filter((person) => person.status === 'DA_NGHI').length ?? 0,
      ALL: people?.length ?? 0,
    }),
    [people],
  )
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (people ?? []).filter((person) => {
      if (filter !== 'ALL' && person.status !== filter) return false
      if (!q) return true
      return person.fullName.toLowerCase().includes(q) || (person.phone ?? '').toLowerCase().includes(q)
    })
  }, [people, filter, search])

  if (state.status === 'loading') return <LoadingBlock label="Đang tải danh sách người giao…" />
  if (state.status === 'error') return <LoadErrorNotice error={state.error} onRetry={reload} />

  const filters: { id: StatusFilter; label: string }[] = [
    { id: 'DANG_LAM', label: `Đang làm (${counts.DANG_LAM})` },
    { id: 'DA_NGHI', label: `Đã nghỉ (${counts.DA_NGHI})` },
    { id: 'ALL', label: `Tất cả (${counts.ALL})` },
  ]

  const confirmToggle = async () => {
    if (!toggling) return
    setTogglingBusy(true)
    setToggleError(null)
    try {
      const next = toggling.status === 'DANG_LAM' ? 'DA_NGHI' : 'DANG_LAM'
      await deliveryPersonService.setStatus(toggling.id, next)
      setNotice(next === 'DA_NGHI' ? `Đã cho ${toggling.fullName} ngừng hoạt động.` : `Đã cho ${toggling.fullName} làm việc lại.`)
      setToggling(null)
      reload()
    } catch (error) {
      setToggleError(`Chưa đổi được trạng thái. ${getErrorMessage(error)}`)
    } finally {
      setTogglingBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {notice ? <InlineNotice variant="success">{notice}</InlineNotice> : null}

      <Card className="overflow-hidden">
        <div className="space-y-3 border-b p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo trạng thái hoạt động">
              {filters.map((item) => (
                <Button key={item.id} size="sm" variant={filter === item.id ? 'default' : 'outline'} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
                  {item.label}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" asChild>
                <Link to={`${ROUTE_PATHS.reports}?tab=performance`}>
                  <BarChart3 className="h-4 w-4" aria-hidden="true" /> Hiệu suất & thưởng
                </Link>
              </Button>
              {canWrite ? (
                <Button size="sm" onClick={() => { setNotice(null); setEditing('new') }}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Thêm người giao
                </Button>
              ) : null}
            </div>
          </div>
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm tên hoặc số điện thoại người giao…"
              className="pl-9"
            />
          </div>
        </div>
        {visible.length === 0 ? (
          <EmptyState title="Không có người giao nào">Không có ai khớp bộ lọc hiện tại.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12 text-center">STT</TableHead>
                <TableHead>Họ tên</TableHead>
                <TableHead>Số điện thoại</TableHead>
                <TableHead>Trạng thái</TableHead>
                {canWrite ? <TableHead className="text-right">Thao tác</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((person, index) => (
                <TableRow key={person.id} className={person.status === 'DA_NGHI' ? 'text-muted-foreground' : undefined}>
                  <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{index + 1}</TableCell>
                  <TableCell className="font-semibold">{person.fullName}</TableCell>
                  <TableCell className="tabular-nums">{person.phone ?? '—'}</TableCell>
                  <TableCell><StatusBadge status={person.status} /></TableCell>
                  {canWrite ? (
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" aria-label={`Sửa ${person.fullName}`} onClick={() => { setNotice(null); setEditing(person) }}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          Sửa
                        </Button>
                        <Button size="sm" variant="outline" aria-label={`${person.status === 'DANG_LAM' ? 'Ngừng hoạt động' : 'Làm lại'}: ${person.fullName}`} onClick={() => { setNotice(null); setToggleError(null); setToggling(person) }}>
                          {person.status === 'DANG_LAM' ? <UserX className="h-4 w-4" aria-hidden="true" /> : <UserCheck className="h-4 w-4" aria-hidden="true" />}
                          {person.status === 'DANG_LAM' ? 'Ngừng hoạt động' : 'Làm lại'}
                        </Button>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {editing ? (
        <DeliveryPersonDialog
          key={editing === 'new' ? 'new' : editing.id}
          person={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved, created) => {
            setEditing(null)
            setNotice(created ? `Đã thêm người giao ${saved.fullName}.` : `Đã lưu thông tin ${saved.fullName}.`)
            reload()
          }}
        />
      ) : null}

      <ConfirmDialog
        open={toggling !== null}
        onOpenChange={(open) => { if (!open && !togglingBusy) setToggling(null) }}
        title={toggling?.status === 'DANG_LAM' ? 'Cho người giao ngừng hoạt động?' : 'Cho người giao làm việc lại?'}
        description={
          toggling?.status === 'DANG_LAM'
            ? `${toggling.fullName} sẽ không còn xuất hiện trong danh sách chọn người giao cho đơn mới. Các đơn đã gán vẫn giữ nguyên tên.`
            : `${toggling?.fullName ?? ''} sẽ xuất hiện lại trong danh sách chọn người giao cho đơn mới.`
        }
        confirmLabel={toggling?.status === 'DANG_LAM' ? 'Ngừng hoạt động' : 'Làm lại'}
        destructive={toggling?.status === 'DANG_LAM'}
        loading={togglingBusy}
        errorMessage={toggleError}
        onConfirm={confirmToggle}
      />
    </div>
  )
}

interface DeliveryPersonDialogProps {
  person: DeliveryPerson | null
  onClose: () => void
  onSaved: (person: DeliveryPerson, created: boolean) => void
}

function DeliveryPersonDialog({ person, onClose, onSaved }: DeliveryPersonDialogProps) {
  const [fullName, setFullName] = useState(person?.fullName ?? '')
  const [phone, setPhone] = useState(person?.phone ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    const found = validateDeliveryPerson({ fullName, phone })
    setErrors(found)
    setSubmitError(null)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    try {
      const input = { fullName, phone }
      const saved = person ? await deliveryPersonService.update(person.id, input) : await deliveryPersonService.create(input)
      onSaved(saved, person === null)
    } catch (error) {
      setErrors(getFieldErrors(error))
      setSubmitError(`Chưa lưu được. ${getErrorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !saving ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{person ? `Sửa người giao · ${person.fullName}` : 'Thêm người giao hàng'}</DialogTitle>
          <DialogDescription>Chỉ lưu tên và số điện thoại để phân công. Người giao không có tài khoản đăng nhập.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-4">
          <FormField id="delivery-name" label="Họ tên" required error={errors.fullName}>
            {(control) => <Input {...control} value={fullName} maxLength={80} autoComplete="off" onChange={(event) => setFullName(event.target.value)} />}
          </FormField>
          <FormField id="delivery-phone" label="Số điện thoại" helper="Không bắt buộc." error={errors.phone}>
            {(control) => <Input {...control} value={phone} inputMode="tel" autoComplete="off" onChange={(event) => setPhone(event.target.value)} />}
          </FormField>
          {submitError ? <InlineNotice variant="error">{submitError}</InlineNotice> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Hủy</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {person ? 'Lưu' : 'Thêm người giao'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
