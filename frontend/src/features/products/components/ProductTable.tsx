import { ArrowDown, ArrowUp, ArrowUpDown, Eye, Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'
import { productDetailPath } from '../../../shared/config/paths'
import { Badge, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, cn } from '../../../shared/ui'
import { formatDateKey, formatQuantity, formatVnd } from '../../../shared/utils/format'
import type { ProductListQuery, ProductSortKey, ProductSummary } from '../types'

interface Column {
  key: ProductSortKey
  label: string
  align?: 'right'
}

const COLUMNS: readonly Column[] = [
  { key: 'code', label: 'Mã' },
  { key: 'name', label: 'Tên sản phẩm' },
  { key: 'category', label: 'Loại' },
  { key: 'brand', label: 'Thương hiệu' },
  { key: 'unit', label: 'Đơn vị' },
  { key: 'hasContainer', label: 'Có vỏ' },
  { key: 'price', label: 'Giá hiện tại', align: 'right' },
  { key: 'minStock', label: 'Tồn tối thiểu', align: 'right' },
  { key: 'status', label: 'Trạng thái' },
]

interface ProductTableProps {
  items: readonly ProductSummary[]
  query: ProductListQuery
  canEdit: boolean
  busy: boolean
  onSort: (key: ProductSortKey) => void
}

export function ProductTable({ items, query, canEdit, busy, onSort }: ProductTableProps) {
  return (
    <div className={cn('transition-opacity duration-fast', busy && 'opacity-60')} aria-busy={busy}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map((column) => {
              const active = query.sort === column.key
              const Icon = !active ? ArrowUpDown : query.dir === 'asc' ? ArrowUp : ArrowDown
              return (
                <TableHead
                  key={column.key}
                  scope="col"
                  aria-sort={active ? (query.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className={cn('whitespace-nowrap px-3', column.align === 'right' && 'text-right')}
                >
                  <button
                    type="button"
                    onClick={() => onSort(column.key)}
                    className={cn('inline-flex items-center gap-1 rounded-sm uppercase tracking-wide hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', active && 'text-foreground')}
                    aria-label={`Sắp xếp theo ${column.label}`}
                  >
                    {column.label}
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </TableHead>
              )
            })}
            <TableHead scope="col" className="w-10 px-3"><span className="sr-only">Thao tác</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((product) => {
            const href = productDetailPath(product.id)
            const inactive = product.status === 'NGUNG_KINH_DOANH'
            return (
              <TableRow key={product.id} className={cn(inactive && 'text-muted-foreground')}>
                <TableCell className="whitespace-nowrap px-3 font-mono text-xs font-semibold">{product.code}</TableCell>
                <TableCell className="min-w-48 px-3">
                  <Link to={href} className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {product.name}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap px-3">{product.categoryName}</TableCell>
                <TableCell className="whitespace-nowrap px-3">{product.brandName}</TableCell>
                <TableCell className="whitespace-nowrap px-3">{product.unit}</TableCell>
                <TableCell className="px-3">{product.hasContainer ? <Badge variant="warning">Có vỏ</Badge> : <span aria-label="Không có vỏ">—</span>}</TableCell>
                <TableCell className="whitespace-nowrap px-3 text-right tabular-nums">
                  {product.currentPrice === null ? (
                    <Badge variant="warning">Chưa có giá</Badge>
                  ) : (
                    <span className="font-semibold text-foreground">{formatVnd(product.currentPrice)}</span>
                  )}
                  {product.nextPrice ? (
                    <span className="block text-xs text-muted-foreground">Từ {formatDateKey(product.nextPrice.validFrom)}: {formatVnd(product.nextPrice.price)}</span>
                  ) : null}
                </TableCell>
                <TableCell className="whitespace-nowrap px-3 text-right tabular-nums">
                  {product.effectiveMinStock === null ? '—' : formatQuantity(product.effectiveMinStock)}
                  {product.minStock === null && product.effectiveMinStock !== null ? <span className="block text-xs text-muted-foreground">mặc định theo loại</span> : null}
                </TableCell>
                <TableCell className="px-3"><StatusBadge status={product.status} showDescription /></TableCell>
                <TableCell className="px-3">
                  <Link
                    to={href}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`${canEdit ? 'Sửa' : 'Xem'} ${product.name}`}
                  >
                    {canEdit ? <Pencil className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </Link>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
