import { TriangleAlert } from 'lucide-react'
import { useRef, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from '../../../shared/ui'
import { formatQuantity } from '../../../shared/utils/format'
import { inventoryService } from '../services/inventoryService'
import type { InventoryItem, StockBucket } from '../types'
import { MIN_REASON_LENGTH, validateAdjustment, type AdjustDirection } from '../utils/inventory'
import { createRequestKeyHolder } from '../utils/requestKey'

interface AdjustStockDialogProps {
  item: InventoryItem | null
  onClose: () => void
  /** Gọi sau khi backend đã ghi phát sinh điều chỉnh thành công. */
  onAdjusted: (summary: string) => void
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border bg-card p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-sm px-3 py-1.5 text-sm font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === option.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Điều chỉnh kho (UC-08) là hành động nhạy cảm: bắt buộc lý do, xem trước tác động, rồi xác nhận ở bước riêng.
 * Không có ô "đặt tồn thành X": người dùng chỉ nhập lượng tăng/giảm, hệ thống ghi thành một dòng phát sinh (BR-03).
 */
export function AdjustStockDialog({ item, onClose, onAdjusted }: AdjustStockDialogProps) {
  return (
    <Dialog open={item !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        {item ? <AdjustForm key={item.productId} item={item} onClose={onClose} onAdjusted={onAdjusted} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function AdjustForm({ item, onClose, onAdjusted }: { item: InventoryItem; onClose: () => void; onAdjusted: (summary: string) => void }) {
  const [bucket, setBucket] = useState<StockBucket>('FULL')
  const [direction, setDirection] = useState<AdjustDirection>('DECREASE')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [step, setStep] = useState<'form' | 'confirm'>('form')
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({})
  // Cùng nội dung điều chỉnh thì cùng khóa: bấm đúp hoặc thử lại sau lỗi mạng không ghi hai phát sinh.
  const requestKeys = useRef(createRequestKeyHolder()).current

  const { errors, delta, preview } = validateAdjustment(item, bucket, direction, quantity, reason)
  const hasErrors = Object.keys(errors).length > 0
  const bucketLabel = !item.hasShell ? item.unit : bucket === 'FULL' ? 'bình đầy' : 'vỏ rỗng'
  const title = `${item.name} · ${item.brand}`

  const goConfirm = () => {
    setTouched(true)
    if (!hasErrors) setStep('confirm')
  }

  const submit = async () => {
    if (delta === null) return
    setSubmitting(true)
    setServerError(null)
    setServerFieldErrors({})
    try {
      const trimmedReason = reason.trim()
      await inventoryService.adjustStock({
        productId: item.productId, bucket, delta, reason: trimmedReason,
        requestId: requestKeys.keyFor(JSON.stringify([item.productId, bucket, delta, trimmedReason])),
      })
      requestKeys.release()
      onAdjusted(`${title}: ${bucketLabel} ${delta > 0 ? '+' : ''}${delta}`)
      onClose()
    } catch (error) {
      setServerError(getErrorMessage(error, 'Không điều chỉnh được kho. Vui lòng thử lại.'))
      setServerFieldErrors(getFieldErrors(error))
      setStep('form')
    } finally {
      setSubmitting(false)
    }
  }

  if (step === 'confirm' && preview && delta !== null) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Xác nhận điều chỉnh kho</DialogTitle>
          <DialogDescription>Hành động này ghi một dòng phát sinh vào lịch sử và không thể sửa hay xóa.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3 text-sm">
          <dl className="divide-y rounded-lg border px-3">
            <div className="flex justify-between py-2"><dt className="text-muted-foreground">Sản phẩm</dt><dd className="font-medium">{title}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-muted-foreground">Nhóm tồn</dt><dd className="font-medium">{bucketLabel}</dd></div>
            <div className="flex justify-between py-2">
              <dt className="text-muted-foreground">Tác động</dt>
              <dd className={cn('font-semibold tabular-nums', delta < 0 ? 'text-destructive' : 'text-success')}>
                {formatQuantity(preview.before)} → {formatQuantity(preview.after)} ({delta > 0 ? '+' : ''}{formatQuantity(delta)})
              </dd>
            </div>
            <div className="py-2"><dt className="text-muted-foreground">Lý do</dt><dd className="mt-1 font-medium">{reason.trim()}</dd></div>
          </dl>
          <p className="flex items-start gap-2 rounded-md bg-warning-soft p-3 text-warning">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Thao tác được ghi nhật ký: người thực hiện, thời điểm, giá trị cũ và mới.
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={submitting} onClick={() => setStep('form')}>Quay lại</Button>
          <Button type="button" variant={delta < 0 ? 'destructive' : 'default'} disabled={submitting} onClick={submit}>
            {submitting ? 'Đang ghi...' : 'Xác nhận điều chỉnh'}
          </Button>
        </DialogFooter>
      </>
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Điều chỉnh kho</DialogTitle>
        <DialogDescription>
          {title}: hiện có <strong className="tabular-nums">{formatQuantity(item.fullQuantity)}</strong> {item.hasShell ? 'bình đầy' : item.unit}
          {item.emptyShells !== null ? <> và <strong className="tabular-nums">{formatQuantity(item.emptyShells)}</strong> vỏ rỗng</> : null}.
        </DialogDescription>
      </DialogHeader>

      <form
        className="mt-4 space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          goConfirm()
        }}
      >
        {serverError ? <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">{serverError}</p> : null}

        {item.hasShell ? (
          <div className="space-y-2">
            <Label>Điều chỉnh nhóm</Label>
            <Segmented<StockBucket> label="Nhóm tồn" value={bucket} onChange={setBucket} options={[{ value: 'FULL', label: 'Bình đầy' }, { value: 'EMPTY', label: 'Vỏ rỗng' }]} />
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Hướng</Label>
            <div>
              <Segmented<AdjustDirection> label="Tăng hoặc giảm" value={direction} onChange={setDirection} options={[{ value: 'DECREASE', label: 'Giảm' }, { value: 'INCREASE', label: 'Tăng' }]} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="adjust-quantity">Số lượng ({bucketLabel})</Label>
            <Input
              id="adjust-quantity"
              inputMode="numeric"
              autoComplete="off"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={touched && (errors.quantity || errors.stock) ? true : undefined}
              aria-describedby="adjust-quantity-help"
              className={cn(touched && (errors.quantity || errors.stock) && 'border-destructive')}
            />
          </div>
        </div>
        <div id="adjust-quantity-help" className="min-h-5 text-sm" aria-live="polite">
          {touched && (errors.quantity ?? serverFieldErrors.delta) ? <p className="font-medium text-destructive">{errors.quantity ?? serverFieldErrors.delta}</p> : null}
          {errors.stock ? <p className="font-medium text-destructive">{errors.stock}</p> : null}
          {preview && !errors.stock && !errors.quantity ? (
            <p className="text-muted-foreground">Sau điều chỉnh: <span className="font-semibold tabular-nums text-foreground">{formatQuantity(preview.before)} → {formatQuantity(preview.after)}</span> {bucketLabel}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="adjust-reason">Lý do điều chỉnh (bắt buộc)</Label>
          <Textarea
            id="adjust-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="Ví dụ: Kiểm kê cuối ngày phát hiện thiếu 1 bình so với sổ"
            aria-invalid={touched && errors.reason ? true : undefined}
            className={cn(touched && errors.reason && 'border-destructive')}
          />
          {touched && (errors.reason ?? serverFieldErrors.reason) ? <p className="text-sm font-medium text-destructive">{errors.reason ?? serverFieldErrors.reason}</p> : (
            <p className="text-xs text-muted-foreground">Tối thiểu {MIN_REASON_LENGTH} ký tự. Lý do được lưu vào lịch sử phát sinh.</p>
          )}
        </div>
        {item.hasShell && bucket === 'EMPTY' ? (
          <p className="text-xs text-muted-foreground">Vỏ rỗng thường tăng nhờ bán (V1, V4) và thu hồi vỏ. Chỉ điều chỉnh tay khi kiểm kê thực tế lệch sổ.</p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={touched && hasErrors}>Tiếp tục</Button>
        </DialogFooter>
      </form>
    </>
  )
}
