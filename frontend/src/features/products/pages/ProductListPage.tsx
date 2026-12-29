import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Result, Space, Spin, Tag, Typography } from 'antd'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { ProductFilters } from '../components/ProductFilters'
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

/** WF-06 · Danh sách sản phẩm chuẩn Ant Design Pro. */
export function ProductListPage() {
  const capabilities = useProductCapabilities()
  const catalog = useProductCatalog()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const query = useMemo(() => parseProductQuery(params), [params])
  const queryKey = params.toString()

  const [searchText, setSearchText] = useState(query.q)
  const searchTimer = useRef<number | undefined>(undefined)
  const [list, setList] = useState<ListState>({ status: 'loading', previous: null })
  const [attempt, setAttempt] = useState(0)
  const [noticeDismissed, setNoticeDismissed] = useState(false)
  const notice = (location.state as { notice?: string } | null)?.notice

  const update = useCallback(
    (patch: Partial<ProductListQuery>) =>
      setParams((previous) => toProductSearchParams({ ...parseProductQuery(previous), ...patch }), { replace: true }),
    [setParams],
  )

  const handleSearchText = (text: string) => {
    setSearchText(text)
    window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => update({ q: text, page: 1 }), 300)
  }
  useEffect(() => () => window.clearTimeout(searchTimer.current), [])

  useEffect(() => {
    let cancelled = false
    setList((state) => ({
      status: 'loading',
      previous: state.status === 'ready' ? state.result : state.status === 'loading' ? state.previous : null,
    }))
    productService.listProducts(parseProductQuery(new URLSearchParams(queryKey))).then(
      (result) => { if (!cancelled) setList({ status: 'ready', result }) },
      (error: unknown) => { if (!cancelled) setList({ status: 'error', message: getErrorMessage(error) }) },
    )
    return () => { cancelled = true }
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
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Space align="center" size={10}>
          <Typography.Title level={3} style={{ margin: 0 }}>Sản phẩm</Typography.Title>
          {result ? <Tag color="blue">{result.total} sản phẩm</Tag> : null}
        </Space>
        {capabilities.canEdit ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(ROUTE_PATHS.productNew)}>
            Thêm sản phẩm
          </Button>
        ) : null}
      </div>

      {notice && !noticeDismissed ? (
        <Alert type="success" showIcon closable title={notice} onClose={() => setNoticeDismissed(true)} />
      ) : null}

      {!capabilities.canView ? (
        <Result status="403" title="Bạn không có quyền xem sản phẩm" subTitle="Vai trò hiện tại không được truy cập danh mục sản phẩm." />
      ) : (
        <>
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
            <Alert
              type="error"
              showIcon
              title="Không tải được bộ lọc"
              description={catalog.state.message}
              action={<Button size="small" onClick={catalog.reload}>Thử lại</Button>}
            />
          ) : (
            <Card size="small">
              <Spin size="small" /> <Typography.Text type="secondary" style={{ marginLeft: 8 }}>Đang tải bộ lọc…</Typography.Text>
            </Card>
          )}

          <Card styles={{ body: { padding: list.status === 'error' || (result && result.items.length === 0) ? 24 : 0 } }}>
            {list.status === 'error' ? (
              <Result
                status="error"
                title="Không tải được danh sách sản phẩm"
                subTitle={list.message}
                extra={<Button icon={<ReloadOutlined />} onClick={() => setAttempt((v) => v + 1)}>Thử lại</Button>}
              />
            ) : result && result.items.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={filtered ? 'Không có sản phẩm phù hợp bộ lọc' : 'Chưa có sản phẩm nào'}
              >
                {filtered ? (
                  <Button onClick={clearFilters}>Xóa bộ lọc</Button>
                ) : capabilities.canEdit ? (
                  <Button type="primary" onClick={() => navigate(ROUTE_PATHS.productNew)}>Thêm sản phẩm</Button>
                ) : null}
              </Empty>
            ) : (
              <ProductTable
                items={result?.items ?? []}
                query={query}
                total={result?.total ?? 0}
                pageSizeOptions={PRODUCT_PAGE_SIZES}
                canEdit={capabilities.canEdit}
                busy={busy}
                onSort={handleSort}
                onPageChange={(page, pageSize) => update({ page, pageSize })}
              />
            )}
          </Card>
        </>
      )}
    </Space>
  )
}
