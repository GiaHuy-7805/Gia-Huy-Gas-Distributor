import { CheckCircle2, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '../../../shared/ui'
import { vietnamToday } from '../../../shared/utils/date'
import { formatQuantity } from '../../../shared/utils/format'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { useAuth } from '../../auth/useAuth'
import { InventoryTabs } from '../components/InventoryTabs'
import { canWriteInventory } from '../permissions'
import { inventoryService } from '../services/inventoryService'
import type { InventoryItem, StockMovement } from '../types'
import { parsePositiveInt, validateReceive, type ReceiveDraftLine } from '../utils/inventory'
import { createRequestKeyHolder } from '../utils/requestKey'

let lineCounter = 0
const newLine = (productId = ''): ReceiveDraftLine => {
  lineCounter += 1
  return { key: `line-${lineCounter}`, productId, quantity: '' }
}

const productLabel = (item: InventoryItem) => `${item.name} · ${item.brand}`

/**
 * UC-07 Nhập kho. Chỉ cộng bình đầy (hàng có vỏ) hoặc số lượng (hàng khác); KHÔNG có ô nhập vỏ rỗng,
 * vì vỏ rỗng tăng nhờ bán/thu hồi vỏ. Nguồn tài liệu chưa có trường giá nhập nên form không có ô này.
 */
export function ReceiveStockPage() {
  const { user } = useAuth()
  const canWrite = canWriteInventory(user)
  const [searchParams] = useSearchParams()
  const { state, reload } = useLoadState((signal) => inventoryService.getOverview(signal), { errorMessage: 'Không tải được danh sách sản phẩm.' })
  const items = useMemo(() => (state.status === 'success' ? state.data.items : []), [state])
  const today = vietnamToday()

  const requestedProduct = searchParams.get('product') ?? ''
  const [lines, setLines] = useState<ReceiveDraftLine[]>(() => [newLine(requestedProduct)])
  const [documentDate, setDocumentDate] = useState(today)
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [received, setReceived] = useState<readonly StockMovement[] | null>(null)
  // Cùng nội dung phiếu thì cùng khóa: bấm đúp hoặc thử lại sau lỗi mạng không nhập kho hai lần.
  const requestKeys = useRef(createRequestKeyHolder()).current

  const validation = validateReceive(lines, documentDate, today)
  const byId = useMemo(() => new Map(items.map((item) => [item.productId, item])), [items])
  const actorName = user?.fullName ?? 'Tài khoản đang đăng nhập'

  const updateLine = (key: string, patch: Partial<ReceiveDraftLine>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  const removeLine = (key: string) => setLines((current) => current.filter((line) => line.key !== key))

  const review = () => {
    setTouched(true)
    setServerError(null)
    if (validation.valid) setConfirming(true)
  }

  const submit = async () => {
    setSubmitting(true)
    setServerError(null)
    try {
      const payloadLines = lines.map((line) => ({ productId: line.productId, quantity: parsePositiveInt(line.quantity) ?? 0 }))
      const created = await inventoryService.receiveStock({
        documentDate,
        reference,
        note,
        lines: payloadLines,
        requestId: requestKeys.keyFor(JSON.stringify([documentDate, reference.trim(), note.trim(), payloadLines])),
      })
      requestKeys.release()
      setReceived(created)
      setConfirming(false)
      reload()
    } catch (error) {
      setServerError(getErrorMessage(error, 'Không nhập kho được. Vui lòng thử lại.'))
      setConfirming(false)
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    setLines([newLine()])
    setReference('')
    setNote('')
    setDocumentDate(today)
    setTouched(false)
    setReceived(null)
  }

  if (!canWrite) return <ForbiddenPage />

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Nhập kho</h1>
        </div>
      </header>
      <InventoryTabs canWrite={canWrite} />

      {received ? (
        <Card role="status">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-success-soft text-success"><CheckCircle2 className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <h2 className="text-base font-semibold">Đã nhập kho {received.length} dòng hàng</h2>
                <p className="text-sm text-muted-foreground">Tồn đã được cộng và ghi vào lịch sử phát sinh.</p>
              </div>
            </div>
            <ul className="divide-y rounded-lg border text-sm">
              {received.map((movement) => (
                <li key={movement.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="font-medium">{movement.productName}</span>
                  <span className="tabular-nums">
                    <span className="font-semibold text-success">+{formatQuantity(movement.fullDelta)}</span> {movement.hasShell ? 'bình đầy' : movement.unit}
                    {movement.fullAfter !== undefined ? <span className="text-muted-foreground"> · tồn mới {formatQuantity(movement.fullAfter)}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={reset}>Nhập phiếu khác</Button>
              <Button asChild variant="outline"><Link to={ROUTE_PATHS.inventoryHistory}>Xem lịch sử phát sinh</Link></Button>
              <Button asChild variant="ghost"><Link to={ROUTE_PATHS.inventory}>Về tồn kho</Link></Button>
            </div>
          </CardContent>
        </Card>
      ) : state.status === 'error' ? (
        <Card role="alert"><CardContent className="space-y-3 p-8 text-center"><p className="text-sm text-muted-foreground">{state.message}</p><Button type="button" variant="outline" onClick={reload}>Thử lại</Button></CardContent></Card>
      ) : (
        <form noValidate onSubmit={(event) => { event.preventDefault(); review() }} className="space-y-5">
          {serverError ? <p role="alert" className="flex items-start gap-2 rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{serverError}</p> : null}

          <Card>
            <CardHeader>
              <CardTitle>Thông tin phiếu nhập</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="receive-date">Ngày nhập</Label>
                <Input id="receive-date" type="date" value={documentDate} max={today} onChange={(event) => setDocumentDate(event.target.value)} aria-invalid={touched && validation.dateError ? true : undefined} className={cn(touched && validation.dateError && 'border-destructive')} />
                {touched && validation.dateError ? <p className="text-sm font-medium text-destructive">{validation.dateError}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="receive-actor">Người thực hiện</Label>
                <Input id="receive-actor" value={actorName} readOnly aria-readonly="true" />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="receive-reference">Số chứng từ</Label>
                <Input id="receive-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={60} placeholder="Ví dụ: số phiếu giao hàng của nhà cung cấp" />
              </div>
              <div className="space-y-2 sm:col-span-2 lg:col-span-4">
                <Label htmlFor="receive-note">Ghi chú</Label>
                <Textarea id="receive-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Ghi chú thêm về lần nhập này (không bắt buộc)" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Hàng nhập</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {validation.formError && touched ? <p className="text-sm font-medium text-destructive">{validation.formError}</p> : null}
              {lines.map((line, index) => {
                const item = byId.get(line.productId)
                const quantity = parsePositiveInt(line.quantity)
                const error = touched ? validation.lineErrors[line.key] : undefined
                const unitText = item ? (item.hasShell ? 'bình đầy' : item.unit) : ''
                return (
                  <div key={line.key} className="grid gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,2fr)_9rem_minmax(0,2fr)_auto] md:items-start">
                    <div className="space-y-1.5">
                      <Label htmlFor={`product-${line.key}`}>Sản phẩm {index + 1}</Label>
                      <Select value={line.productId} onValueChange={(value) => updateLine(line.key, { productId: value })} disabled={state.status === 'loading'}>
                        <SelectTrigger id={`product-${line.key}`} aria-invalid={error?.productId ? true : undefined} className={cn(error?.productId && 'border-destructive')}>
                          <SelectValue placeholder={state.status === 'loading' ? 'Đang tải...' : 'Chọn sản phẩm'} />
                        </SelectTrigger>
                        <SelectContent>
                          {items.map((option) => <SelectItem key={option.productId} value={option.productId}>{productLabel(option)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      {error?.productId ? <p className="text-sm font-medium text-destructive">{error.productId}</p> : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`qty-${line.key}`}>Số lượng{unitText ? ` (${unitText})` : ''}</Label>
                      <Input id={`qty-${line.key}`} inputMode="numeric" autoComplete="off" value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} aria-invalid={error?.quantity ? true : undefined} className={cn(error?.quantity && 'border-destructive')} />
                      {item && item.category === 'GAO' && item.unit.toLowerCase() === 'kg' ? (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {[25, 125, 250].map((kg) => (
                            <button
                              key={kg}
                              type="button"
                              onClick={() => updateLine(line.key, { quantity: String((quantity ?? 0) + kg) })}
                              className="rounded-md border border-border/80 bg-muted/40 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground hover:border-primary/40 hover:bg-primary/10"
                            >
                              +{kg}kg ({kg / 25} bao)
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {error?.quantity ? <p className="text-sm font-medium text-destructive">{error.quantity}</p> : null}
                    </div>
                    <div className="space-y-1.5 text-sm md:pt-7" aria-live="polite">
                      {item ? (
                        <p>
                          <span className="text-muted-foreground">Bình đầy / tồn: </span>
                          <span className="tabular-nums">{formatQuantity(item.fullQuantity)}</span>
                          {quantity !== null ? <> → <span className="font-semibold tabular-nums text-success">{formatQuantity(item.fullQuantity + quantity)}</span></> : null} {unitText}
                          {item.emptyShells !== null ? <span className="block text-xs text-muted-foreground">Vỏ rỗng giữ nguyên: {formatQuantity(item.emptyShells)}</span> : null}
                        </p>
                      ) : <p className="text-muted-foreground">Chọn sản phẩm để xem tồn.</p>}
                    </div>
                    <div className="md:pt-6">
                      <Button type="button" variant="ghost" size="icon" aria-label={`Xóa dòng ${index + 1}`} disabled={lines.length === 1} onClick={() => removeLine(line.key)}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )
              })}
              <Button type="button" variant="outline" size="sm" onClick={() => setLines((current) => [...current, newLine()])}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Thêm dòng hàng
              </Button>
            </CardContent>
          </Card>

          <div className="flex flex-wrap justify-end gap-2">
            <Button asChild variant="outline"><Link to={ROUTE_PATHS.inventory}>Hủy</Link></Button>
            <Button type="submit" disabled={state.status !== 'success'}>Xem lại và xác nhận</Button>
          </div>
        </form>
      )}

      <Dialog open={confirming} onOpenChange={(open) => (submitting ? undefined : setConfirming(open))}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Xác nhận nhập kho</DialogTitle>
            <DialogDescription>Ngày nhập {documentDate.split('-').reverse().join('/')} · {actorName}{reference.trim() ? ` · Chứng từ ${reference.trim()}` : ''}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[26rem] text-sm">
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th scope="col" className="px-3 py-2 text-left font-semibold">Sản phẩm</th><th scope="col" className="px-3 py-2 text-right font-semibold">Nhập</th><th scope="col" className="px-3 py-2 text-right font-semibold">Tồn trước → sau</th></tr>
              </thead>
              <tbody className="divide-y">
                {lines.map((line) => {
                  const item = byId.get(line.productId)
                  const quantity = parsePositiveInt(line.quantity) ?? 0
                  if (!item) return null
                  return (
                    <tr key={line.key}>
                      <td className="px-3 py-2">{productLabel(item)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-success">+{formatQuantity(quantity)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatQuantity(item.fullQuantity)} → <span className="font-semibold">{formatQuantity(item.fullQuantity + quantity)}</span> <span className="text-muted-foreground">{item.hasShell ? 'bình đầy' : item.unit}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Số tồn sau chỉ là ước tính để xem trước; hệ thống tính lại khi ghi.</p>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={submitting} onClick={() => setConfirming(false)}>Quay lại sửa</Button>
            <Button type="button" disabled={submitting} onClick={submit}>{submitting ? 'Đang ghi...' : 'Xác nhận nhập kho'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
