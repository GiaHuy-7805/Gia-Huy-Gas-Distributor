import { Boxes, Lock, Save } from 'lucide-react'
import { useRef, type FormEvent } from 'react'
import { FormField } from '../../../shared/components/FormField'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import {
  Alert, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue, StatusBadge, Switch, Textarea,
} from '../../../shared/ui'
import { getVietnamDateKey } from '../../../shared/utils/format'
import type { ProductCapabilities } from '../lib/productPermissions'
import type { CatalogData, ProductFieldErrors, ProductFormValues } from '../types'
import { ProductImagePicker } from './ProductImagePicker'

const UNIT_SUGGESTIONS = ['bình', 'cái', 'bộ', 'túi', 'bao', 'kg', 'chai', 'thùng']

interface ProductFormProps {
  mode: 'create' | 'edit'
  values: ProductFormValues
  errors: ProductFieldErrors
  catalog: CatalogData
  capabilities: ProductCapabilities
  /** STAFF chỉ xem: mọi ô bị khóa và không có nút lưu. */
  readOnly: boolean
  /** Sản phẩm đã có giao dịch: khóa mã để giữ lịch sử. */
  lockCode: boolean
  /** Sản phẩm đã có giao dịch: khóa cờ `co_vo` vì sẽ làm sai lịch sử tồn bình đầy/vỏ rỗng. */
  lockContainer: boolean
  saving: boolean
  dirty: boolean
  formError: string | null
  submitLabel: string
  onChange: (patch: Partial<ProductFormValues>) => void
  onSubmit: () => void
  onCancel: () => void
}

export function ProductForm({
  mode, values, errors, catalog, capabilities, readOnly, lockCode, lockContainer, saving, dirty, formError, submitLabel, onChange, onSubmit, onCancel,
}: ProductFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const category = catalog.categories.find((item) => item.id === values.categoryId)
  const defaultMin = values.categoryId ? catalog.defaultMinStockByCategory[values.categoryId] : undefined
  const looksLikeGas = Boolean(category && /gas/i.test(category.name))
  const isRiceCategory = Boolean(category && (category.code === 'GAO' || /^gạo$/i.test(category.name.trim())))
  const showPrice = mode === 'create' && capabilities.canEditPrice

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }

  const isHorizontal = mode === 'create'

  const generalCard = (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Thông tin chung</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <FormField label="Mã sản phẩm" required error={errors.code} hint={lockCode ? <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden="true" />Đã có giao dịch nên không đổi được mã.</span> : 'Chữ, số, dấu chấm, gạch dưới hoặc gạch ngang. Mã phải duy nhất.'}>
          {(field) => <Input {...field} value={values.code} maxLength={30} disabled={lockCode} autoComplete="off" onChange={(e) => onChange({ code: e.target.value.toUpperCase() })} />}
        </FormField>

        <FormField label="Tên sản phẩm" required error={errors.name}>
          {(field) => <Input {...field} value={values.name} maxLength={120} autoComplete="off" onChange={(e) => onChange({ name: e.target.value })} />}
        </FormField>

        <FormField label="Loại hàng" required error={errors.categoryId}>
          {(field) => (
            <Select
              value={values.categoryId}
              onValueChange={(value) => {
                const picked = catalog.categories.find((item) => item.id === value)
                const pickedRice = Boolean(picked && (picked.code === 'GAO' || /^gạo$/i.test(picked.name.trim())))
                onChange(
                  mode === 'create' && pickedRice && (!values.unit.trim() || /^(bao|túi)$/i.test(values.unit.trim()))
                    ? { categoryId: value, unit: 'kg' }
                    : { categoryId: value },
                )
              }}
            >
              <SelectTrigger {...field} className={errors.categoryId ? 'border-destructive' : undefined}><SelectValue placeholder="Chọn loại hàng" /></SelectTrigger>
              <SelectContent>{catalog.categories.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </FormField>

        <FormField label="Thương hiệu" required error={errors.brandId} hint="Thương hiệu dùng cho nhập hàng và theo dõi tồn kho, không phân biệt khi nhận vỏ.">
          {(field) => (
            <Select value={values.brandId} onValueChange={(value) => onChange({ brandId: value })}>
              <SelectTrigger {...field} className={errors.brandId ? 'border-destructive' : undefined}><SelectValue placeholder="Chọn thương hiệu" /></SelectTrigger>
              <SelectContent>{catalog.brands.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </FormField>

        <FormField
          label="Đơn vị tính"
          required
          error={errors.unit}
          hint={isRiceCategory ? 'Gạo tính theo kg (mặc định tạo đơn 25 kg/bao, cho phép sớt lẻ bất kỳ số kg).' : undefined}
        >
          {(field) => (
            <>
              <Input {...field} list={`${field.id}-units`} value={values.unit} maxLength={20} autoComplete="off" onChange={(e) => onChange({ unit: e.target.value })} />
              <datalist id={`${field.id}-units`}>{UNIT_SUGGESTIONS.map((unit) => <option key={unit} value={unit} />)}</datalist>
            </>
          )}
        </FormField>

        <div className="space-y-1.5">
          <p className="text-sm font-semibold leading-none">Trạng thái</p>
          {mode === 'create' ? (
            <Select value={values.status} onValueChange={(value) => onChange({ status: value as ProductFormValues['status'] })}>
              <SelectTrigger aria-label="Trạng thái kinh doanh"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DANG_KINH_DOANH">Đang kinh doanh</SelectItem>
                <SelectItem value="NGUNG_KINH_DOANH">Ngừng kinh doanh</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <div className="flex h-10 items-center gap-2">
              <StatusBadge status={values.status} showDescription />
              <span className="text-xs text-muted-foreground">Đổi bằng nút ở đầu trang (có xác nhận).</span>
            </div>
          )}
        </div>

        <div className="sm:col-span-2">
          <FormField label="Mô tả" error={errors.description} hint={`${values.description.length}/500`}>
            {(field) => <Textarea {...field} rows={isHorizontal ? 2 : 3} value={values.description} maxLength={500} onChange={(e) => onChange({ description: e.target.value })} />}
          </FormField>
        </div>
      </CardContent>
    </Card>
  )

  const imageCard = (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Hình ảnh sản phẩm</CardTitle>
      </CardHeader>
      <CardContent>
        <ProductImagePicker
          value={values.imageUrl}
          disabled={readOnly || saving}
          onChange={(imageUrl) => onChange({ imageUrl })}
        />
      </CardContent>
    </Card>
  )

  const inventoryCard = (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Vỏ bình và tồn kho</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3">
          <Switch id="product-has-container" checked={values.hasContainer} disabled={lockContainer} onCheckedChange={(checked) => onChange({ hasContainer: checked })} aria-describedby={lockContainer ? 'product-container-help' : undefined} />
          <div className="min-w-0 space-y-1">
            <label htmlFor="product-has-container" className="text-sm font-semibold">Có vỏ thu hồi (đổi vỏ, mượn vỏ, cọc vỏ)</label>
            {lockContainer ? <p id="product-container-help" className="text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden="true" />Đã có giao dịch nên không đổi được cờ này.</span></p> : null}
            {errors.hasContainer ? <p role="alert" className="text-sm font-medium text-destructive">{errors.hasContainer}</p> : null}
          </div>
        </div>

        {looksLikeGas && !values.hasContainer ? (
          <Alert variant="warning" title="Kiểm tra cờ có vỏ">Loại “{category?.name}” thường có vỏ thu hồi. Nếu đây là bình gas, hãy bật “Có vỏ thu hồi”.</Alert>
        ) : null}

        <FormField
          label={values.hasContainer ? 'Mức tồn tối thiểu (bình đầy)' : 'Mức tồn tối thiểu'}
          error={errors.minStock}
          hint={
            capabilities.canEditMinStock
              ? `Để trống để dùng mặc định theo loại${defaultMin !== undefined ? ` (${defaultMin})` : ''}.`
              : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden="true" />Chỉ ADMIN cấu hình mức tồn tối thiểu.{defaultMin !== undefined ? ` Mặc định theo loại: ${defaultMin}.` : ''}</span>
          }
        >
          {(field) => (
            <Input {...field} className="max-w-48" inputMode="numeric" value={values.minStock} placeholder={defaultMin !== undefined ? String(defaultMin) : ''} disabled={!capabilities.canEditMinStock} onChange={(e) => onChange({ minStock: e.target.value.replace(/[^\d-]/g, '') })} />
          )}
        </FormField>
      </CardContent>
    </Card>
  )

  const priceCard =
    mode === 'create' && showPrice ? (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Giá mặc định</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={isRiceCategory ? 'Giá mặc định (đ / 1 kg)' : 'Giá mặc định'}
              error={errors.initialPrice}
              hint={
                isRiceCategory
                  ? 'Nhập đơn giá cho 1 kg gạo — khi bán hệ thống tự nhân theo số kg thực tế.'
                  : 'Để trống nếu chưa muốn đặt giá; có thể đặt sau ở trang chi tiết.'
              }
            >
              {(field) => <MoneyInput id={field.id} value={Number(values.initialPrice || 0)} invalid={Boolean(errors.initialPrice)} describedBy={field['aria-describedby']} onChange={(n) => onChange({ initialPrice: n === 0 ? '' : String(n) })} />}
            </FormField>
            <FormField label="Áp dụng từ ngày" error={errors.priceStartDate}>
              {(field) => <Input {...field} type="date" min={getVietnamDateKey()} value={values.priceStartDate} onChange={(e) => onChange({ priceStartDate: e.target.value })} />}
            </FormField>
          </div>
        </CardContent>
      </Card>
    ) : null

  const actionBar = !readOnly ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {dirty ? <span className="mr-auto text-sm text-warning" role="status"><Boxes className="mr-1 inline h-4 w-4" aria-hidden="true" />Có thay đổi chưa lưu</span> : null}
      <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>{mode === 'create' ? 'Hủy' : 'Hoàn tác thay đổi'}</Button>
      <Button type="submit" disabled={saving || (mode === 'edit' && !dirty)}>
        <Save className="h-4 w-4" aria-hidden="true" /> {saving ? 'Đang lưu…' : submitLabel}
      </Button>
    </div>
  ) : null

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} aria-label={mode === 'create' ? 'Thêm sản phẩm' : 'Thông tin sản phẩm'} className="space-y-4">
      {formError ? <Alert variant="destructive" title="Chưa lưu được sản phẩm">{formError}</Alert> : null}

      {isHorizontal ? (
        <fieldset disabled={readOnly || saving} className="grid min-w-0 items-start gap-4 border-0 p-0 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-7">
            {generalCard}
            {priceCard}
          </div>
          <div className="min-w-0 space-y-4 lg:col-span-5">
            {imageCard}
            {inventoryCard}
            {actionBar ? (
              <Card>
                <CardContent className="p-4">{actionBar}</CardContent>
              </Card>
            ) : null}
          </div>
        </fieldset>
      ) : (
        <>
          <fieldset disabled={readOnly || saving} className="min-w-0 space-y-4 border-0 p-0">
            {generalCard}
            {imageCard}
            {inventoryCard}
            {priceCard}
          </fieldset>
          {actionBar}
        </>
      )}
    </form>
  )
}
