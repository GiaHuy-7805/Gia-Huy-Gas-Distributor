import type { CreateProductInput, ProductDetail, ProductFieldErrors, ProductFormValues, UpdateProductInput } from '../types'
import { MAX_PRICE } from './priceHistory'

export const emptyProductForm = (todayKey: string): ProductFormValues => ({
  code: '',
  name: '',
  categoryId: '',
  brandId: '',
  description: '',
  imageUrl: '',
  unit: '',
  hasContainer: false,
  minStock: '',
  status: 'DANG_KINH_DOANH',
  initialPrice: '',
  priceStartDate: todayKey,
})

export function productToFormValues(product: ProductDetail, todayKey: string): ProductFormValues {
  return {
    code: product.code,
    name: product.name,
    categoryId: product.categoryId,
    brandId: product.brandId,
    description: product.description,
    imageUrl: product.imageUrl ?? '',
    unit: product.unit,
    hasContainer: product.hasContainer,
    minStock: product.minStock === null ? '' : String(product.minStock),
    status: product.status,
    initialPrice: '',
    priceStartDate: todayKey,
  }
}

export interface FormRules {
  mode: 'create' | 'edit'
  /** Người dùng được đặt mức tồn tối thiểu (ADMIN theo BR-22). */
  canEditMinStock: boolean
  /** Người dùng được đặt giá (ADMIN theo ma trận phân quyền). Chỉ có nghĩa khi tạo mới. */
  canSetPrice: boolean
  todayKey: string
}

const CODE_PATTERN = /^[A-Za-z0-9._-]+$/
const MAX_MIN_STOCK = 1_000_000

/**
 * Kiểm tra phía giao diện để báo lỗi sớm dưới từng ô; backend vẫn kiểm tra lại và kiểm tra mã trùng.
 * Quy tắc định dạng mã (chữ, số, `.`, `_`, `-`) là ràng buộc giao diện, chưa có trong Business rules.
 */
export function validateProductForm(values: ProductFormValues, rules: FormRules): ProductFieldErrors {
  const errors: ProductFieldErrors = {}
  const code = values.code.trim()
  if (!code) errors.code = 'Nhập mã sản phẩm.'
  else if (code.length > 30) errors.code = 'Mã tối đa 30 ký tự.'
  else if (!CODE_PATTERN.test(code)) errors.code = 'Mã chỉ gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang (không dấu cách).'

  const name = values.name.trim()
  if (!name) errors.name = 'Nhập tên sản phẩm.'
  else if (name.length > 120) errors.name = 'Tên tối đa 120 ký tự.'

  if (!values.categoryId) errors.categoryId = 'Chọn loại hàng (BR-01).'
  if (!values.brandId) errors.brandId = 'Chọn thương hiệu (BR-01).'

  const unit = values.unit.trim()
  if (!unit) errors.unit = 'Nhập đơn vị tính.'
  else if (unit.length > 20) errors.unit = 'Đơn vị tối đa 20 ký tự.'

  if (values.description.length > 500) errors.description = 'Mô tả tối đa 500 ký tự.'

  if (rules.canEditMinStock && values.minStock.trim() !== '') {
    const n = Number(values.minStock)
    if (!Number.isInteger(n) || n < 0 || n > MAX_MIN_STOCK) errors.minStock = 'Nhập số nguyên từ 0 trở lên, hoặc để trống để dùng mặc định theo loại.'
  }

  if (rules.mode === 'create' && rules.canSetPrice && values.initialPrice.trim() !== '') {
    const price = Number(values.initialPrice)
    if (!Number.isInteger(price) || price <= 0) errors.initialPrice = 'Giá là số nguyên VND lớn hơn 0.'
    else if (price > MAX_PRICE) errors.initialPrice = 'Giá vượt mức cho phép.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.priceStartDate)) errors.priceStartDate = 'Chọn ngày bắt đầu áp dụng.'
    else if (values.priceStartDate < rules.todayKey) errors.priceStartDate = 'Ngày bắt đầu không được ở quá khứ.'
  }
  return errors
}

export function formToUpdateInput(values: ProductFormValues, rules: Pick<FormRules, 'canEditMinStock'>): UpdateProductInput {
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    categoryId: values.categoryId,
    brandId: values.brandId,
    description: values.description.trim(),
    imageUrl: values.imageUrl.trim() || null,
    unit: values.unit.trim(),
    hasContainer: values.hasContainer,
    status: values.status,
    // Người không có quyền không gửi trường này: backend giữ nguyên giá trị hiện có.
    ...(rules.canEditMinStock ? { minStock: values.minStock.trim() === '' ? null : Number(values.minStock) } : {}),
  }
}

export function formToCreateInput(values: ProductFormValues, rules: Pick<FormRules, 'canEditMinStock' | 'canSetPrice'>): CreateProductInput {
  const hasPrice = rules.canSetPrice && values.initialPrice.trim() !== ''
  return {
    ...formToUpdateInput(values, rules),
    ...(hasPrice ? { initialPrice: { price: Number(values.initialPrice), validFrom: values.priceStartDate } } : {}),
  }
}

export function isFormDirty(current: ProductFormValues, baseline: ProductFormValues): boolean {
  return (Object.keys(current) as Array<keyof ProductFormValues>).some((key) => current[key] !== baseline[key])
}
