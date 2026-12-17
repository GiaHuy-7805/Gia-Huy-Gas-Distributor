import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { ChoiceGroup, type ChoiceOption } from '../../../shared/components/ChoiceGroup'
import { ImpactList } from '../../../shared/components/ImpactList'
import { NumberInput } from '../../../shared/components/NumberInput'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Label, Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue, StatusBadge, Textarea,
} from '../../../shared/ui'
import {
  BUYBACK_CONDITIONS, BUYBACK_CONDITION_LABELS, SHELL_SIZES, SHELL_SIZE_LABELS, shellBuybackPrice,
} from '../lib/shellPricing'
import { orderRecordsService } from '../services/orderRecordsService'
import { orderService } from '../services/orderService'
import type {
  ConfirmShellInput, OrderDetail, OrderShellStatus, OrderSummary, OrderViewer, ShellBuybackCondition, ShellPricing, ShellSize,
} from '../types'

type ShellChoice = Exclude<OrderShellStatus, 'CHUA_XAC_NHAN'>

interface BuybackRow {
  key: number
  size: ShellSize
  condition: ShellBuybackCondition
  quantity: number | null
}

interface ConfirmShellDialogProps {
  order: OrderSummary
  viewer: OrderViewer
  onClose: () => void
  onConfirmed: (order: OrderDetail) => void
}

/** Nút "Vỏ": quản lý chọn tình trạng vỏ sau khi người giao về báo lại. Mount mới cho mỗi lần mở. */
export function ConfirmShellDialog({ order, viewer, onClose, onConfirmed }: ConfirmShellDialogProps) {
  const [detail, setDetail] = useState<OrderDetail | null>(null)
  const [pricing, setPricing] = useState<ShellPricing | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [choice, setChoice] = useState<ShellChoice | null>(null)
  const [rows, setRows] = useState<BuybackRow[]>([{ key: 1, size: 'NHO', condition: 'CUNG_HANG_MOI', quantity: 1 }])
  const [note, setNote] = useState('')
  const [rowsError, setRowsError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([orderRecordsService.get(order.id, viewer), orderService.getOrderConfig()])
      .then(([loadedOrder, config]) => {
        if (cancelled) return
        setDetail(loadedOrder)
        setPricing(config.shellPricing)
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLoadError(getErrorMessage(caught, 'Không tải được thông tin đơn.'))
      })
    return () => { cancelled = true }
  }, [order.id, viewer])

  const isShop = order.customer.group === 'QUAN'
  const options: ChoiceOption<ShellChoice>[] = [
    { value: 'DA_THU', label: 'Đã thu', description: 'Khách đã có vỏ: đổi bình đầy lấy vỏ rỗng về. Bỏ tiền vỏ đã tính sẵn.' },
    ...(isShop ? [{ value: 'MUON_VO' as const, label: 'Mượn vỏ', description: 'Khách nợ vỏ, hoãn tiền vỏ. Theo dõi ở trang Vỏ bình.' }] : []),
    { value: 'THU_VO_MOI', label: 'Thu vỏ mới', description: 'Khách dư một vỏ và bán lại cho đại lý. Trừ vào đơn theo giá thu mua.' },
  ]

  const buybackTotal = useMemo(() => {
    if (!pricing) return 0
    return rows.reduce((sum, row) => sum + shellBuybackPrice(pricing, row.condition, row.size) * (row.quantity ?? 0), 0)
  }, [pricing, rows])

  const preview = useMemo(() => {
    if (!detail || !choice) return null
    const base = detail.goodsAmount + detail.shellChargeAmount
    switch (choice) {
      case 'DA_THU': return { delta: -detail.shellChargeAmount, after: Math.max(0, detail.goodsAmount) }
      case 'MUON_VO': return { delta: 0, after: Math.max(0, base) }
      case 'THU_VO_MOI': return { delta: -buybackTotal, after: Math.max(0, base - buybackTotal) }
    }
  }, [detail, choice, buybackTotal])

  const updateRow = (key: number, changes: Partial<BuybackRow>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)))
    setRowsError(null)
  }
  const addRow = () => setRows((current) => [...current, { key: Math.max(0, ...current.map((row) => row.key)) + 1, size: 'NHO', condition: 'CUNG_HANG_MOI', quantity: 1 }])
  const removeRow = (key: number) => setRows((current) => current.filter((row) => row.key !== key))

  const handleOpenChange = (open: boolean) => {
    if (!open && !submitting) onClose()
  }

  const submit = async () => {
    if (!choice) return
    let input: ConfirmShellInput
    const trimmedNote = note.trim() || undefined
    if (choice === 'THU_VO_MOI') {
      if (rows.length === 0) return setRowsError('Chọn ít nhất một vỏ để thu mua.')
      if (rows.some((row) => !row.quantity || row.quantity <= 0)) return setRowsError('Số vỏ thu mua phải lớn hơn 0.')
      input = { status: 'THU_VO_MOI', buybacks: rows.map(({ size, condition, quantity }) => ({ size, condition, quantity: quantity ?? 0 })), note: trimmedNote }
    } else {
      input = { status: choice, note: trimmedNote }
    }
    setSubmitting(true)
    setError(null)
    try {
      onConfirmed(await orderRecordsService.confirmShell(order.id, input, viewer))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không xác nhận được vỏ.'))
      setSubmitting(false)
    }
  }

  const quantity = detail?.shell?.quantity ?? order.shellQuantity

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Xác nhận vỏ · {order.code}</DialogTitle>
          <DialogDescription>
            {order.customer.name} · {formatQuantity(quantity)} vỏ. Chọn tình trạng vỏ theo lời người giao báo lại.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {!detail && !loadError ? <p role="status" className="text-sm text-muted-foreground">Đang tải thông tin đơn…</p> : null}
          {loadError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{loadError}</p> : null}

          {detail ? (
            <>
              {detail.shell && detail.shell.status !== 'CHUA_XAC_NHAN' ? (
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  Đang ghi nhận: <StatusBadge status={detail.shell.status} />. Chọn lại bên dưới để đổi (chỉ được đổi khi chưa xác nhận tiền).
                </p>
              ) : null}

              <ChoiceGroup legend="Tình trạng vỏ" name="shell-choice" value={choice} options={options} onChange={setChoice} required className="[&>div]:lg:grid-cols-3" />
              {!isShop ? <p className="text-xs text-muted-foreground">Khách lẻ không được mượn vỏ nên không có lựa chọn “Mượn vỏ”.</p> : null}

              {choice === 'THU_VO_MOI' ? (
                <fieldset className="space-y-3 rounded-lg border p-3">
                  <legend className="px-1 text-sm font-semibold">Vỏ thu mua</legend>
                  {rows.map((row, index) => (
                    <div key={row.key} className="grid grid-cols-[1fr_1fr_6rem_auto] items-end gap-2">
                      <div className="space-y-1">
                        <Label htmlFor={`buyback-size-${row.key}`} className="text-xs">Loại bình</Label>
                        <Select value={row.size} onValueChange={(value) => updateRow(row.key, { size: value as ShellSize })}>
                          <SelectTrigger id={`buyback-size-${row.key}`} aria-label={`Loại bình, vỏ ${index + 1}`}><SelectValue /></SelectTrigger>
                          <SelectContent>{SHELL_SIZES.map((size) => <SelectItem key={size} value={size}>{SHELL_SIZE_LABELS[size]}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`buyback-condition-${row.key}`} className="text-xs">Tình trạng vỏ</Label>
                        <Select value={row.condition} onValueChange={(value) => updateRow(row.key, { condition: value as ShellBuybackCondition })}>
                          <SelectTrigger id={`buyback-condition-${row.key}`} aria-label={`Tình trạng vỏ, vỏ ${index + 1}`}><SelectValue /></SelectTrigger>
                          <SelectContent>{BUYBACK_CONDITIONS.map((condition) => <SelectItem key={condition} value={condition}>{BUYBACK_CONDITION_LABELS[condition]}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`buyback-qty-${row.key}`} className="text-xs">Số vỏ</Label>
                        <NumberInput id={`buyback-qty-${row.key}`} aria-label={`Số vỏ, vỏ ${index + 1}`} maxDigits={3} value={row.quantity} onChange={(value) => updateRow(row.key, { quantity: value })} />
                      </div>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Xóa dòng vỏ ${index + 1}`} onClick={() => removeRow(row.key)} disabled={rows.length === 1}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      {pricing ? (
                        <p className="col-span-4 -mt-1 text-xs text-muted-foreground">
                          {formatVnd(shellBuybackPrice(pricing, row.condition, row.size))}/vỏ
                          {row.quantity ? ` · ${formatVnd(shellBuybackPrice(pricing, row.condition, row.size) * row.quantity)}` : ''}
                        </p>
                      ) : null}
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" onClick={addRow}><Plus className="h-4 w-4" aria-hidden="true" />Thêm vỏ</Button>
                  {rowsError ? <p role="alert" className="text-sm text-destructive">{rowsError}</p> : null}
                </fieldset>
              ) : null}

              {preview ? (
                <ImpactList
                  title="Tác động lên tiền đơn"
                  items={[
                    preview.delta < 0 ? <>Trừ <strong>{formatVnd(-preview.delta)}</strong> vào đơn.</> : 'Không đổi tiền đơn.',
                    <>Tổng phải thu sau khi xác nhận: <strong>{formatVnd(preview.after)}</strong> (hiện tại {formatVnd(detail.totalAmount)}).</>,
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
          <Button onClick={submit} disabled={submitting || !detail || !choice}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Xác nhận vỏ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}