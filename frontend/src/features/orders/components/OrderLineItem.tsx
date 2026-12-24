import { Lock, Trash2 } from 'lucide-react'
import { Badge, Button } from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import { PRODUCT_CATEGORY_LABELS } from '../lib/labels'
import { SHELL_SIZE_LABELS } from '../lib/shellPricing'
import type { DraftLine, LinePreview, OrderIssue } from '../types'
import { QuantityStepper } from './QuantityStepper'

interface OrderLineItemProps {
  line: DraftLine
  preview: LinePreview | undefined
  issues: readonly OrderIssue[]
  onQuantity: (quantity: number) => void
  onRemove: () => void
  onShellCount: (count: number) => void
  /** Tối đa số "Vỏ kèm theo"; sửa đơn nháp thì được vượt số bình. */
  maxShell: number
}

/** Một dòng hàng trong form tạo đơn: giá tự áp, số lượng, thành tiền và (nếu khách lấy thêm vỏ) tiền vỏ. */
export function OrderLineItem({ line, preview, issues, onQuantity, onRemove, onShellCount, maxShell }: OrderLineItemProps) {
  const { product } = line
  const price = preview?.price
  const shellCount = line.shellCount ?? 0
  const stockIssue = issues.find((issue) => issue.code === 'INSUFFICIENT_STOCK')
  const quantityIssue = issues.find((issue) => issue.code === 'INVALID_QUANTITY')
  return (
    <li className="rounded-xl border bg-card p-4 shadow-xs" aria-label={`Dòng hàng ${product.name}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-semibold leading-snug">{product.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{product.code} · {product.brand} · {PRODUCT_CATEGORY_LABELS[product.category]}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tồn: <strong className="text-foreground">{product.stockFull} {product.unit}</strong>
            {product.stockEmpty !== null ? <> · vỏ rỗng <strong className="text-foreground">{product.stockEmpty}</strong></> : null}
          </p>
        </div>
        <div className="basis-44">
          <p className="text-xs text-muted-foreground">Đơn giá tự áp dụng</p>
          <p className="flex items-center gap-1.5 font-bold tabular-nums">
            <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            {formatVnd(price?.unitPrice ?? product.defaultPrice)}
          </p>
          {price ? (
            <div className="mt-0.5 space-y-0.5">
              <Badge variant={price.source === 'NEGOTIATED' ? 'success' : 'secondary'}>{price.source === 'NEGOTIATED' ? 'Giá thỏa thuận' : 'Giá mặc định'}</Badge>
              {price.source === 'NEGOTIATED' ? (
                <p className="text-xs text-muted-foreground">
                  Hiệu lực {formatDate(`${price.validFrom}T00:00:00+07:00`)} – {price.validTo ? formatDate(`${price.validTo}T00:00:00+07:00`) : 'không giới hạn'}
                </p>
              ) : price.negotiatedSkipped ? (
                <p className="text-xs text-warning">{price.negotiatedSkipped === 'EXPIRED' ? 'Giá thỏa thuận đã hết hạn' : 'Giá thỏa thuận chưa có hiệu lực'}</p>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="basis-auto">
          <p className="mb-1 text-xs text-muted-foreground">Số lượng ({product.unit})</p>
          <QuantityStepper value={line.quantity} onChange={onQuantity} productName={product.name} invalid={Boolean(stockIssue || quantityIssue)} />
        </div>
        <div className="basis-36 text-right">
          <p className="text-xs text-muted-foreground">Thành tiền</p>
          <p className="text-lg font-extrabold tabular-nums">{formatVnd(preview?.goodsTotal ?? 0)}</p>
          {preview && preview.shellCharge > 0 && preview.shellSize ? (
            <p className="text-xs text-muted-foreground">+ tiền vỏ {formatVnd(preview.shellCharge)} ({SHELL_SIZE_LABELS[preview.shellSize]})</p>
          ) : null}
        </div>
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:text-destructive" onClick={onRemove} aria-label={`Xóa ${product.name} khỏi đơn`}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      {product.hasContainer ? (
        <div role="group" aria-label={`Vỏ kèm theo ${product.name}`} className="mt-3 inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm">
          <span>Vỏ kèm theo</span>
          <Button type="button" variant="outline" size="icon" className="h-7 w-7" disabled={shellCount <= 0} aria-label={`Bớt vỏ ${product.name}`} onClick={() => onShellCount(shellCount - 1)}>−</Button>
          <strong className="w-6 text-center tabular-nums">{shellCount}</strong>
          <Button type="button" variant="outline" size="icon" className="h-7 w-7" disabled={shellCount >= maxShell} aria-label={`Thêm vỏ ${product.name}`} onClick={() => onShellCount(shellCount + 1)}>+</Button>
        </div>
      ) : null}
      {stockIssue ? <p role="alert" className="mt-2 text-sm font-medium text-destructive">{stockIssue.message}</p> : null}
      {quantityIssue ? <p role="alert" className="mt-2 text-sm font-medium text-destructive">{quantityIssue.message}</p> : null}
    </li>
  )
}
