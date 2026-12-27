import { PackageSearch, ShoppingBasket } from 'lucide-react'
import { useCallback, useId, useMemo, useState } from 'react'
import { SearchPicker } from '../../../shared/components/SearchPicker'
import { useAsyncSearch } from '../../../shared/hooks/useAsyncSearch'
import { Badge, Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { MAX_LINE_QUANTITY } from '../lib/calculator'
import { PRODUCT_CATEGORY_LABELS } from '../lib/labels'
import { filterAndSortOrderProducts } from '../lib/productSearch'
import { isRetailRiceProduct } from '../lib/riceUnits'
import { orderService } from '../services/orderService'
import type { Customer, DraftLine, OrderIssue, OrderPreview, Product } from '../types'
import { OrderLineItem } from './OrderLineItem'

interface ProductSectionProps {
  customer: Customer | null
  lines: readonly DraftLine[]
  preview: OrderPreview
  issues: readonly OrderIssue[]
  onAdd: (product: Product) => void
  onQuantity: (key: string, quantity: number) => void
  onRemove: (key: string) => void
  onShellCount: (key: string, count: number) => void
  editing: boolean
  error?: string
}

export function ProductSection({
  customer, lines, preview, issues, onAdd, onQuantity, onRemove, onShellCount, editing, error: formError,
}: ProductSectionProps) {
  const errorId = useId()
  const [query, setQuery] = useState('')
  const search = useCallback((value: string) => orderService.searchProducts(value), [])
  const { results, loading, error } = useAsyncSearch(search, query, { enabled: customer !== null })

  // Luôn ưu tiên Gas lên đầu; gõ "gas" chỉ hiện sản phẩm gas (không lẫn bếp/linh kiện); ẩn hàng hết tồn.
  const rankedResults = useMemo(() => filterAndSortOrderProducts(results, query), [results, query])
  const available = useMemo(() => rankedResults.filter((product) => product.stockFull > 0), [rankedResults])
  const hiddenCount = rankedResults.length - available.length

  return (
    <Card>
      <CardHeader className="px-4 pb-2 pt-3.5">
        <CardTitle className="text-sm font-bold">2. Hàng hóa</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-3.5 pt-0">
        <SearchPicker<Product>
          label="Tìm sản phẩm"
          errorId={formError ? errorId : undefined}
          placeholder={customer ? 'Gõ tên, mã, loại, thương hiệu… (Enter để thêm)' : 'Chọn khách hàng trước'}
          query={query}
          onQueryChange={setQuery}
          results={available}
          loading={loading}
          error={error}
          disabled={customer === null}
          getKey={(item) => item.id}
          onSelect={(product) => {
            onAdd(product)
            setQuery('')
          }}
          emptyMessage="Không có mặt hàng còn tồn phù hợp."
          footer={hiddenCount > 0 ? `Đã ẩn ${hiddenCount} mặt hàng hết tồn.` : undefined}
          renderItem={(item) => {
            const retailRice = isRetailRiceProduct(item)
            return (
              <div className="flex items-center gap-2 sm:gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.code} · {item.brand} · {PRODUCT_CATEGORY_LABELS[item.category]}
                    {retailRice ? ' · Bán lẻ theo kg (mặc định 25kg)' : ''}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-semibold tabular-nums">
                    {formatVnd(item.defaultPrice)}
                    {retailRice ? <span className="text-xs font-normal text-muted-foreground">/kg</span> : null}
                  </span>
                  <span className="block text-[11px] text-muted-foreground sm:text-xs">
                    {retailRice
                      ? `Tồn ${item.stockFull} kg (≈ ${Math.floor(item.stockFull / 25)} bao)`
                      : <>Đầy {item.stockFull}{item.stockEmpty !== null ? ` · vỏ ${item.stockEmpty}` : ''}</>}
                  </span>
                </span>
                {item.hasContainer ? <Badge variant="warning" className="hidden sm:inline-flex">Có vỏ</Badge> : null}
              </div>
            )
          }}
        />
        {formError ? <p id={errorId} role="alert" className="text-sm font-medium text-destructive">{formError}</p> : null}

        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed py-6 text-center">
            {customer ? <ShoppingBasket className="h-8 w-8 text-muted-foreground" aria-hidden="true" /> : <PackageSearch className="h-8 w-8 text-muted-foreground" aria-hidden="true" />}
            <p className="font-semibold">Chưa có hàng trong đơn</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {customer ? 'Tìm và chọn sản phẩm ở ô phía trên để thêm vào đơn.' : 'Chọn khách hàng ở bước 1 để bắt đầu thêm hàng.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {lines.map((line) => (
              <OrderLineItem
                key={line.key}
                line={line}
                preview={preview.lines.find((item) => item.key === line.key)}
                issues={issues.filter((issue) => issue.lineKey === line.key)}
                onQuantity={(quantity) => onQuantity(line.key, quantity)}
                onRemove={() => onRemove(line.key)}
                onShellCount={(count) => onShellCount(line.key, count)}
                maxShell={editing ? MAX_LINE_QUANTITY : line.quantity}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
