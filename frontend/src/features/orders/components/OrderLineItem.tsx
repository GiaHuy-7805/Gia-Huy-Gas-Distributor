import { Lock, Trash2 } from 'lucide-react'
import { Badge, Button, cn } from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import { PRODUCT_CATEGORY_LABELS } from '../lib/labels'
import { formatRiceBagEquivalent, isRetailRiceProduct, RICE_QUICK_WEIGHTS } from '../lib/riceUnits'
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

/** Một dòng hàng trong form tạo đơn: tên & nút xóa ở hàng trên; đơn giá, số lượng, vỏ kèm theo và thành tiền gọn trên một hàng. */
export function OrderLineItem({ line, preview, issues, onQuantity, onRemove, onShellCount, maxShell }: OrderLineItemProps) {
  const { product } = line
  const price = preview?.price
  const shellCount = line.shellCount ?? 0
  const isRetailRice = isRetailRiceProduct(product)
  const stockIssue = issues.find((issue) => issue.code === 'INSUFFICIENT_STOCK')
  const quantityIssue = issues.find((issue) => issue.code === 'INVALID_QUANTITY')

  return (
    <li className="rounded-xl border border-border/80 bg-card p-3 shadow-xs transition-colors hover:border-primary/25 sm:p-4" aria-label={`Dòng hàng ${product.name}`}>
      {/* Hàng 1: Thông tin sản phẩm bên trái · Nút xóa gọn góc phải */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-foreground">{product.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span className="font-mono font-semibold text-primary/85">{product.code}</span>
            <span aria-hidden="true">·</span>
            <span>{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{PRODUCT_CATEGORY_LABELS[product.category]}</span>
            <span aria-hidden="true">·</span>
            <span>
              Tồn: <strong className="text-foreground">{product.stockFull} {product.unit}</strong>
              {product.stockEmpty !== null ? <> · vỏ rỗng <strong className="text-foreground">{product.stockEmpty}</strong></> : null}
            </span>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={onRemove}
          aria-label={`Xóa ${product.name} khỏi đơn`}
          title="Xóa sản phẩm khỏi đơn"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Hàng 2: Đơn giá · Số lượng · Vỏ kèm theo (đưa lên trên cùng hàng) · Thành tiền */}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-t border-border/60 pt-3">
        <div className="flex flex-wrap items-end gap-4 sm:gap-5">
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {isRetailRice ? 'Đơn giá / 1 kg' : 'Đơn giá tự áp dụng'}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="flex items-center gap-1 font-bold tabular-nums text-foreground">
                <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                {formatVnd(price?.unitPrice ?? product.defaultPrice)}
                {isRetailRice ? <span className="text-xs font-medium text-muted-foreground">/kg</span> : null}
              </p>
              {price ? (
                <Badge variant={price.source === 'NEGOTIATED' ? 'success' : 'secondary'}>
                  {price.source === 'NEGOTIATED' ? 'Giá thỏa thuận' : 'Giá mặc định'}
                </Badge>
              ) : null}
            </div>
            {price?.source === 'NEGOTIATED' ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Hiệu lực {formatDate(`${price.validFrom}T00:00:00+07:00`)} – {price.validTo ? formatDate(`${price.validTo}T00:00:00+07:00`) : 'không giới hạn'}
              </p>
            ) : price?.negotiatedSkipped ? (
              <p className="mt-0.5 text-[11px] text-warning">
                {price.negotiatedSkipped === 'EXPIRED' ? 'Giá thỏa thuận đã hết hạn' : 'Giá thỏa thuận chưa có hiệu lực'}
              </p>
            ) : null}
          </div>

          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">Số lượng ({product.unit})</p>
            <QuantityStepper value={line.quantity} onChange={onQuantity} productName={product.name} invalid={Boolean(stockIssue || quantityIssue)} />
            {isRetailRice ? (
              <p className="mt-1 text-[11px] font-medium text-primary/85">{formatRiceBagEquivalent(line.quantity)}</p>
            ) : null}
          </div>

          {isRetailRice ? (
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Chọn nhanh (sớt lẻ / nguyên bao)</p>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Chọn nhanh số kg ${product.name}`}>
                {RICE_QUICK_WEIGHTS.map((opt) => {
                  const active = line.quantity === opt.kg
                  return (
                    <button
                      key={opt.kg}
                      type="button"
                      onClick={() => onQuantity(opt.kg)}
                      className={cn(
                        'rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums transition-colors',
                        active
                          ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                          : 'border-border/80 bg-muted/40 text-foreground hover:border-primary/40 hover:bg-primary/10',
                      )}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {product.hasContainer ? (
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Vỏ kèm theo</p>
              <div
                role="group"
                aria-label={`Vỏ kèm theo ${product.name}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-input bg-card px-2 text-sm shadow-xs"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={shellCount <= 0}
                  aria-label={`Bớt vỏ ${product.name}`}
                  onClick={() => onShellCount(shellCount - 1)}
                >
                  −
                </Button>
                <strong className="w-7 text-center tabular-nums">{shellCount}</strong>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={shellCount >= maxShell}
                  aria-label={`Thêm vỏ ${product.name}`}
                  onClick={() => onShellCount(shellCount + 1)}
                >
                  +
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex w-full items-baseline justify-between border-t border-border/50 pt-2.5 sm:ml-auto sm:block sm:w-auto sm:border-0 sm:pt-0 sm:text-right">
          <p className="mb-0.5 text-xs font-medium text-muted-foreground">Thành tiền</p>
          <div className="text-right">
            <p className="text-base font-extrabold tabular-nums text-primary sm:text-lg">{formatVnd(preview?.goodsTotal ?? 0)}</p>
            {preview && preview.shellCharge > 0 && preview.shellSize ? (
              <p className="text-xs text-muted-foreground">
                + tiền vỏ {formatVnd(preview.shellCharge)} ({SHELL_SIZE_LABELS[preview.shellSize]})
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {stockIssue ? <p role="alert" className="mt-2.5 text-sm font-medium text-destructive">{stockIssue.message}</p> : null}
      {quantityIssue ? <p role="alert" className="mt-2.5 text-sm font-medium text-destructive">{quantityIssue.message}</p> : null}
    </li>
  )
}
