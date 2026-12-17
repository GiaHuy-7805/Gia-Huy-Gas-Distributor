import { PackageSearch, ShoppingBasket } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { SearchPicker } from '../../../shared/components/SearchPicker'
import { useAsyncSearch } from '../../../shared/hooks/useAsyncSearch'
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { PRODUCT_CATEGORY_LABELS } from '../lib/labels'
import { orderService } from '../services/orderService'
import type { Role } from '../../auth/types'
import type {
  ContainerSituation, Customer, CustomerContainerCondition, DraftLine, OrderConfig, OrderIssue, OrderPreview,
  OrderWarning, Product,
} from '../types'
import { OrderLineItem } from './OrderLineItem'

interface ProductSectionProps {
  customer: Customer | null
  lines: readonly DraftLine[]
  preview: OrderPreview
  config: OrderConfig
  role: Role | null
  issues: readonly OrderIssue[]
  warnings: readonly OrderWarning[]
  onAdd: (product: Product) => void
  onQuantity: (key: string, quantity: number) => void
  onSituation: (key: string, situation: ContainerSituation) => void
  onCondition: (key: string, condition: CustomerContainerCondition) => void
  onConvert: (key: string, to: 'V2' | 'V3') => void
  onNote: (key: string, note: string) => void
  onSplit: (key: string) => void
  onRemove: (key: string) => void
}

export function ProductSection({
  customer, lines, preview, config, role, issues, warnings,
  onAdd, onQuantity, onSituation, onCondition, onConvert, onNote, onSplit, onRemove,
}: ProductSectionProps) {
  const [query, setQuery] = useState('')
  const search = useCallback((value: string) => orderService.searchProducts(value), [])
  const { results, loading, error } = useAsyncSearch(search, query, { enabled: customer !== null })

  // Chỉ hiện hàng còn bình đầy/hàng khả dụng; báo rõ số mặt hàng đã ẩn vì hết tồn.
  const available = useMemo(() => results.filter((product) => product.stockFull > 0), [results])
  const hiddenCount = results.length - available.length

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>2. Hàng hóa</CardTitle>
        <CardDescription>Tìm theo tên, mã, loại hoặc thương hiệu. Thêm cùng một mặt hàng sẽ tăng số lượng dòng đó.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <SearchPicker<Product>
          label="Tìm sản phẩm"
          placeholder={customer ? 'Gõ tên, mã, loại, thương hiệu… (Enter để thêm)' : 'Chọn khách hàng trước để áp giá'}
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
          helperText={customer === null ? 'Giá phụ thuộc khách (giá thỏa thuận hoặc giá mặc định) nên cần chọn khách trước.' : undefined}
          renderItem={(item) => (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{item.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {item.code} · {item.brand} · {PRODUCT_CATEGORY_LABELS[item.category]}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-semibold tabular-nums">{formatVnd(item.defaultPrice)}</span>
                <span className="block text-xs text-muted-foreground">
                  Đầy {item.stockFull}{item.stockEmpty !== null ? ` · vỏ rỗng ${item.stockEmpty}` : ''}
                </span>
              </span>
              {item.hasContainer ? <Badge variant="warning">Có vỏ</Badge> : null}
            </div>
          )}
        />

        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-10 text-center">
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
                config={config}
                role={role}
                issues={issues.filter((issue) => issue.lineKey === line.key)}
                warnings={warnings.filter((warning) => warning.lineKey === line.key)}
                onQuantity={(quantity) => onQuantity(line.key, quantity)}
                onSituation={(situation) => onSituation(line.key, situation)}
                onCondition={(condition) => onCondition(line.key, condition)}
                onConvert={(to) => onConvert(line.key, to)}
                onNote={(note) => onNote(line.key, note)}
                onSplit={() => onSplit(line.key)}
                onRemove={() => onRemove(line.key)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
