import { Loader2, PackagePlus, PackageSearch, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Pagination } from '../../../shared/components/Pagination'
import { getErrorMessage } from '../../../shared/api/errors'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Alert, Badge, Button, Card, CardContent } from '../../../shared/ui'
import { ProductFilters } from '../components/ProductFilters'
import { ProductsDemoBanner } from '../components/ProductsDemoBanner'
import { ProductTable } from '../components/ProductTable'
import { useProductCapabilities } from '../hooks/useProductCapabilities'
import { useProductCatalog } from '../hooks/useProductCatalog'
import { DEFAULT_PRODUCT_QUERY, hasActiveFilters, parseProductQuery, toProductSearchParams } from '../lib/productQuery'
import { productService } from '../services/productService'
import { PRODUCT_PAGE_SIZES, type ProductListQuery, type ProductListResult, type ProductSortKey } from '../types'

type ListState =
  | { status: 'loading'; previous: ProductListResult | null }
  | { status: 'error'; message: string }
  | { status: 'ready'; result: ProductListResult }

/** WF-06 · Danh sách sản phẩm (UC-04). Route: /products. Bộ lọc, sắp xếp, phân trang lưu trên URL. */
export function ProductListPage() {
  const capabilities = useProductCapabilities()
  const catalog = useProductCatalog()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const query = useMemo(() => parseProductQuery(params), [params])
  const queryKey = params.toString()

  const [searchText, setSearchText] = useState(query.q)
  const searchTimer = useRef<number | undefined>(undefined)
  const [list, setList] = useState<ListState>({ status: 'loading', previous: null })
  const [attempt, setAttempt] = useState(0)
  const [noticeDismissed, setNoticeDismissed] = useState(false)
  const notice = (location.state as { notice?: string } | null)?.notice

  // Dạng hàm để luôn dựa trên URL mới nhất, kể cả khi gọi từ timer.
  const update = useCallback(
    (patch: Partial<ProductListQuery>) =>
      setParams((previous) => toProductSearchParams({ ...parseProductQuery(previous), ...patch }), { replace: true }),
    [setParams],
  )

  // Ô tìm kiếm ghi lên URL sau khi ngừng gõ 300ms; về trang 1 khi đổi từ khóa.
  const handleSearchText = (text: string) => {
    setSearchText(text)
    window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => update({ q: text, page: 1 }), 300)
  }
  useEffect(() => () => window.clearTimeout(searchTimer.current), [])

  useEffect(() => {
    let cancelled = false
    setList((state) => ({ status: 'loading', previous: state.status === 'ready' ? state.result : state.status === 'loading' ? state.previous : null }))
    productService.listProducts(parseProductQuery(new URLSearchParams(queryKey))).then(
      (result) => {
        if (!cancelled) setList({ status: 'ready', result })
      },
      (error: unknown) => {
        if (!cancelled) setList({ status: 'error', message: getErrorMessage(error) })
      },
    )
    return () => {
      cancelled = true
    }
  }, [queryKey, attempt])

  const handleSort = (key: ProductSortKey) =>
    update(query.sort === key ? { dir: query.dir === 'asc' ? 'desc' : 'asc', page: 1 } : { sort: key, dir: 'asc', page: 1 })

  const clearFilters = () => {
    window.clearTimeout(searchTimer.current)
    setSearchText('')
    setParams(toProductSearchParams({ ...DEFAULT_PRODUCT_QUERY, sort: query.sort, dir: query.dir, pageSize: query.pageSize }), { replace: true })
  }

  const filtered = hasActiveFilters(query)
  const result = list.status === 'ready' ? list.result : list.status === 'loading' ? list.previous : null
  const busy = list.status === 'loading'

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight">
            Sản phẩm
            {result ? <Badge variant="secondary">{result.total} sản phẩm</Badge> : null}
          </h1>
          <p className="text-sm text-muted-foreground">Danh mục hàng bán: loại, thương hiệu, cờ có vỏ, giá mặc định và mức tồn tối thiểu.</p>
        </div>
        {capabilities.canEdit ? (
          <Button asChild>
            <Link to={ROUTE_PATHS.productNew}><PackagePlus className="h-4 w-4" aria-hidden="true" /> Thêm sản phẩm</Link>
          </Button>
        ) : null}
      </header>

      <ProductsDemoBanner />

      {notice && !noticeDismissed ? (
        <Alert variant="success">
          <div className="flex items-start justify-between gap-3">
            <p className="text-foreground">{notice}</p>
            <button type="button" className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setNoticeDismissed(true)} aria-label="Đóng thông báo"><X className="h-4 w-4" /></button>
          </div>
        </Alert>
      ) : null}

      {!capabilities.canView ? (
        <Alert variant="destructive" title="Bạn không có quyền xem sản phẩm">
          <p>Vai trò hiện tại không được truy cập danh mục sản phẩm.</p>
          {catalog.state.status === 'error' ? <p className="mt-1">{catalog.state.message}</p> : null}
        </Alert>
      ) : (
        <>
          {!capabilities.canEdit ? (
            <Alert variant="info">Bạn chỉ có quyền <strong>xem</strong> sản phẩm. Thêm, sửa và đặt giá do ADMIN hoặc MANAGER thực hiện.</Alert>
          ) : null}

          {catalog.state.status === 'success' ? (
            <ProductFilters
              query={query}
              catalog={catalog.state.data}
              searchText={searchText}
              onSearchText={handleSearchText}
              onChange={update}
              onClear={clearFilters}
              canClear={filtered || searchText.trim() !== ''}
            />
          ) : catalog.state.status === 'error' ? (
            <Alert variant="destructive" title="Không tải được bộ lọc">
              <p>{catalog.state.message}</p>
              <Button type="button" size="sm" variant="outline" className="mt-2" onClick={catalog.reload}>Thử lại</Button>
            </Alert>
          ) : (
            <Card><CardContent className="flex items-center gap-2 p-4 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải bộ lọc…</CardContent></Card>
          )}

          <Card>
            <CardContent className="p-0">
              {list.status === 'error' ? (
                <div className="p-4">
                  <Alert variant="destructive" title="Không tải được danh sách sản phẩm">
                    <p>{list.message}</p>
                    <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setAttempt((value) => value + 1)}>Thử lại</Button>
                  </Alert>
                </div>
              ) : result === null ? (
                <p className="flex items-center gap-2 p-6 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải danh sách…</p>
              ) : result.items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
                  <PackageSearch className="h-9 w-9 text-muted-foreground" aria-hidden="true" />
                  <p className="font-semibold">{filtered ? 'Không có sản phẩm phù hợp bộ lọc' : 'Chưa có sản phẩm nào'}</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    {filtered ? 'Thử đổi từ khóa hoặc bỏ bớt bộ lọc.' : capabilities.canEdit ? 'Bắt đầu bằng việc thêm sản phẩm đầu tiên.' : 'ADMIN hoặc MANAGER sẽ thêm sản phẩm vào danh mục.'}
                  </p>
                  {filtered ? <Button type="button" variant="outline" onClick={clearFilters}>Xóa lọc</Button> : capabilities.canEdit ? <Button asChild><Link to={ROUTE_PATHS.productNew}>Thêm sản phẩm</Link></Button> : null}
                </div>
              ) : (
                <ProductTable items={result.items} query={query} canEdit={capabilities.canEdit} busy={busy} onSort={handleSort} />
              )}
            </CardContent>
          </Card>

          {result && result.total > 0 ? (
            <Pagination
              page={result.page}
              pageSize={result.pageSize}
              total={result.total}
              pageSizeOptions={PRODUCT_PAGE_SIZES}
              onPage={(page) => update({ page })}
              onPageSize={(pageSize) => update({ pageSize, page: 1 })}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
