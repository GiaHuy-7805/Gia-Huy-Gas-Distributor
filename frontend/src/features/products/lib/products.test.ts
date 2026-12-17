import { describe, expect, it } from 'vitest'
import { getPageWindow } from '../../../shared/components/Pagination'
import type { AuthUser } from '../../auth/types'
import type { PriceEntry, ProductSummary } from '../types'
import { describePriceHistory, getCurrentPrice, getNextPrice, validateNewPrice } from './priceHistory'
import {
  emptyProductForm, formToCreateInput, formToUpdateInput, isFormDirty, validateProductForm, type FormRules,
} from './productForm'
import { canDeleteProduct, getProductCapabilities } from './productPermissions'
import { DEFAULT_PRODUCT_QUERY, hasActiveFilters, parseProductQuery, queryProducts, toProductSearchParams } from './productQuery'

const TODAY = '2026-12-10'
const entry = (id: string, validFrom: string, price: number): PriceEntry => ({ id, price, validFrom, createdAt: '', createdBy: 'ADMIN', note: '' })

describe('Lịch sử giá (BR-25)', () => {
  const history = [entry('a', '2026-01-01', 430_000), entry('b', '2026-10-01', 450_000), entry('c', '2026-12-20', 470_000)]

  it('giá hiện tại là mức bắt đầu muộn nhất mà không ở tương lai', () => {
    expect(getCurrentPrice(history, TODAY)?.price).toBe(450_000)
    expect(getNextPrice(history, TODAY)).toMatchObject({ price: 470_000, validFrom: '2026-12-20' })
  })
  it('mức có ngày bắt đầu đúng hôm nay đã có hiệu lực', () => {
    expect(getCurrentPrice([entry('x', TODAY, 500_000)], TODAY)?.price).toBe(500_000)
  })
  it('chưa có mức nào hiệu lực thì chưa có giá hiện tại', () => {
    expect(getCurrentPrice([entry('x', '2027-01-01', 1)], TODAY)).toBeNull()
    expect(getCurrentPrice([], TODAY)).toBeNull()
  })
  it('gắn trạng thái và xếp mới nhất trước; giá cũ vẫn còn trong lịch sử', () => {
    const view = describePriceHistory(history, TODAY)
    expect(view.map((v) => [v.id, v.state])).toEqual([['c', 'SCHEDULED'], ['b', 'CURRENT'], ['a', 'EXPIRED']])
    expect(view).toHaveLength(history.length)
  })
  it('kiểm tra giá mới: không quá khứ, không trùng ngày, giá nguyên dương', () => {
    expect(validateNewPrice({ price: 480_000, validFrom: '2026-12-25' }, history, TODAY)).toEqual({})
    expect(validateNewPrice({ price: 480_000, validFrom: TODAY }, history, TODAY)).toEqual({})
    expect(validateNewPrice({ price: 480_000, validFrom: '2026-12-09' }, history, TODAY).validFrom).toMatch(/quá khứ/)
    expect(validateNewPrice({ price: 480_000, validFrom: '2026-12-20' }, history, TODAY).validFrom).toMatch(/Đã có/)
    expect(validateNewPrice({ price: 0, validFrom: TODAY }, history, TODAY).price).toBeTruthy()
    expect(validateNewPrice({ price: 1.5, validFrom: TODAY }, history, TODAY).price).toBeTruthy()
    expect(validateNewPrice({ price: 480_000, validFrom: '' }, history, TODAY).validFrom).toBeTruthy()
  })
})

const product = (over: Partial<ProductSummary> & Pick<ProductSummary, 'id' | 'code' | 'name'>): ProductSummary => ({
  categoryId: 'c-gas', categoryName: 'Gas lớn', brandId: 'b-sm', brandName: 'Sao Mai', unit: 'bình', hasContainer: true,
  status: 'DANG_KINH_DOANH', currentPrice: 450_000, nextPrice: null, minStock: null, effectiveMinStock: 10, ...over,
})
const items: ProductSummary[] = [
  product({ id: '1', code: 'GAS12-SM', name: 'Gas Sao Mai 12kg' }),
  product({ id: '2', code: 'GAS12-PM', name: 'Gas Phú Mỹ 12kg', brandId: 'b-pm', brandName: 'Phú Mỹ', currentPrice: 460_000 }),
  product({ id: '3', code: 'GAO-ST25', name: 'Gạo ST25 túi 5kg', categoryId: 'c-gao', categoryName: 'Gạo', brandId: 'b-dt', brandName: 'Đồng Tháp', unit: 'túi', hasContainer: false, currentPrice: 135_000, effectiveMinStock: 15 }),
  product({ id: '4', code: 'NUOC-5L', name: 'Nước tinh khiết chai 5L', categoryId: 'c-nuoc', categoryName: 'Nước', brandId: 'b-lv', brandName: 'La Vie', hasContainer: false, status: 'NGUNG_KINH_DOANH', currentPrice: null, effectiveMinStock: null }),
]

describe('Danh sách: lọc, sắp xếp, phân trang', () => {
  const q = (over: Partial<typeof DEFAULT_PRODUCT_QUERY>) => queryProducts(items, { ...DEFAULT_PRODUCT_QUERY, ...over })

  it('tìm theo mã hoặc tên, không phân biệt hoa thường và dấu', () => {
    expect(q({ q: 'phu my' }).items.map((i) => i.id)).toEqual(['2'])
    expect(q({ q: 'gao-st' }).items.map((i) => i.id)).toEqual(['3'])
    expect(q({ q: 'GAS12' }).total).toBe(2)
  })
  it('lọc loại, thương hiệu, có vỏ, trạng thái và kết hợp', () => {
    expect(q({ categoryId: 'c-gao' }).total).toBe(1)
    expect(q({ brandId: 'b-pm' }).total).toBe(1)
    expect(q({ container: 'YES' }).total).toBe(2)
    expect(q({ container: 'NO' }).total).toBe(2)
    expect(q({ status: 'NGUNG_KINH_DOANH' }).items[0]?.id).toBe('4')
    expect(q({ container: 'NO', status: 'DANG_KINH_DOANH' }).items.map((i) => i.id)).toEqual(['3'])
  })
  it('sắp xếp tăng/giảm; giá chưa có luôn xếp cuối', () => {
    expect(q({ sort: 'price', dir: 'asc' }).items.map((i) => i.id)).toEqual(['3', '1', '2', '4'])
    expect(q({ sort: 'price', dir: 'desc' }).items.map((i) => i.id)).toEqual(['2', '1', '3', '4'])
    expect(q({ sort: 'name', dir: 'desc' }).items[0]?.id).toBe('4')
  })
  it('phân trang và giới hạn trang hợp lệ', () => {
    const r = q({ pageSize: 3, page: 2 })
    expect(r).toMatchObject({ total: 4, page: 2, pageSize: 3 })
    expect(r.items).toHaveLength(1)
    expect(q({ pageSize: 3, page: 99 }).page).toBe(2)
    expect(q({ q: 'khong co', page: 5 })).toMatchObject({ total: 0, page: 1 })
  })
  it('URL ↔ bộ lọc: bỏ giá trị mặc định, giá trị lạ về mặc định', () => {
    const query = { ...DEFAULT_PRODUCT_QUERY, q: 'gas', container: 'YES' as const, sort: 'price' as const, dir: 'desc' as const, page: 2 }
    expect(toProductSearchParams(query).toString()).toBe('q=gas&container=yes&sort=price&dir=desc&page=2')
    expect(parseProductQuery(toProductSearchParams(query))).toEqual(query)
    expect(parseProductQuery(new URLSearchParams('sort=hack&size=7&page=-3&status=X&container=zzz'))).toEqual(DEFAULT_PRODUCT_QUERY)
    expect(hasActiveFilters(DEFAULT_PRODUCT_QUERY)).toBe(false)
    expect(hasActiveFilters({ ...DEFAULT_PRODUCT_QUERY, status: 'NGUNG_KINH_DOANH' })).toBe(true)
  })
  it('cửa sổ số trang có dấu …', () => {
    expect(getPageWindow(1, 3)).toEqual([1, 2, 3])
    expect(getPageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10])
  })
})

describe('Biểu mẫu sản phẩm', () => {
  const rules: FormRules = { mode: 'create', canEditMinStock: true, canSetPrice: true, todayKey: TODAY }
  const valid = { ...emptyProductForm(TODAY), code: 'GAS12-SM', name: 'Gas Sao Mai 12kg', categoryId: 'c-gas', brandId: 'b-sm', unit: 'bình', hasContainer: true }

  it('hợp lệ thì không có lỗi; thiếu trường bắt buộc báo từng ô', () => {
    expect(validateProductForm(valid, rules)).toEqual({})
    const errors = validateProductForm(emptyProductForm(TODAY), rules)
    expect(Object.keys(errors).sort()).toEqual(['brandId', 'categoryId', 'code', 'name', 'unit'])
  })
  it('mã sai định dạng và quá dài', () => {
    expect(validateProductForm({ ...valid, code: 'GAS 12' }, rules).code).toMatch(/không dấu cách/)
    expect(validateProductForm({ ...valid, code: 'A'.repeat(31) }, rules).code).toMatch(/30/)
  })
  it('tồn tối thiểu: rỗng được (dùng mặc định), âm hoặc lẻ thì lỗi; người không có quyền không bị kiểm tra', () => {
    expect(validateProductForm({ ...valid, minStock: '' }, rules)).toEqual({})
    expect(validateProductForm({ ...valid, minStock: '-1' }, rules).minStock).toBeTruthy()
    expect(validateProductForm({ ...valid, minStock: '2.5' }, rules).minStock).toBeTruthy()
    expect(validateProductForm({ ...valid, minStock: 'abc' }, { ...rules, canEditMinStock: false })).toEqual({})
  })
  it('giá khởi tạo chỉ kiểm tra khi ADMIN tạo mới và đã nhập', () => {
    expect(validateProductForm({ ...valid, initialPrice: '450000' }, rules)).toEqual({})
    expect(validateProductForm({ ...valid, initialPrice: '0' }, rules).initialPrice).toBeTruthy()
    expect(validateProductForm({ ...valid, initialPrice: '450000', priceStartDate: '2026-12-01' }, rules).priceStartDate).toMatch(/quá khứ/)
    expect(validateProductForm({ ...valid, initialPrice: '-5' }, { ...rules, canSetPrice: false })).toEqual({})
    expect(validateProductForm({ ...valid, initialPrice: '-5' }, { ...rules, mode: 'edit' })).toEqual({})
  })
  it('input gửi backend: cập nhật KHÔNG chứa giá; người không có quyền không gửi tồn tối thiểu/giá', () => {
    const update = formToUpdateInput({ ...valid, minStock: '12', initialPrice: '999' }, { canEditMinStock: true })
    expect(update).toMatchObject({ code: 'GAS12-SM', minStock: 12 })
    expect(JSON.stringify(update)).not.toMatch(/price|Price/)
    expect(formToUpdateInput({ ...valid, minStock: '12' }, { canEditMinStock: false })).not.toHaveProperty('minStock')
    expect(formToUpdateInput({ ...valid, minStock: '' }, { canEditMinStock: true }).minStock).toBeNull()

    expect(formToCreateInput({ ...valid, initialPrice: '450000' }, { canEditMinStock: true, canSetPrice: true }).initialPrice).toEqual({ price: 450_000, validFrom: TODAY })
    expect(formToCreateInput({ ...valid, initialPrice: '450000' }, { canEditMinStock: false, canSetPrice: false })).not.toHaveProperty('initialPrice')
  })
  it('phát hiện thay đổi chưa lưu', () => {
    expect(isFormDirty(valid, valid)).toBe(false)
    expect(isFormDirty({ ...valid, name: 'Khác' }, valid)).toBe(true)
  })
})

describe('Phân quyền sản phẩm', () => {
  it('theo vai trò xem thử (chưa đăng nhập)', () => {
    expect(getProductCapabilities(null, 'ADMIN')).toEqual({ canView: true, canEdit: true, canEditPrice: true, canEditMinStock: true, canDelete: true })
    expect(getProductCapabilities(null, 'MANAGER')).toEqual({ canView: true, canEdit: true, canEditPrice: false, canEditMinStock: false, canDelete: false })
    expect(getProductCapabilities(null, 'STAFF')).toEqual({ canView: true, canEdit: false, canEditPrice: false, canEditMinStock: false, canDelete: false })
    expect(getProductCapabilities(null, 'SHIPPER').canView).toBe(false)
    expect(getProductCapabilities(null, null).canView).toBe(false)
  })
  it('theo mã quyền backend khi đã đăng nhập (seed: MANAGER có CATALOG_WRITE, không có PRICE_WRITE)', () => {
    const manager: AuthUser = { id: '1', username: 'm', fullName: 'M', roles: ['MANAGER'], mustChangePassword: false, permissions: ['CATALOG_READ', 'CATALOG_WRITE', 'PRICE_READ'] }
    expect(getProductCapabilities(manager, 'MANAGER')).toEqual({ canView: true, canEdit: true, canEditPrice: false, canEditMinStock: false, canDelete: false })
    const admin: AuthUser = { ...manager, roles: ['ADMIN'], permissions: ['CATALOG_READ', 'CATALOG_WRITE', 'PRICE_WRITE', 'SETTING_WRITE'] }
    expect(getProductCapabilities(admin, 'ADMIN').canEditPrice).toBe(true)
    expect(getProductCapabilities(admin, 'ADMIN').canDelete).toBe(true)
  })
  it('chỉ xóa được khi có quyền VÀ chưa có giao dịch', () => {
    const admin = getProductCapabilities(null, 'ADMIN')
    expect(canDeleteProduct(admin, false)).toBe(true)
    expect(canDeleteProduct(admin, true)).toBe(false)
    expect(canDeleteProduct(getProductCapabilities(null, 'MANAGER'), false)).toBe(false)
  })
})
