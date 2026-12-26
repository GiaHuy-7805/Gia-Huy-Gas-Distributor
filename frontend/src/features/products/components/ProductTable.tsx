import { ArrowDown, ArrowUp, ArrowUpDown, Eye, Package, Pencil } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { productDetailPath } from '../../../shared/config/paths'
import { Badge, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, cn } from '../../../shared/ui'
import { formatDateKey, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { resolveProductImage } from '../lib/productImages'
import type { ProductListQuery, ProductSortKey, ProductSummary } from '../types'

interface Column {
  key: ProductSortKey
  label: string
  align?: 'right'
}

const COLUMNS: readonly Column[] = [
  { key: 'name', label: 'Sản phẩm' },
  { key: 'category', label: 'Loại & Quy cách' },
  { key: 'price', label: 'Giá bán hiện tại', align: 'right' },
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
  const navigate = useNavigate()

  return (
    <div className={cn('transition-opacity duration-fast', busy && 'opacity-60')} aria-busy={busy}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className="w-12 text-center">STT</TableHead>
            {COLUMNS.map((column) => {
              const active = query.sort === column.key
              const Icon = !active ? ArrowUpDown : query.dir === 'asc' ? ArrowUp : ArrowDown
              return (
                <TableHead
                  key={column.key}
                  scope="col"
                  aria-sort={active ? (query.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className={cn('whitespace-nowrap', column.align === 'right' && 'text-right')}
                >
                  <button
                    type="button"
                    onClick={() => onSort(column.key)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-sm uppercase tracking-wider hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active && 'text-primary',
                    )}
                    aria-label={`Sắp xếp theo ${column.label}`}
                  >
                    {column.label}
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </TableHead>
              )
            })}
            <TableHead scope="col" className="w-11 text-right"><span className="sr-only">Thao tác</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((product, index) => {
            const href = productDetailPath(product.id)
            const inactive = product.status === 'NGUNG_KINH_DOANH'
            const stt = (query.page - 1) * query.pageSize + index + 1
            return (
              <TableRow
                key={product.id}
                className={cn('group cursor-pointer', inactive && 'text-muted-foreground opacity-80')}
                onClick={(event) => {
                  const target = event.target as HTMLElement
                  if (event.currentTarget.contains(target) && !target.closest('a,button')) navigate(href)
                }}
              >
                <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{stt}</TableCell>
                <TableCell className="min-w-[240px]">
                  <div className="flex items-center gap-3">
                    {(() => {
                      const img = resolveProductImage(product)
                      return img ? (
                        <img
                          src={img}
                          alt={product.name}
                          loading="lazy"
                          className="h-11 w-14 shrink-0 rounded-lg border border-border/70 bg-white object-contain p-0.5 shadow-xs"
                        />
                      ) : (
                        <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                          <Package className="h-5 w-5" aria-hidden="true" />
                        </span>
                      )
                    })()}
                    <div className="min-w-0">
                      <Link
                        to={href}
                        className="font-semibold text-foreground underline-offset-4 group-hover:text-primary group-hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {product.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="font-mono font-semibold text-primary/80">{product.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.brandName}</span>
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm text-foreground/90">{product.categoryName}</span>
                    {product.hasContainer ? <Badge variant="warning">Có vỏ</Badge> : null}
                  </div>
                  <span className="mt-0.5 block text-xs text-muted-foreground">Đơn vị: {product.unit}</span>
                </TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">
                  {product.currentPrice === null ? (
                    <Badge variant="warning">Chưa có giá</Badge>
                  ) : (
                    <span className="font-bold text-foreground">{formatVnd(product.currentPrice)}</span>
                  )}
                  {product.nextPrice ? (
                    <span className="block text-xs text-muted-foreground">
                      Từ {formatDateKey(product.nextPrice.validFrom)}: {formatVnd(product.nextPrice.price)}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">
                  <span className="font-medium">{product.effectiveMinStock === null ? '—' : formatQuantity(product.effectiveMinStock)}</span>
                  {product.minStock === null && product.effectiveMinStock !== null ? (
                    <span className="block text-[11px] text-muted-foreground">theo loại</span>
                  ) : null}
                </TableCell>
                <TableCell><StatusBadge status={product.status} showDescription /></TableCell>
                <TableCell className="text-right">
                  <Link
                    to={href}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
