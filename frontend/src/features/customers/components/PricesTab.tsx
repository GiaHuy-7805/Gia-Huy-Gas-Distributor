import { Loader2, Plus, Save, Tag } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import type { FieldErrors } from '../../../shared/api/types'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { FormField } from '../../../shared/components/FormField'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { useToast } from '../../../shared/hooks/useToast'
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { todayIsoDate } from '../../../shared/utils/date'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import type { CustomerCapabilities } from '../permissions'
import { agreedPriceState, PRICE_MODE_LABELS, PRICE_STATE_LABELS, referenceUnitPrice } from '../rules'
import { customerService } from '../services/customerService'
import type { AgreedPrice, AgreedPriceState, CustomerDetail } from '../types'
import { emptyAgreedPriceRow, validateAgreedPriceRow, type AgreedPriceFormRow } from '../validation'
import { AgreedPriceFields } from './AgreedPriceFields'

const STATE_VARIANT: Record<AgreedPriceState, 'success' | 'info' | 'secondary'> = {
  HIEU_LUC: 'success',
  CHUA_HIEU_LUC: 'info',
  HET_HAN: 'secondary',
}

interface PricesTabProps {
  customer: CustomerDetail
  capabilities: CustomerCapabilities
  onChanged: () => void
}

/** Giá thỏa thuận theo sản phẩm (BR-07, BR-25). Thêm mức mới kèm ngày áp dụng; không ghi đè, không xóa lịch sử. */
export function PricesTab({ customer, capabilities, onChanged }: PricesTabProps) {
  const today = todayIsoDate()
  const [addOpen, setAddOpen] = useState(false)
  const [ending, setEnding] = useState<AgreedPrice | null>(null)

  if (customer.group === 'LE') {
    return (
      <Card>
        <EmptyState icon={Tag} title="Khách lẻ dùng giá mặc định" description="Giá thỏa thuận chỉ dành cho khách quán (QUAN) theo BR-06." />
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle>Giá thỏa thuận</CardTitle>
          <CardDescription>
            Giá còn hiệu lực được ưu tiên hơn giá mặc định khi lập đơn (BR-08). Giá cũ giữ trong lịch sử; đơn đã tạo không bị ảnh hưởng (BR-09, BR-25).
            {!capabilities.canEditAgreedPrices ? ' Chỉ chủ cửa hàng (ADMIN) được thêm hoặc kết thúc giá.' : ''}
          </CardDescription>
        </div>
        {capabilities.canEditAgreedPrices ? (
          <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> Thêm mức giá</Button>
        ) : null}
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {customer.agreedPrices.length === 0 ? (
          <EmptyState icon={Tag} title="Chưa có giá thỏa thuận" description="Khách này đang dùng giá mặc định cho mọi sản phẩm." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sản phẩm</TableHead>
                <TableHead>Cách đặt giá</TableHead>
                <TableHead className="text-right">Đơn giá tham khảo</TableHead>
                <TableHead>Hiệu lực</TableHead>
                <TableHead>Tình trạng</TableHead>
                <TableHead>Ghi chú</TableHead>
                {capabilities.canEditAgreedPrices ? <TableHead><span className="sr-only">Thao tác</span></TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.agreedPrices.map((price) => {
                const state = agreedPriceState(price, today)
                return (
                  <TableRow key={price.id}>
                    <TableCell className="font-semibold">{price.productName}</TableCell>
                    <TableCell>
                      {PRICE_MODE_LABELS[price.mode]}
                      <p className="text-xs text-muted-foreground">{price.mode === 'GIA_CO_DINH' ? formatVnd(price.value) : `giảm ${formatVnd(price.value)}`}/{price.unit}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {formatVnd(referenceUnitPrice(price))}
                      <p className="text-xs text-muted-foreground">mặc định {formatVnd(price.defaultPrice)}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(price.startDate)} → {price.endDate ? formatDate(price.endDate) : 'chưa đặt hạn'}</TableCell>
                    <TableCell><Badge variant={STATE_VARIANT[state]}>{PRICE_STATE_LABELS[state]}</Badge></TableCell>
                    <TableCell className="max-w-56 text-muted-foreground">{price.note || '—'}</TableCell>
                    {capabilities.canEditAgreedPrices ? (
                      <TableCell className="text-right">
                        {state !== 'HET_HAN' ? <Button variant="outline" size="sm" onClick={() => setEnding(price)}>Kết thúc hiệu lực</Button> : null}
                      </TableCell>
                    ) : null}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {addOpen ? <AddPriceDialog customerId={customer.id} onClose={() => setAddOpen(false)} onSaved={onChanged} /> : null}
      <EndPriceDialog key={ending?.id ?? 'none'} customerId={customer.id} price={ending} onClose={() => setEnding(null)} onSaved={onChanged} />
    </Card>
  )
}

function AddPriceDialog({ customerId, onClose, onSaved }: { customerId: string; onClose: () => void; onSaved: () => void }) {
  const notify = useToast()
  const loadProducts = useCallback(() => customerService.listProducts(), [])
  const products = useAsyncResource(loadProducts)
  const [row, setRow] = useState<AgreedPriceFormRow>(() => emptyAgreedPriceRow('dialog', todayIsoDate()))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)

  const defaultPrices = useMemo(
    () => Object.fromEntries((products.data ?? []).map((product) => [product.id, product.defaultPrice])),
    [products.data],
  )

  const submit = async () => {
    const nextErrors: FieldErrors = {}
    const input = validateAgreedPriceRow(row, 'dialog', { today: todayIsoDate(), defaultPrices }, nextErrors)
    setErrors(nextErrors)
    if (!input) return
    setSaving(true)
    try {
      await customerService.addAgreedPrice(customerId, input)
      notify({ title: 'Đã thêm mức giá thỏa thuận', description: 'Giá cũ cùng sản phẩm (nếu còn mở) được đóng lại và giữ trong lịch sử.', variant: 'success' })
      onSaved()
      onClose()
    } catch (error) {
      // Lỗi theo trường từ server dùng khóa trần (`startDate`); đổi sang khóa của form.
      const serverErrors = Object.fromEntries(Object.entries(getFieldErrors(error)).map(([key, message]) => [`dialog.${key}`, message]))
      setErrors(serverErrors)
      notify({ title: 'Không thêm được mức giá', description: getErrorMessage(error), variant: 'error' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !saving ? onClose() : undefined)}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Thêm mức giá thỏa thuận</DialogTitle>
          <DialogDescription>Mức mới có hiệu lực từ ngày bắt đầu. Mức cũ của cùng sản phẩm đang mở sẽ được đóng lại, không bị xóa.</DialogDescription>
        </DialogHeader>
        <div className="mt-4">
          {products.status === 'error' && !products.data ? (
            <ErrorState error={products.error} onRetry={products.reload} />
          ) : !products.data ? (
            <LoadingBlock label="Đang tải sản phẩm…" />
          ) : (
            <AgreedPriceFields row={row} prefix="dialog" errors={errors} products={products.data} disabled={saving} onChange={(changes) => setRow((current) => ({ ...current, ...changes }))} />
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Hủy bỏ</Button>
          <Button onClick={submit} disabled={saving || !products.data}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            Lưu mức giá
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EndPriceDialog({ customerId, price, onClose, onSaved }: { customerId: string; price: AgreedPrice | null; onClose: () => void; onSaved: () => void }) {
  const notify = useToast()
  const [endDate, setEndDate] = useState(todayIsoDate())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | undefined>()

  const invalid = price !== null && (endDate === '' || endDate < price.startDate)

  const confirm = async () => {
    if (!price || invalid) return
    setPending(true)
    setError(undefined)
    try {
      await customerService.endAgreedPrice(customerId, price.id, endDate)
      notify({ title: 'Đã kết thúc hiệu lực mức giá', description: `${price.productName}: hết hiệu lực ngày ${formatDate(endDate)}.`, variant: 'success' })
      onSaved()
      onClose()
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setPending(false)
    }
  }

  return (
    <ConfirmDialog
      open={price !== null}
      onOpenChange={(open) => {
        if (!open) {
          setError(undefined)
          onClose()
        }
      }}
      title="Kết thúc hiệu lực giá thỏa thuận?"
      description={price ? `${price.productName} · ${PRICE_MODE_LABELS[price.mode]}` : ''}
      confirmLabel="Kết thúc hiệu lực"
      destructive
      loading={pending}
      confirmDisabled={invalid}
      onConfirm={confirm}
    >
      <div className="mb-3 text-sm">
        <p>
        Sau ngày hết hiệu lực, đơn mới của khách sẽ không dùng mức giá này (quay về giá mặc định nếu không có mức khác còn hiệu lực).
        Đơn đã tạo giữ nguyên giá đã chụp (BR-09). Dòng giá được giữ lại trong lịch sử, không bị xóa.
      </p>
      </div>
      <FormField id="end-price-date" label="Hết hiệu lực vào ngày" required error={error ?? (invalid && price ? 'Ngày phải từ ngày bắt đầu trở đi.' : undefined)}>
        {(a11y) => <Input {...a11y} type="date" value={endDate} min={price?.startDate} onChange={(event) => setEndDate(event.target.value)} />}
      </FormField>
    </ConfirmDialog>
  )
}
