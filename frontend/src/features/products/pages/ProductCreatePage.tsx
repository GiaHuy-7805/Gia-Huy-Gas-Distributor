import { ArrowLeft, Loader2 } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { ROUTE_PATHS, productDetailPath } from '../../../shared/config/paths'
import { Alert, Button } from '../../../shared/ui'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { ProductForm } from '../components/ProductForm'
import { ProductsDemoBanner } from '../components/ProductsDemoBanner'
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog'
import { useProductCapabilities } from '../hooks/useProductCapabilities'
import { useProductCatalog } from '../hooks/useProductCatalog'
import { emptyProductForm, formToCreateInput, isFormDirty, validateProductForm } from '../lib/productForm'
import { productService } from '../services/productService'
import type { ProductFieldErrors, ProductFormValues } from '../types'

/** Mức tồn tối thiểu rỗng + loại không có vỏ: giữ nguyên mặc định. Bật co_vo mặc định theo loại Gas (BR-02). */
const focusFirstInvalid = () => {
  window.requestAnimationFrame(() => {
    document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus()
  })
}

/** WF-07 · Thêm sản phẩm (UC-04). Route: /products/new. */
export function ProductCreatePage() {
  const navigate = useNavigate()
  const capabilities = useProductCapabilities()
  const catalog = useProductCatalog()
  const todayKey = getVietnamDateKey()
  const baseline = useRef(emptyProductForm(todayKey)).current
  const [values, setValues] = useState<ProductFormValues>(baseline)
  const [errors, setErrors] = useState<ProductFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const allowLeave = useRef(false)
  const canLeave = useCallback(() => allowLeave.current, [])
  const dirty = isFormDirty(values, baseline)

  const rules = { mode: 'create' as const, canEditMinStock: capabilities.canEditMinStock, canSetPrice: capabilities.canEditPrice, todayKey }

  const handleChange = (patch: Partial<ProductFormValues>) => {
    setValues((current) => {
      const next = { ...current, ...patch }
      // BR-02: mặc định chỉ Gas có vỏ. Gợi ý theo loại khi người dùng chưa tự chỉnh cờ.
      if (patch.categoryId && catalog.state.status === 'success' && !('hasContainer' in patch)) {
        const category = catalog.state.data.categories.find((item) => item.id === patch.categoryId)
        if (category && !current.hasContainer) next.hasContainer = /gas/i.test(category.name)
      }
      return next
    })
    setErrors((current) => {
      const copy = { ...current }
      for (const key of Object.keys(patch) as Array<keyof ProductFormValues>) delete copy[key as keyof ProductFieldErrors]
      return copy
    })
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
      const created = await productService.createProduct(formToCreateInput(values, rules))
      allowLeave.current = true
      navigate(productDetailPath(created.id), { replace: true, state: { notice: `Đã thêm sản phẩm ${created.name} (${created.code}).` } })
    } catch (error) {
      const fields = getFieldErrors(error) as ProductFieldErrors
      if (Object.keys(fields).length > 0) {
        setErrors(fields)
        focusFirstInvalid()
      } else {
        setFormError(getErrorMessage(error, 'Không lưu được sản phẩm. Vui lòng thử lại.'))
      }
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
          <Link to={ROUTE_PATHS.products}><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Danh sách sản phẩm</Link>
        </Button>
        <h1 className="text-2xl font-extrabold tracking-tight">Thêm sản phẩm</h1>
        <p className="text-sm text-muted-foreground">Mỗi sản phẩm là một mặt hàng riêng, không có biến thể hay SKU.</p>
      </header>

      <ProductsDemoBanner />

      {!capabilities.canEdit ? (
        <Alert variant="destructive" title="Bạn không có quyền thêm sản phẩm">
          <p>Chỉ ADMIN hoặc MANAGER được thêm sản phẩm.</p>
          {catalog.state.status === 'error' ? <p className="mt-1">{catalog.state.message}</p> : null}
        </Alert>
      ) : catalog.state.status === 'loading' ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải loại hàng và thương hiệu…</p>
      ) : catalog.state.status === 'error' ? (
        <Alert variant="destructive" title="Không tải được loại hàng và thương hiệu">
          <p>{catalog.state.message}</p>
          <Button type="button" size="sm" variant="outline" className="mt-2" onClick={catalog.reload}>Thử lại</Button>
        </Alert>
      ) : (
        <>
          <ProductForm
            mode="create"
            values={values}
            errors={errors}
            catalog={catalog.state.data}
            capabilities={capabilities}
            readOnly={false}
            lockCode={false}
            lockContainer={false}
            saving={saving}
            dirty={dirty}
            formError={formError}
            submitLabel="Thêm sản phẩm"
            onChange={handleChange}
            onSubmit={() => void handleSubmit()}
            onCancel={() => navigate(ROUTE_PATHS.products)}
          />
          <UnsavedChangesDialog dirty={dirty} canLeave={canLeave} />
        </>
      )}
    </div>
  )
}
