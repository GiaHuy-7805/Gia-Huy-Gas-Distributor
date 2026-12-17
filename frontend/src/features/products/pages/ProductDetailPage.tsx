import { ArrowLeft, Loader2, PackageCheck, PackageX, Trash2 } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { useToastHost } from '../../../shared/hooks/useToastHost'
import { Alert, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, StatusBadge } from '../../../shared/ui'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { DeleteProductDialog } from '../components/DeleteProductDialog'
import { PriceHistoryCard } from '../components/PriceHistoryCard'
import { ProductForm } from '../components/ProductForm'
import { ProductStatusDialog } from '../components/ProductStatusDialog'
import { ProductsDemoBanner } from '../components/ProductsDemoBanner'
import { StockInfoCard } from '../components/StockInfoCard'
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog'
import { useProductCapabilities } from '../hooks/useProductCapabilities'
import { useProductCatalog } from '../hooks/useProductCatalog'
import { formToUpdateInput, isFormDirty, productToFormValues, validateProductForm } from '../lib/productForm'
import { canDeleteProduct, type ProductCapabilities } from '../lib/productPermissions'
import { productService } from '../services/productService'
import type { CatalogData, ProductDetail, ProductFieldErrors, ProductFormValues } from '../types'

const focusFirstInvalid = () => {
  window.requestAnimationFrame(() => {
    document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus()
  })
}

/** WF-07 · Chi tiết / sửa sản phẩm (UC-04). Route: /products/:productId. */
export function ProductDetailPage() {
  const { productId = '' } = useParams()
  const capabilities = useProductCapabilities()
  const catalog = useProductCatalog()
  const load = useCallback(() => productService.getProduct(productId), [productId])
  const product = useLoadState(load, { key: productId })

  return (
    <div className="space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to={ROUTE_PATHS.products}><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Danh sách sản phẩm</Link>
        </Button>
      </div>
      <ProductsDemoBanner />
      {!capabilities.canView ? (
        <Alert variant="destructive" title="Bạn không có quyền xem sản phẩm">
          <p>Vai trò hiện tại không được truy cập danh mục sản phẩm.</p>
          {catalog.state.status === 'error' ? <p className="mt-1">{catalog.state.message}</p> : null}
        </Alert>
      ) : product.state.status === 'loading' || catalog.state.status === 'loading' ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải sản phẩm…</p>
      ) : product.state.status === 'error' ? (
        <Alert variant="destructive" title="Không mở được sản phẩm">
          <p>{product.state.message}</p>
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={product.reload}>Thử lại</Button>
            <Button asChild size="sm" variant="outline"><Link to={ROUTE_PATHS.products}>Về danh sách</Link></Button>
          </div>
        </Alert>
      ) : catalog.state.status === 'error' ? (
        <Alert variant="destructive" title="Không tải được loại hàng và thương hiệu">
          <p>{catalog.state.message}</p>
          <Button type="button" size="sm" variant="outline" className="mt-2" onClick={catalog.reload}>Thử lại</Button>
        </Alert>
      ) : (
        <ProductDetailView key={product.state.data.id} initial={product.state.data} catalog={catalog.state.data} capabilities={capabilities} />
      )}
    </div>
  )
}

function ProductDetailView({ initial, catalog, capabilities }: { initial: ProductDetail; catalog: CatalogData; capabilities: ProductCapabilities }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { notify, toastHost } = useToastHost()
  const todayKey = getVietnamDateKey()
  const [product, setProduct] = useState(initial)
  const [values, setValues] = useState<ProductFormValues>(() => productToFormValues(initial, todayKey))
  const [errors, setErrors] = useState<ProductFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [statusTarget, setStatusTarget] = useState<'DANG_KINH_DOANH' | 'NGUNG_KINH_DOANH' | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [noticeDismissed, setNoticeDismissed] = useState(false)
  const allowLeave = useRef(false)
  const canLeave = useCallback(() => allowLeave.current, [])
  const notice = (location.state as { notice?: string } | null)?.notice

  const baseline = productToFormValues(product, todayKey)
  const dirty = isFormDirty(values, baseline)
  const readOnly = !capabilities.canEdit
  const rules = { mode: 'edit' as const, canEditMinStock: capabilities.canEditMinStock, canSetPrice: false, todayKey }

  const handleChange = (patch: Partial<ProductFormValues>) => {
    setValues((current) => ({ ...current, ...patch }))
    setErrors((current) => {
      const copy = { ...current }
      for (const key of Object.keys(patch)) delete copy[key as keyof ProductFieldErrors]
      return copy
    })
  }

  // Cập nhật sau khi đổi giá/trạng thái: giữ nguyên các ô người dùng đang gõ dở, chỉ đồng bộ trạng thái.
  const applyServerProduct = (updated: ProductDetail) => {
    setProduct(updated)
    setValues((current) => ({ ...current, status: updated.status }))
  }

  const handleSubmit = async () => {
    setFormError(null)
    const found = validateProductForm(values, rules)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      focusFirstInvalid()
      return
    }
    setSaving(true)
    try {
      const updated = await productService.updateProduct(product.id, formToUpdateInput(values, rules))
      setProduct(updated)
      setValues(productToFormValues(updated, todayKey))
      notify('success', 'Đã lưu sản phẩm', `${updated.name} (${updated.code})`)
    } catch (error) {
      const fields = getFieldErrors(error) as ProductFieldErrors
      if (Object.keys(fields).length > 0) {
        setErrors(fields)
        focusFirstInvalid()
      } else {
        setFormError(getErrorMessage(error, 'Không lưu được sản phẩm. Vui lòng thử lại.'))
      }
    } finally {
      setSaving(false)
    }
  }

  const stopped = product.status === 'NGUNG_KINH_DOANH'
  const mayDelete = canDeleteProduct(capabilities, product.hasTransactions)

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight">{product.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">{product.code}</span>
            <StatusBadge status={product.status} />
            {product.hasContainer ? <Badge variant="info">Có vỏ</Badge> : <Badge variant="secondary">Không có vỏ</Badge>}
            {product.currentPrice === null ? <Badge variant="warning">Chưa có giá</Badge> : null}
          </div>
        </div>
        {capabilities.canEdit ? (
          <Button type="button" variant={stopped ? 'default' : 'outline'} onClick={() => setStatusTarget(stopped ? 'DANG_KINH_DOANH' : 'NGUNG_KINH_DOANH')}>
            {stopped ? <PackageCheck className="h-4 w-4" aria-hidden="true" /> : <PackageX className="h-4 w-4" aria-hidden="true" />}
            {stopped ? 'Mở lại kinh doanh' : 'Ngừng kinh doanh'}
          </Button>
        ) : null}
      </header>

      {notice && !noticeDismissed ? (
        <Alert variant="success">
          <div className="flex items-start justify-between gap-3">
            <p className="text-foreground">{notice}</p>
            <button type="button" className="rounded-sm px-1 text-muted-foreground hover:text-foreground" onClick={() => setNoticeDismissed(true)} aria-label="Đóng thông báo">✕</button>
          </div>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <ProductForm
            mode="edit"
            values={values}
            errors={errors}
            catalog={catalog}
            capabilities={capabilities}
            readOnly={readOnly}
            lockCode={product.hasTransactions}
            lockContainer={product.hasTransactions}
            saving={saving}
            dirty={dirty}
            formError={formError}
            submitLabel="Lưu thay đổi"
            onChange={handleChange}
            onSubmit={() => void handleSubmit()}
            onCancel={() => { setValues(baseline); setErrors({}); setFormError(null) }}
          />

          {capabilities.canDelete ? (
            <Card className="border-destructive/40">
              <CardHeader className="pb-3">
                <CardTitle className="text-destructive">Vùng nguy hiểm</CardTitle>
                <CardDescription>Ưu tiên “Ngừng kinh doanh” để giữ lịch sử. Xóa chỉ dành cho sản phẩm tạo nhầm.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {product.hasTransactions ? (
                  <Alert variant="info" title="Không thể xóa sản phẩm đã có giao dịch">
                    Sản phẩm đã xuất hiện trong đơn hàng hoặc kho; xóa sẽ làm mất lịch sử. Hãy dùng “Ngừng kinh doanh”.
                  </Alert>
                ) : null}
                <Button type="button" variant="destructive" disabled={!mayDelete} onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Xóa sản phẩm
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <aside className="min-w-0 space-y-4">
          <PriceHistoryCard product={product} canEditPrice={capabilities.canEditPrice} onSaved={(updated) => { applyServerProduct(updated); notify('success', 'Đã đặt giá mới', 'Mức giá cũ vẫn nằm trong lịch sử giá.') }} />
          <StockInfoCard product={product} />
        </aside>
      </div>

      {statusTarget ? (
        <ProductStatusDialog
          open
          product={product}
          target={statusTarget}
          onOpenChange={(open) => { if (!open) setStatusTarget(null) }}
          onSaved={(updated) => {
            applyServerProduct(updated)
            setStatusTarget(null)
            notify('success', updated.status === 'NGUNG_KINH_DOANH' ? 'Đã ngừng kinh doanh' : 'Đã mở lại kinh doanh', updated.name)
          }}
        />
      ) : null}
      <DeleteProductDialog
        open={deleteOpen}
        product={product}
        onOpenChange={setDeleteOpen}
        onDeleted={() => {
          allowLeave.current = true
          navigate(ROUTE_PATHS.products, { replace: true, state: { notice: `Đã xóa sản phẩm ${product.name} (${product.code}).` } })
        }}
      />
      <UnsavedChangesDialog dirty={dirty} canLeave={canLeave} />
      {toastHost}
    </div>
  )
}
