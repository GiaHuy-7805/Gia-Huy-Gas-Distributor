import { Warehouse } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Alert, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../shared/ui'
import { formatQuantity } from '../../../shared/utils/format'
import type { ProductDetail } from '../types'

/** Tồn kho CHỈ ĐỌC. Nhập kho và điều chỉnh làm ở module Kho; tồn không sửa trực tiếp (BR-03). */
export function StockInfoCard({ product }: { product: ProductDetail }) {
  const low = product.effectiveMinStock !== null && product.stock.full < product.effectiveMinStock
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2"><Warehouse className="h-4 w-4" aria-hidden="true" /> Tồn kho</CardTitle>
        <CardDescription>Chỉ xem. Quản lý ở Kho qua các dòng phát sinh.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-muted/60 p-3">
            <dt className="text-xs text-muted-foreground">{product.hasContainer ? 'Bình đầy' : 'Tồn'}</dt>
            <dd className="text-2xl font-extrabold tabular-nums">{formatQuantity(product.stock.full)}<span className="ml-1 text-xs font-medium text-muted-foreground">{product.unit}</span></dd>
          </div>
          {product.hasContainer ? (
            <div className="rounded-lg bg-muted/60 p-3">
              <dt className="text-xs text-muted-foreground">Vỏ rỗng</dt>
              <dd className="text-2xl font-extrabold tabular-nums">{formatQuantity(product.stock.empty)}</dd>
            </div>
          ) : null}
        </dl>
        {low ? (
          <Alert variant="warning" title="Dưới mức tồn tối thiểu">
            {product.hasContainer ? 'Bình đầy' : 'Tồn'} {formatQuantity(product.stock.full)} thấp hơn mức tối thiểu {formatQuantity(product.effectiveMinStock)}. Cân nhắc nhập hàng (BR-22).
          </Alert>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Nhập kho hoặc điều chỉnh tồn tại <Link className="font-semibold text-primary underline-offset-4 hover:underline" to={ROUTE_PATHS.inventory}>module Kho</Link> (chưa triển khai).
        </p>
      </CardContent>
    </Card>
  )
}
