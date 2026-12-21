import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { ImpactList } from '../../../shared/components/ImpactList'
import { NumberInput } from '../../../shared/components/NumberInput'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Label, Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue, Textarea,
} from '../../../shared/ui'
import { rawOrderTotalOf } from '../lib/orderAmounts'
import {
  buildShellConfirmation, BUYBACK_CONDITIONS, BUYBACK_CONDITION_LABELS, defaultShellAllocations, SHELL_SIZE_LABELS, shellBuybackPrice,
  shellSizesOfLines,
} from '../lib/shellPricing'
import { orderRecordsService } from '../services/orderRecordsService'
import { orderService } from '../services/orderService'
import type {
  ConfirmShellInput, OrderDetail, OrderSummary, OrderViewer, ShellBuybackCondition, ShellPricing, ShellSize,
} from '../types'
import { ShellStatusBadge } from './ShellStatusBadge'

interface AllocationRow { size: ShellSize; buy: number | null; exchange: number | null; borrow: number | null }
interface BuybackRow { key: number; size: ShellSize; condition: ShellBuybackCondition; quantity: number | null }

interface ConfirmShellDialogProps {
  order: OrderSummary
  viewer: OrderViewer
  onClose: () => void
  onConfirmed: (order: OrderDetail) => void
}

const n = (value: number | null) => value ?? 0

/**
 * Nút "Vỏ": quản lý xác nhận vỏ sau khi người giao về báo lại. Chia số bình từng loại thành mua / đổi / mượn
 * (mặc định mua hết, quản lý vẫn bấm xác nhận) và ghi riêng vỏ dư khách bán lại. Độc lập với xác nhận tiền.
 * Mount mới cho mỗi lần mở.
 */
export function ConfirmShellDialog({ order, viewer, onClose, onConfirmed }: ConfirmShellDialogProps) {
  const [detail, setDetail] = useState<OrderDetail | null>(null)
  const [pricing, setPricing] = useState<ShellPricing | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [allocations, setAllocations] = useState<AllocationRow[]>([])
  const [buybacks, setBuybacks] = useState<BuybackRow[]>([])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([orderRecordsService.get(order.id, viewer), orderService.getOrderConfig()])
      .then(([loaded, config]) => {
        if (cancelled) return
        const confirmed = loaded.shell && loaded.shell.status !== 'CHUA_XAC_NHAN'
        setDetail(loaded)
        setPricing(config.shellPricing)
        setAllocations((confirmed ? loaded.shell!.allocations : defaultShellAllocations(loaded.lines)).map((item) => ({ ...item })))
        if (confirmed) setBuybacks(loaded.shell!.buybacks.map((item, index) => ({ key: index + 1, size: item.size, condition: item.condition, quantity: item.quantity })))
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLoadError(getErrorMessage(caught, 'Không tải được thông tin đơn.'))
      })
    return () => { cancelled = true }
  }, [order.id, viewer])

  const sizes = useMemo(() => (detail ? shellSizesOfLines(detail.lines) : []), [detail])
  const isShop = order.customer.group === 'QUAN'

  const input: ConfirmShellInput = useMemo(() => ({
    allocations: allocations.map((row) => ({ size: row.size, buy: n(row.buy), exchange: n(row.exchange), borrow: n(row.borrow) })),
    buybacks: buybacks.map((row) => ({ size: row.size, condition: row.condition, quantity: n(row.quantity) })),
    note: note.trim() || undefined,
  }), [allocations, buybacks, note])

  /** Dùng đúng hàm của service để dialog và service luôn cùng một cách tính. */
  const outcome = useMemo(() => {
    if (!detail || !pricing) return null
    const result = buildShellConfirmation(input, {
      orderId: detail.id, lines: detail.lines, pricing, customerGroup: detail.customer.group, now: '', by: { id: viewer.id, fullName: '' },
    })
    if (!result.ok) return { ok: false as const, message: result.message }
    const raw = rawOrderTotalOf({ goodsAmount: detail.goodsAmount, shellChargeAmount: detail.shellChargeAmount, shellAdjustments: result.adjustments })
    const baseTotal = detail.goodsAmount + detail.shellChargeAmount + result.baseAdjustmentTotal
    return {
      ok: true as const,
      total: Math.max(0, raw),
      payout: Math.max(0, detail.paidAmount - raw),
      blocked: baseTotal < 0 || detail.paidAmount > baseTotal,
      baseTotal,
    }
  }, [detail, pricing, input, viewer.id])

  const updateAllocation = (size: ShellSize, changes: Partial<AllocationRow>) =>
    setAllocations((rows) => rows.map((row) => (row.size === size ? { ...row, ...changes } : row)))
  const updateBuyback = (key: number, changes: Partial<BuybackRow>) =>
    setBuybacks((rows) => rows.map((row) => (row.key === key ? { ...row, ...changes } : row)))
  const addBuyback = () => setBuybacks((rows) => [...rows, { key: Math.max(0, ...rows.map((row) => row.key)) + 1, size: sizes[0]?.size ?? 'NHO', condition: 'CUNG_HANG_MOI', quantity: 1 }])

  const canSubmit = Boolean(detail && outcome?.ok && !outcome.blocked && !submitting)

  const submit = async () => {
    if (!canSubmit) return
    setSubmitting(true)
    setError(null)
    try {
      onConfirmed(await orderRecordsService.confirmShell(order.id, input, viewer))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không xác nhận được vỏ.'))
      setSubmitting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting) onClose() }}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Xác nhận vỏ · {order.code}</DialogTitle>
          <DialogDescription>
            {order.customer.name} · {formatQuantity(order.shellQuantity)} vỏ. Chia số bình theo lời người giao báo lại; mặc định là mua vỏ (giữ tiền vỏ).
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-4">
          {!detail && !loadError ? <p role="status" className="text-sm text-muted-foreground">Đang tải thông tin đơn…</p> : null}
          {loadError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{loadError}</p> : null}
          {detail ? (
            <>
              {detail.shell && detail.shell.status !== 'CHUA_XAC_NHAN' ? (
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">Đang ghi nhận: <ShellStatusBadge status={detail.shell.status} />. Có thể chỉnh và xác nhận lại.</p>
              ) : null}
              <fieldset className="space-y-3 rounded-lg border p-3">
                <legend className="px-1 text-sm font-semibold">Số bình đặt chia theo cách xử lý vỏ</legend>
                {allocations.map((row) => {
                  const info = sizes.find((item) => item.size === row.size)
                  const total = n(row.buy) + n(row.exchange) + n(row.borrow)
                  const label = SHELL_SIZE_LABELS[row.size]
                  return (
                    <div key={row.size} className="space-y-2">
                      <p className="text-sm font-medium">{label}: đặt {info?.ordered ?? 0} bình <span className={total === info?.ordered ? 'text-muted-foreground' : 'text-destructive'}>(đã chia {total})</span></p>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <Label htmlFor={`buy-${row.size}`} className="text-xs">Mua vỏ</Label>
                          <NumberInput id={`buy-${row.size}`} aria-label={`Mua vỏ ${label}`} maxDigits={3} value={row.buy} onChange={(value) => updateAllocation(row.size, { buy: value })} />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`exchange-${row.size}`} className="text-xs">Đổi vỏ</Label>
                          <NumberInput id={`exchange-${row.size}`} aria-label={`Đổi vỏ ${label}`} maxDigits={3} value={row.exchange} onChange={(value) => updateAllocation(row.size, { exchange: value })} />
                        </div>
                        {isShop ? (
                          <div className="space-y-1">
                            <Label htmlFor={`borrow-${row.size}`} className="text-xs">Mượn vỏ</Label>
                            <NumberInput id={`borrow-${row.size}`} aria-label={`Mượn vỏ ${label}`} maxDigits={3} value={row.borrow} onChange={(value) => updateAllocation(row.size, { borrow: value })} />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
                <p className="text-xs text-muted-foreground">
                  Mua vỏ giữ tiền vỏ. Đổi vỏ: khách đã có vỏ (vỏ khác hãng vẫn tính nếu thuộc hãng cửa hàng đang bán), bỏ tiền vỏ.
                  {isShop ? ' Mượn vỏ: bỏ tiền vỏ, ghi nợ số vỏ, không ghi nợ tiền vỏ.' : ' Khách lẻ không được mượn vỏ.'}
                </p>
              </fieldset>
              <fieldset className="space-y-3 rounded-lg border p-3">
                <legend className="px-1 text-sm font-semibold">Vỏ dư khách bán lại (không bắt buộc)</legend>
                {buybacks.map((row, index) => (
                  <div key={row.key} className="grid grid-cols-[1fr_1fr_6rem_auto] items-end gap-2">
                    <div className="space-y-1">
                      <Label htmlFor={`buyback-size-${row.key}`} className="text-xs">Loại bình</Label>
                      <Select value={row.size} onValueChange={(value) => updateBuyback(row.key, { size: value as ShellSize })}>
                        <SelectTrigger id={`buyback-size-${row.key}`} aria-label={`Loại bình, vỏ dư ${index + 1}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{sizes.map((info) => <SelectItem key={info.size} value={info.size}>{SHELL_SIZE_LABELS[info.size]}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`buyback-condition-${row.key}`} className="text-xs">Tình trạng vỏ</Label>
                      <Select value={row.condition} onValueChange={(value) => updateBuyback(row.key, { condition: value as ShellBuybackCondition })}>
                        <SelectTrigger id={`buyback-condition-${row.key}`} aria-label={`Tình trạng vỏ, vỏ dư ${index + 1}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{BUYBACK_CONDITIONS.map((condition) => <SelectItem key={condition} value={condition}>{BUYBACK_CONDITION_LABELS[condition]}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`buyback-qty-${row.key}`} className="text-xs">Số vỏ</Label>
                      <NumberInput id={`buyback-qty-${row.key}`} aria-label={`Số vỏ dư ${index + 1}`} maxDigits={3} value={row.quantity} onChange={(value) => updateBuyback(row.key, { quantity: value })} />
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Xóa dòng vỏ dư ${index + 1}`} onClick={() => setBuybacks((rows) => rows.filter((item) => item.key !== row.key))}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    {pricing ? <p className="col-span-4 -mt-1 text-xs text-muted-foreground">{formatVnd(shellBuybackPrice(pricing, row.condition, row.size))}/vỏ{row.quantity ? ` · ${formatVnd(shellBuybackPrice(pricing, row.condition, row.size) * row.quantity)}` : ''}</p> : null}
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addBuyback}><Plus className="h-4 w-4" aria-hidden="true" />Thêm vỏ dư</Button>
                <p className="text-xs text-muted-foreground">Chỉ thu vỏ cùng loại với bình trong đơn; không giới hạn theo số bình đặt. Trừ vào đơn theo giá thu mua.</p>
              </fieldset>
              {outcome && !outcome.ok ? <p role="alert" className="text-sm text-destructive">{outcome.message}</p> : null}
              {outcome?.ok && outcome.blocked ? (
                <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  Lựa chọn này làm tổng đơn ({formatVnd(Math.max(0, outcome.baseTotal))}) thấp hơn số đã thu ({formatVnd(detail.paidAmount)}) nên bị từ chối. Cách xử lý tiền thu dư chưa được chốt (OPEN QUESTION).
                </p>
              ) : null}
              {outcome?.ok ? (
                <ImpactList
                  title="Tác động lên tiền đơn"
                  items={[
                    <>Tổng khách phải trả sau khi xác nhận: <strong>{formatVnd(outcome.total)}</strong> (hiện tại {formatVnd(detail.totalAmount)}).</>,
                    ...(outcome.payout > 0 ? [<>Tiền thu mua vỏ lớn hơn số khách phải trả: cửa hàng <strong>trả lại khách {formatVnd(outcome.payout)}</strong> (không phải công nợ, không phải tiền cọc). Quản lý xác nhận đã trả thì mới hoàn thành đơn.</>] : []),
                  ]}
                />
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor="shell-note">Ghi chú <span className="font-normal text-muted-foreground">(không bắt buộc)</span></Label>
                <Textarea id="shell-note" rows={2} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
              </div>
            </>
          ) : null}
          {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Quay lại</Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Xác nhận vỏ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
