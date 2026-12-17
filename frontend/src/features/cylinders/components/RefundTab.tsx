import { CircleCheck, CircleAlert, Landmark, Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { FieldError } from '../../../shared/components/FieldError'
import { EmptyState, ErrorState, LoadingRows } from '../../../shared/components/QueryStates'
import { useAsyncData } from '../../../shared/hooks/useAsyncData'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import {
  Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Checkbox, Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea,
} from '../../../shared/ui'
import type { ViewerIdentity } from '../../auth/types'
import { ImpactList } from '../../../shared/components/ImpactList'
import { cylinderService } from '../services/cylinderService'
import { CYLINDER_TYPE_LABELS, type ShellDeposit } from '../types'

type FieldKey = 'receivedShells' | 'amount' | 'method' | 'note' | 'form'

interface RefundTabProps {
  viewer: ViewerIdentity
  initialDepositId?: string
}

/** UC-24, BR-05b: hoàn cọc khi khách trả vỏ. Chỉ ADMIN/MANAGER (quyền DEPOSIT_REFUND). */
export function RefundTab({ viewer, initialDepositId }: RefundTabProps) {
  const key = `${viewer.id}|${viewer.roles.join(',')}`
  const deposits = useAsyncData(() => cylinderService.listHoldingDeposits(viewer), key, { errorMessage: 'Không tải được danh sách cọc đang giữ.' })
  const methods = useAsyncData(() => cylinderService.getRefundMethods(viewer), key, { errorMessage: 'Không tải được phương thức hoàn.' })

  const holding = useMemo<readonly ShellDeposit[]>(() => (deposits.state.phase === 'ready' ? deposits.state.data : []), [deposits.state])
  const [customerId, setCustomerId] = useState('')
  const [depositId, setDepositId] = useState(initialDepositId ?? '')
  const [received, setReceived] = useState(false)
  const [amount, setAmount] = useState<string | null>(null)
  const [method, setMethod] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState<ShellDeposit | null>(null)

  const customers = useMemo(() => {
    const map = new Map<string, ShellDeposit['customer']>()
    holding.forEach((deposit) => map.set(deposit.customer.id, deposit.customer))
    return [...map.values()]
  }, [holding])
  const selected = holding.find((deposit) => deposit.id === depositId)
  const effectiveCustomerId = customerId || selected?.customer.id || ''
  const customerDeposits = holding.filter((deposit) => deposit.customer.id === effectiveCustomerId)
  const deposit = selected && selected.customer.id === effectiveCustomerId ? selected : undefined
  const amountText = amount ?? (deposit ? String(deposit.amount) : '')
  const amountValue = Number(amountText)
  const methodList = methods.state.phase === 'ready' ? methods.state.data : []

  const chooseCustomer = (id: string) => {
    setCustomerId(id)
    const options = holding.filter((item) => item.customer.id === id)
    setDepositId(options.length === 1 ? options[0].id : '')
    setAmount(null); setReceived(false); setErrors({}); setDone(null)
  }
  const chooseDeposit = (id: string) => {
    setDepositId(id); setAmount(null); setReceived(false); setErrors({}); setDone(null)
  }

  /** Kiểm tra sơ bộ để báo lỗi sớm; backend kiểm tra lại và là nơi quyết định. */
  const validate = (): boolean => {
    if (!deposit) return false
    const next: Partial<Record<FieldKey, string>> = {}
    if (!received) next.receivedShells = 'Cần xác nhận đã nhận lại vỏ từ khách trước khi hoàn cọc.'
    if (!Number.isInteger(amountValue) || amountValue <= 0) next.amount = 'Số tiền hoàn phải là số nguyên VND lớn hơn 0.'
    else if (amountValue > deposit.amount) next.amount = `Không được hoàn quá số cọc đang giữ (${formatVnd(deposit.amount)}).`
    else if (amountValue < deposit.amount && !note.trim()) next.note = 'Hoàn ít hơn số cọc đang giữ: cần ghi chú lý do.'
    if (!method) next.method = 'Chọn phương thức hoàn.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const confirm = async () => {
    if (!deposit) return
    setSubmitting(true)
    try {
      const refunded = await cylinderService.refundDeposit({ depositId: deposit.id, receivedShells: received, amount: amountValue, method, note }, viewer)
      setDone(refunded)
      setConfirmOpen(false)
      setDepositId(''); setAmount(null); setReceived(false); setNote(''); setMethod('')
      deposits.reload()
    } catch (error) {
      const fields = error instanceof ApiError ? error.fieldErrors : {}
      setErrors({ receivedShells: fields.receivedShells, amount: fields.amount, method: fields.method, note: fields.note, form: Object.keys(fields).length === 0 ? getErrorMessage(error, 'Không hoàn được cọc vỏ.') : undefined })
      setConfirmOpen(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (deposits.state.phase === 'loading') return <Card><LoadingRows label="Đang tải cọc đang giữ" /></Card>
  if (deposits.state.phase === 'error') return <Card><ErrorState title="Không tải được cọc đang giữ" message={deposits.state.message} onRetry={deposits.reload} /></Card>

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Hoàn cọc vỏ</CardTitle>
          <CardDescription>Khách ngừng dùng gas và trả vỏ: nhận lại vỏ rồi hoàn cọc. Chỉ chủ cửa hàng và quản lý được thực hiện.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {done?.refund ? (
            <div role="status" className="flex gap-3 rounded-lg border border-success/30 bg-success-soft p-3 text-sm text-success">
              <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Đã hoàn {formatVnd(done.refund.amount)} cho {done.customer.name} ({done.refund.method})</p>
                <p>Vỏ rỗng trong kho +{formatQuantity(done.quantity)}. Thao tác đã được ghi nhật ký.</p>
              </div>
            </div>
          ) : null}

          {holding.length === 0 ? (
            <EmptyState icon={Landmark} title="Không có khoản cọc nào đang giữ" description="Cọc vỏ phát sinh khi bán cho khách mới chưa có vỏ (V3)." />
          ) : (
            <form noValidate onSubmit={(event) => { event.preventDefault(); if (validate()) setConfirmOpen(true) }} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="refund-customer">Khách hàng</Label>
                  <Select value={effectiveCustomerId} onValueChange={chooseCustomer}>
                    <SelectTrigger id="refund-customer"><SelectValue placeholder="Chọn khách đang có cọc" /></SelectTrigger>
                    <SelectContent>{customers.map((customer) => <SelectItem key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="refund-deposit">Khoản cọc</Label>
                  <Select value={deposit?.id ?? ''} onValueChange={chooseDeposit} disabled={customerDeposits.length === 0}>
                    <SelectTrigger id="refund-deposit"><SelectValue placeholder="Chọn khoản cọc" /></SelectTrigger>
                    <SelectContent>{customerDeposits.map((item) => <SelectItem key={item.id} value={item.id}>{item.order.code} · {formatVnd(item.amount)} · {item.quantity} vỏ</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>

              {deposit ? (
                <>
                  <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm sm:grid-cols-4">
                    <div><dt className="text-muted-foreground">Loại bình</dt><dd className="font-medium">{CYLINDER_TYPE_LABELS[deposit.cylinderType]}</dd></div>
                    <div><dt className="text-muted-foreground">Số vỏ cần nhận lại</dt><dd className="font-medium">{formatQuantity(deposit.quantity)}</dd></div>
                    <div><dt className="text-muted-foreground">Cọc đang giữ</dt><dd className="font-semibold">{formatVnd(deposit.amount)}</dd></div>
                    <div><dt className="text-muted-foreground">Nhận cọc</dt><dd className="font-medium">{formatDate(deposit.receivedAt)}</dd></div>
                  </dl>

                  <div className="space-y-1.5">
                    <div className="flex items-start gap-2">
                      <Checkbox id="refund-received" checked={received} onCheckedChange={(checked) => { setReceived(checked === true); setErrors((previous) => ({ ...previous, receivedShells: undefined })) }} className="mt-0.5" aria-describedby="refund-received-error" />
                      <Label htmlFor="refund-received" className="font-normal leading-snug">Tôi xác nhận đã nhận lại đủ <strong>{formatQuantity(deposit.quantity)} vỏ</strong> từ khách {deposit.customer.name}.</Label>
                    </div>
                    <FieldError id="refund-received-error" message={errors.receivedShells} />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="refund-amount">Số tiền hoàn (đ)</Label>
                      <Input id="refund-amount" type="number" inputMode="numeric" min={1} max={deposit.amount} step={1} value={amountText} onChange={(event) => { setAmount(event.target.value); setErrors((previous) => ({ ...previous, amount: undefined })) }} aria-invalid={errors.amount ? true : undefined} aria-describedby="refund-amount-error" />
                      <FieldError id="refund-amount-error" message={errors.amount} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="refund-method">Phương thức hoàn</Label>
                      <Select value={method} onValueChange={(value) => { setMethod(value); setErrors((previous) => ({ ...previous, method: undefined })) }}>
                        <SelectTrigger id="refund-method" aria-describedby="refund-method-error"><SelectValue placeholder={methods.state.phase === 'loading' ? 'Đang tải…' : 'Chọn phương thức'} /></SelectTrigger>
                        <SelectContent>{methodList.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                      </Select>
                      <FieldError id="refund-method-error" message={errors.method ?? (methods.state.phase === 'error' ? methods.state.message : null)} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="refund-note">Ghi chú {amountValue < deposit.amount ? <span className="text-destructive" aria-hidden="true">*</span> : <span className="font-normal text-muted-foreground">(không bắt buộc)</span>}</Label>
                    <Textarea id="refund-note" value={note} maxLength={300} onChange={(event) => { setNote(event.target.value); setErrors((previous) => ({ ...previous, note: undefined })) }} aria-invalid={errors.note ? true : undefined} aria-describedby="refund-note-error" placeholder="Lý do nếu hoàn ít hơn số cọc, tình trạng vỏ nhận lại..." />
                    <FieldError id="refund-note-error" message={errors.note} />
                  </div>
                </>
              ) : null}

              <FieldError id="refund-form-error" message={errors.form} />
              <div className="flex justify-end">
                <Button type="submit" disabled={!deposit}>Xem lại và hoàn cọc</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card className="self-start">
        <CardHeader><CardTitle>Lưu ý</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Cọc là khoản phải hoàn, không phải doanh thu nên hoàn cọc không làm giảm doanh thu.</p>
          <p>Khách tiếp tục đổi vỏ (V1) thì cọc giữ nguyên, không hoàn.</p>
          <p>Hoàn cọc được ghi nhật ký: người hoàn, thời gian, số tiền, phương thức.</p>
        </CardContent>
      </Card>

      {deposit ? (
        <Dialog open={confirmOpen} onOpenChange={(open) => !submitting && setConfirmOpen(open)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Hoàn cọc cho {deposit.customer.name}?</DialogTitle>
              <DialogDescription>Thao tác không thể hoàn tác và sẽ được ghi vào nhật ký.</DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-3">
              <ImpactList title="Hệ thống sẽ thực hiện" tone="danger" items={[
                <>Hoàn <strong>{formatVnd(amountValue)}</strong> bằng {method || '—'}; khoản cọc chuyển sang “Đã hoàn”.</>,
                <>Nhận lại <strong>{formatQuantity(deposit.quantity)} vỏ</strong> vào kho: vỏ rỗng +{formatQuantity(deposit.quantity)}.</>,
                'Cọc không tính vào doanh thu nên doanh thu không thay đổi.',
                'Ghi nhật ký: người hoàn, thời gian, số tiền, phương thức.',
              ]} />
              {amountValue < deposit.amount ? (
                <p className="flex gap-2 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Số hoàn ít hơn số cọc đang giữ ({formatVnd(deposit.amount)}). Lý do: {note.trim()}</p>
              ) : null}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting}>Quay lại</Button>
              <Button onClick={confirm} disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Xác nhận hoàn cọc
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  )
}
