import { CalendarClock, Loader2 } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Alert, Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label } from '../../../shared/ui'
import { addDaysIso } from '../../../shared/utils/date'
import { formatDate, formatVnd, getVietnamDateKey } from '../../../shared/utils/format'
import { DEFAULT_MIN_STOCK } from '../../inventory/stockItems'
import { findShortages, planConfirmation, productOfLine, splitByShortage } from '../lib/confirmPlan'
import { endOfMonthKey, getDebtWarnings, resolveDebtTerms } from '../lib/debtTerms'
import { BUYBACK_CONDITION_LABELS, BUYBACK_CONDITIONS, SHELL_SIZE_LABELS } from '../lib/shellPricing'
import { orderRecordsService } from '../services/orderRecordsService'
import { orderService } from '../services/orderService'
import type { ConfirmShellInput, Customer, OrderDetail, OrderViewer, Product, ShellBuybackCondition, ShellPricing, ShellSize } from '../types'

interface Props {
  orderId: string
  viewer: OrderViewer
  onClose: () => void
  onConfirmed: (order: OrderDetail, supplement: OrderDetail | null, warnings: string[]) => void
}

interface Loaded {
  order: OrderDetail
  customer: Customer | null
  products: Product[]
  pricing: ShellPricing
}

interface Buyback {
  size: ShellSize
  condition: ShellBuybackCondition
  quantity: number
}

const count = (text: string) => Math.max(0, Number.parseInt(text.replace(/\D/g, ''), 10) || 0)
/** Mức trả trước gợi ý; chỉ hiện mức nhỏ hơn tổng đơn, cộng thêm nút trả đủ. */
const PREPAY_SUGGESTIONS = [0, 500_000, 1_000_000, 2_000_000]
const selectClass = 'h-9 rounded-md border border-input bg-background px-2 text-sm'

/** MỘT hộp xác nhận: vỏ từng dòng, tiền khách trả, hạn nợ, thiếu hàng. Bấm một lần thì đơn hoàn thành. */
export function ConfirmOrderDialog({ orderId, viewer, onClose, onConfirmed }: Props) {
  const ids = useId()
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [openedAt] = useState(() => new Date())
  const [shells, setShells] = useState<Record<string, number>>({})
  const [buybacks, setBuybacks] = useState<Buyback[]>([])
  const [amount, setAmount] = useState<string | null>(null)
  const [dueDate, setDueDate] = useState<string | null>(null)
  const [approved, setApproved] = useState(false)
  const [shortageReason, setShortageReason] = useState('Thiếu tồn kho thực tế')
  const [paidOut, setPaidOut] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const order = await orderRecordsService.get(orderId, viewer)
      const [products, config, customers] = await Promise.all([
        orderService.searchProducts(''),
        orderService.getOrderConfig(),
        orderService.searchCustomers(order.customer.phone),
      ])
      if (!cancelled) setData({ order, products, pricing: config.shellPricing, customer: customers.find((item) => item.id === order.customer.id) ?? null })
    })().catch((caught: unknown) => {
      if (!cancelled) setError(getErrorMessage(caught, 'Không tải được đơn.'))
    })
    return () => { cancelled = true }
  }, [orderId, viewer])

  const view = useMemo(() => {
    if (!data) return null
    const { order, products, pricing } = data
    const shortages = findShortages(order.lines, products)
    const { kept } = splitByShortage(order.lines, shortages)
    const shellConfirmed = order.shell !== null && order.shell.status !== 'CHUA_XAC_NHAN'
    const gasLines = shellConfirmed ? [] : kept.filter((line) => line.shell)
    const isVangLai = order.customer.group === 'VANG_LAI'
    const rows = gasLines.map((line) => {
      // Vỏ mua thêm đã chốt trên đơn; ở đây chỉ nhập số vỏ khách trả, phần thiếu là nợ vỏ (VANG_LAI không được nợ vỏ).
      const buy = line.shell!.soldQuantity ?? line.quantity
      const expected = Math.max(0, line.quantity - buy)
      const exchange = isVangLai ? expected : Math.min(shells[line.id] ?? expected, expected)
      return { line, buy, expected, exchange, borrow: expected - exchange }
    })
    const input: ConfirmShellInput | null = shellConfirmed || rows.length === 0 ? null : {
      allocations: rows.map(({ line, buy, borrow, exchange }) => ({ lineId: line.id, size: line.shell!.size, buy, borrow, exchange })),
      buybacks: buybacks.filter((item) => item.quantity > 0 && gasLines.some((line) => line.shell!.size === item.size)),
    }
    const result = kept.length > 0 ? planConfirmation(order, kept, input, { pricing, now: openedAt.toISOString(), by: order.seller }) : null
    return { shortages, rows, input, plan: result?.ok ? result.plan : null, problem: result && !result.ok ? result.message : null }
  }, [data, shells, buybacks, openedAt])

  const order = data?.order
  const isVangLai = order?.customer.group === 'VANG_LAI'
  const plan = view?.plan ?? null
  const paidBefore = order?.paidAmount ?? 0
  const paymentLocked = order?.paymentConfirmedAt != null
  const total = plan?.total ?? 0
  const paying = amount === null ? total : count(amount)
  const debt = paymentLocked ? 0 : Math.max(0, total - paying)
  const today = getVietnamDateKey()
  const debtTerms = order ? resolveDebtTerms(data?.customer ?? null, order, openedAt) : null
  const due = dueDate ?? debtTerms?.suggestedDueDate ?? ''
  const tooMuch = !paymentLocked && paying > total
  const vangLaiDebtBlocked = Boolean(isVangLai && debt > 0)
  const shortageReady = !view?.shortages.length || (approved && shortageReason.trim().length > 0)
  const needsPayout = plan !== null && plan.payout > 0 && order?.storePayout?.confirmedAmount !== plan.payout
  const ready = plan !== null && !busy && !tooMuch && !vangLaiDebtBlocked && (debt === 0 || due >= today) && shortageReady && (!needsPayout || paidOut)
  const lowStock = data && plan
    ? data.products.flatMap((product) => {
        const used = plan.lines.reduce((sum, line) => sum + (productOfLine(line, data.products)?.id === product.id ? line.quantity : 0), 0)
        return used > 0 && product.stockFull - used < DEFAULT_MIN_STOCK[product.category] ? [`${product.name} còn ${product.stockFull - used}, dưới mức tối thiểu ${DEFAULT_MIN_STOCK[product.category]}.`] : []
      })
    : []

  const submit = async () => {
    if (!ready || !view) return
    setBusy(true)
    setError(null)
    try {
      const result = await orderRecordsService.confirmOrder(orderId, {
        shell: view.input,
        amount: paymentLocked ? null : paying,
        debtDueDate: debt > 0 ? due : null,
        approveShortage: approved,
        ...(approved ? { shortageReason: shortageReason.trim() } : {}),
        payoutConfirmed: paidOut,
      }, viewer)
      onConfirmed(result.order, result.supplement, lowStock)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không xác nhận được đơn.'))
      setBusy(false)
    }
  }

  const setBuyback = (index: number, patch: Partial<Buyback>) =>
    setBuybacks((previous) => previous.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  const sizes = [...new Set(view?.rows.map((row) => row.line.shell!.size) ?? [])]

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Xác nhận đơn {order?.code ?? ''}</DialogTitle>
          <DialogDescription>Xác nhận xong thì đơn hoàn thành, trừ tồn kho và không sửa hay hủy được nữa.</DialogDescription>
        </DialogHeader>
        {!data && !error ? <p role="status" className="text-sm text-muted-foreground">Đang tải đơn…</p> : null}

        {view && view.shortages.length > 0 ? (
          <Alert variant="warning" title="Không đủ tồn kho">
            <ul>
              {view.shortages.map((item) => <li key={item.lineId}>{item.productName}: đặt {item.requested}, kho {item.available}. Đề xuất giảm còn {item.available}, giao sau {item.requested - item.available}.</li>)}
            </ul>
            {plan ? (
              <div className="mt-2 space-y-2">
                <label className="flex items-center gap-2 font-medium">
                  <Checkbox checked={approved} onCheckedChange={(value) => setApproved(value === true)} />
                  Duyệt giảm số lượng và tạo đơn bổ sung
                </label>
                {approved ? (
                  <div className="space-y-1">
                    <Label htmlFor={`${ids}-shortage-reason`} className="text-xs">Lý do điều chỉnh số lượng</Label>
                    <Input
                      id={`${ids}-shortage-reason`}
                      className="h-8 bg-background text-sm"
                      value={shortageReason}
                      onChange={(event) => setShortageReason(event.target.value)}
                      placeholder="Nhập lý do duyệt giảm số lượng"
                    />
                  </div>
                ) : null}
              </div>
            ) : <p className="mt-1 font-medium">Kho đã hết toàn bộ hàng của đơn này.</p>}
          </Alert>
        ) : null}

        {view?.rows.map(({ line, buy, expected, exchange, borrow }) => (
          <fieldset key={line.id} className="mt-2 rounded-lg border p-3.5">
            <legend className="px-1.5 text-sm font-semibold">{line.productName} × {line.quantity}</legend>
            <div className="flex flex-wrap items-end gap-4 text-sm">
              <label className="space-y-1">
                <span className="block text-xs text-muted-foreground">Trả vỏ</span>
                <Input className="h-9 w-20" inputMode="numeric" aria-label={`Trả vỏ ${line.productName}`} value={String(exchange)} disabled={expected === 0 || isVangLai} onFocus={(event) => event.target.select()} onChange={(event) => setShells((previous) => ({ ...previous, [line.id]: Math.min(count(event.target.value), expected) }))} />
              </label>
              <p className="pb-2">Cần trả {expected} vỏ{buy > 0 ? ` (đã mua thêm ${buy})` : ''}{isVangLai && expected > 0 ? ' · khách vãng lai không nợ vỏ' : ''}</p>
              {borrow > 0 ? <p className="pb-2 font-semibold text-status-credit">Khách nợ {borrow} vỏ</p> : null}
            </div>
          </fieldset>
        ))}

        {sizes.length > 0 ? (
          <div className="space-y-2">
            {buybacks.map((item, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2">
                <select className={selectClass} aria-label="Cỡ vỏ bán lại" value={item.size} onChange={(event) => setBuyback(index, { size: event.target.value as ShellSize })}>
                  {sizes.map((size) => <option key={size} value={size}>{SHELL_SIZE_LABELS[size]}</option>)}
                </select>
                <select className={selectClass} aria-label="Tình trạng vỏ bán lại" value={item.condition} onChange={(event) => setBuyback(index, { condition: event.target.value as ShellBuybackCondition })}>
                  {BUYBACK_CONDITIONS.map((condition) => <option key={condition} value={condition}>{BUYBACK_CONDITION_LABELS[condition]}</option>)}
                </select>
                <Input className="h-9 w-20" inputMode="numeric" aria-label="Số vỏ bán lại" value={String(item.quantity)} onChange={(event) => setBuyback(index, { quantity: count(event.target.value) })} />
                <Button type="button" variant="ghost" size="sm" onClick={() => setBuybacks((previous) => previous.filter((_, i) => i !== index))}>Bỏ</Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setBuybacks((previous) => [...previous, { size: sizes[0]!, condition: 'CUNG_HANG_MOI', quantity: 1 }])}>Thêm vỏ khách bán lại</Button>
          </div>
        ) : null}

        {plan ? (
          <section aria-label="Tiền đơn" className="space-y-3 rounded-lg bg-muted/60 p-3 text-sm">
            <p className="flex justify-between"><span>Tiền hàng</span><span className="tabular-nums">{formatVnd(plan.goodsAmount)}</span></p>
            <p className="flex justify-between"><span>Tiền vỏ sau xác nhận</span><span className="tabular-nums">{formatVnd(plan.total - plan.goodsAmount)}</span></p>
            <p className="flex justify-between border-t pt-2 text-base font-bold"><span>Tổng khách phải trả</span><span className="tabular-nums">{formatVnd(total)}</span></p>
            {paymentLocked ? <p>Tiền đã xác nhận trước đó: {formatVnd(paidBefore)}.</p> : (
              <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor={`${ids}-amount`}>Khách trả (tiền mặt)</Label>
                <Input id={`${ids}-amount`} className="h-9 w-40 text-right tabular-nums" inputMode="numeric" value={amount ?? String(total)} aria-invalid={tooMuch || undefined} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ''))} />
              </div>
            )}
            {!paymentLocked && !isVangLai && total > 0 ? (
              <div role="group" aria-label="Gợi ý tiền khách trả trước" className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Gợi ý thu:</span>
                {[...PREPAY_SUGGESTIONS.filter((value) => value < total), total].map((value) => (
                  <Button key={value} type="button" size="sm" variant={paying === value ? 'default' : 'outline'} aria-pressed={paying === value} onClick={() => setAmount(value === total ? null : String(value))}>
                    {value === total ? `Trả đủ ${formatVnd(value)}` : value === 0 ? '0đ (Ghi nợ)' : formatVnd(value)}
                  </Button>
                ))}
              </div>
            ) : null}
            {tooMuch ? <p role="alert" className="text-destructive">Không được vượt {formatVnd(total)}.</p> : null}
            {debt > 0 ? (
              <div className="space-y-2.5 rounded-lg border border-border/80 bg-card p-3">
                <p className="font-semibold text-status-credit">Còn nợ {formatVnd(debt)}</p>
                {vangLaiDebtBlocked ? (
                  <p role="alert" className="text-destructive">Khách vãng lai không được mua nợ — cần thu đủ {formatVnd(total)}.</p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor={`${ids}-due`} className="inline-flex items-center gap-1.5 font-semibold">
                        <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                        Ngày hẹn thanh toán
                      </Label>
                      <Input
                        id={`${ids}-due`}
                        type="date"
                        required
                        className="h-9 w-44"
                        min={today}
                        value={due}
                        onChange={(event) => setDueDate(event.target.value)}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-muted-foreground">Hẹn nhanh:</span>
                      {[
                        { label: '+7 ngày', value: addDaysIso(today, 7) },
                        { label: '+15 ngày', value: addDaysIso(today, 15) },
                        { label: '+30 ngày', value: addDaysIso(today, 30) },
                        { label: 'Cuối tháng', value: endOfMonthKey(today) },
                      ].map((preset) => (
                        <Button
                          key={preset.label}
                          type="button"
                          size="sm"
                          variant={due === preset.value ? 'default' : 'outline'}
                          className="h-7 px-2.5 text-xs"
                          onClick={() => setDueDate(preset.value)}
                        >
                          {preset.label}
                        </Button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {debtTerms?.mode === 'MONTHLY_CYCLE'
                        ? `Khách đang theo kỳ tháng (gợi ý cuối tháng ${formatDate(debtTerms.suggestedDueDate)}), bạn vẫn có thể chọn ngày hẹn riêng để hệ thống nhắc nợ.`
                        : 'Ngày hẹn sẽ tự động lưu vào Công nợ & Chuông nhắc nợ trước hạn.'}
                    </p>
                  </div>
                )}
                {!isVangLai && data?.customer && !data.customer.allowCredit ? <p className="text-warning">Khách này đang tắt quyền mua nợ.</p> : null}
                {getDebtWarnings(data?.customer ?? null, order!, debt).map((warning) => <p key={warning} className="text-warning">{warning}</p>)}
              </div>
            ) : null}
            {needsPayout ? (
              <label className="flex items-center gap-2 font-medium">
                <Checkbox checked={paidOut} onCheckedChange={(value) => setPaidOut(value === true)} />
                Đã trả lại khách {formatVnd(plan.payout)} (tiền thu mua vỏ)
              </label>
            ) : null}
          </section>
        ) : null}

        {lowStock.map((warning) => <p key={warning} className="text-sm text-warning">{warning}</p>)}
        {view?.problem || error ? <p role="alert" className="text-sm text-destructive">{view?.problem ?? error}</p> : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Quay lại</Button>
          <Button type="button" disabled={!ready} onClick={() => void submit()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}Xác nhận
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
