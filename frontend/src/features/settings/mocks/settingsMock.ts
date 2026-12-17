import { ApiError } from '../../../shared/api/ApiError'
import { cloneData, simulateLatency } from '../../../shared/api/mockTools'
import { todayIsoDate } from '../../../shared/utils/format'
import type {
  CatalogsPayload,
  EditableCatalogs,
  PriceHistory,
  PriceVersion,
  ProductPriceRow,
  SchedulePriceInput,
  StaffSummary,
  StoreProfile,
  SystemParameters,
} from '../types'
import { getOrderStore } from '../../orders/mocks/orderStore'
import type { ShellPricing } from '../../orders/types'
import { classifyPriceVersions } from '../utils'
import type { SettingsService } from '../services/settingsService'

/**
 * DỮ LIỆU DEMO cho bản xem trước (VITE_USE_MOCK=true). Tên, giá, số điện thoại... đều là giả định,
 * KHÔNG phải số liệu thật của Gas Gia Huy. Trạng thái nằm trong bộ nhớ: tải lại trang là về ban đầu,
 * và không có nhật ký nào được ghi.
 */
const ADMIN_NAME = 'Gia Huy (demo)'

let store: StoreProfile = {
  name: 'Đại lý Gas Gia Huy',
  address: '123 Đường Số 1, Phường Demo, Thành phố Demo',
  phone: '0901 234 567',
  taxCode: '',
  invoiceFooter: 'Cảm ơn quý khách. Hẹn gặp lại!',
  paperSize: 'K80',
}

interface MockProduct {
  productId: string
  productName: string
  categoryName: string
  brandName: string
  hasContainer: boolean
  versions: PriceVersion[]
}

const version = (id: string, price: number, effectiveFrom: string, note?: string): PriceVersion => ({
  id,
  price,
  effectiveFrom,
  createdBy: ADMIN_NAME,
  createdAt: `${effectiveFrom}T01:00:00.000Z`,
  note,
})

let products: MockProduct[] = [
  {
    productId: 'p-gas-lon-a', productName: 'Gas lớn (demo)', categoryName: 'Gas lớn', brandName: 'Hãng A', hasContainer: true,
    versions: [version('v1', 430000, '2026-01-01'), version('v2', 450000, '2026-07-01', 'Giá nhập tăng'), version('v3', 465000, '2026-11-01'), version('v4', 480000, '2027-01-01', 'Dự kiến theo đợt tăng đầu năm')],
  },
  {
    productId: 'p-gas-nho-b', productName: 'Gas nhỏ (demo)', categoryName: 'Gas nhỏ', brandName: 'Hãng B', hasContainer: true,
    versions: [version('v1', 195000, '2026-01-01'), version('v2', 210000, '2026-07-01')],
  },
  {
    productId: 'p-gao', productName: 'Gạo thơm 10 kg (demo)', categoryName: 'Gạo', brandName: 'Hãng C', hasContainer: false,
    versions: [version('v1', 185000, '2026-03-01')],
  },
  {
    productId: 'p-nuoc', productName: 'Nước đóng bình 20 L (demo)', categoryName: 'Nước', brandName: 'Hãng D', hasContainer: false,
    versions: [version('v1', 30000, '2026-01-01')],
  },
]

const staff: StaffSummary[] = [
  { id: 's1', fullName: 'Gia Huy (demo)', role: 'ADMIN', username: 'admin', status: 'DANG_LAM', joinedOn: '2024-01-01', leftOn: null },
  { id: 's2', fullName: 'Lê Thị C', role: 'MANAGER', username: 'ltc', status: 'DANG_LAM', joinedOn: '2025-01-10', leftOn: null },
  { id: 's3', fullName: 'Nguyễn Văn A', role: 'STAFF', username: 'nva', status: 'DANG_LAM', joinedOn: '2026-03-01', leftOn: null },
  { id: 's4', fullName: 'Hoàng Thị E', role: 'STAFF', username: 'hte', status: 'DANG_LAM', joinedOn: '2026-06-20', leftOn: null },
  { id: 's5', fullName: 'Trần Văn B', role: 'SHIPPER', username: 'tvb', status: 'DANG_LAM', joinedOn: '2026-05-15', leftOn: null },
  { id: 's6', fullName: 'Vũ Minh G', role: 'SHIPPER', username: 'vmg', status: 'DANG_LAM', joinedOn: '2026-08-03', leftOn: null },
  { id: 's7', fullName: 'Phạm Văn D', role: 'SHIPPER', username: 'pvd', status: 'DA_NGHI', joinedOn: '2025-02-02', leftOn: '2026-09-30' },
  { id: 's8', fullName: 'Đỗ Thị H', role: 'STAFF', username: 'dth', status: 'DA_NGHI', joinedOn: '2025-04-12', leftOn: '2026-05-31' },
]

/**
 * Giá vỏ (8 ô) KHÔNG lưu ở đây: nguồn duy nhất là `getOrderStore().config.shellPricing`, nên đổi giá ở Cài đặt
 * có hiệu lực ngay cho đơn nháp mới và cho thao tác thu vỏ mới trong Danh sách đơn.
 */
let parameters: Omit<SystemParameters, 'shellPricing'> = {
  defaultDebtLimit: 2000000,
  defaultDebtCycleDays: 30,
  debtReminderDays: 2,
  minStockByCategory: [
    { categoryId: 'c-gas-lon', categoryName: 'Gas lớn', minQuantity: 20 },
    { categoryId: 'c-gas-nho', categoryName: 'Gas nhỏ', minQuantity: 15 },
    { categoryId: 'c-gao', categoryName: 'Gạo', minQuantity: 10 },
    { categoryId: 'c-nuoc', categoryName: 'Nước', minQuantity: 10 },
  ],
}

let editableCatalogs: EditableCatalogs = {
  paymentMethods: [
    { id: 'pm-1', name: 'Tiền mặt', active: true },
    { id: 'pm-2', name: 'Chuyển khoản', active: true },
  ],
  customerGroups: [
    { code: 'LE', description: 'Hộ gia đình, ở riêng. Dùng giá mặc định, thu nợ theo kỳ.' },
    { code: 'QUAN', description: 'Quán ăn, nấu bán, mua nhiều. Có thể có giá thỏa thuận, thu nợ theo từng đơn.' },
  ],
}

let nextPaymentId = 3
let nextVersionId = 100

function toRow(product: MockProduct): ProductPriceRow {
  const classified = classifyPriceVersions(product.versions, todayIsoDate())
  const current = classified.find((item) => item.status === 'CURRENT')
  const upcoming = classified.filter((item) => item.status === 'SCHEDULED').at(-1)
  return {
    productId: product.productId,
    productName: product.productName,
    categoryName: product.categoryName,
    brandName: product.brandName,
    hasContainer: product.hasContainer,
    currentPrice: current?.price ?? 0,
    currentEffectiveFrom: current?.effectiveFrom ?? '',
    nextPrice: upcoming ? { price: upcoming.price, effectiveFrom: upcoming.effectiveFrom } : null,
  }
}

function validationError(fieldErrors: Record<string, string>, message: string): ApiError {
  return new ApiError({ status: 400, code: 'VALIDATION_ERROR', message, fieldErrors })
}

function catalogsPayload(): CatalogsPayload {
  return {
    editable: cloneData(editableCatalogs),
    readonly: {
      productCategories: parameters.minStockByCategory.map((rule) => rule.categoryName),
      containerStatuses: [
        { code: 'CHUA_THU_HOI', name: 'Chưa thu hồi' },
        { code: 'DA_THU_HOI', name: 'Đã thu hồi' },
      ],
    },
  }
}

/** Bản nhập dở (cho phép `null`) → bản đầy đủ; thiếu ô nào thì báo lỗi theo từng ô như backend sẽ làm. */
function toShellPricing(draft: SystemParameters['shellPricing']): ShellPricing {
  const missing: Record<string, string> = {}
  const need = (key: string, value: number | null): number => {
    if (value === null) missing[key] = 'Nhập giá vỏ.'
    return value ?? 0
  }
  const sizes = ['NHO', 'LON'] as const
  const conditions = ['CUNG_HANG_MOI', 'CUNG_HANG_CU', 'KHAC_HANG'] as const
  const result: ShellPricing = {
    salePrice: { NHO: need('shell:sale:NHO', draft.salePrice.NHO), LON: need('shell:sale:LON', draft.salePrice.LON) },
    buyback: {
      CUNG_HANG_MOI: { NHO: 0, LON: 0 },
      CUNG_HANG_CU: { NHO: 0, LON: 0 },
      KHAC_HANG: { NHO: 0, LON: 0 },
    },
  }
  for (const condition of conditions) {
    for (const size of sizes) result.buyback[condition][size] = need(`shell:buyback:${condition}:${size}`, draft.buyback[condition][size])
  }
  if (Object.keys(missing).length > 0) throw validationError(missing, 'Bảng giá vỏ chưa đủ 8 ô.')
  return result
}

function currentParameters(): SystemParameters {
  return { ...cloneData(parameters), shellPricing: cloneData(getOrderStore().config.shellPricing) }
}

export function createMockSettingsService(): SettingsService {
  return {
    async getStoreProfile() {
      await simulateLatency()
      return cloneData(store)
    },
    async saveStoreProfile(profile) {
      await simulateLatency()
      store = cloneData(profile)
      return cloneData(store)
    },

    async listProductPrices() {
      await simulateLatency()
      return products.map(toRow)
    },
    async getPriceHistory(productId): Promise<PriceHistory> {
      await simulateLatency(250)
      const product = products.find((item) => item.productId === productId)
      if (!product) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Không tìm thấy sản phẩm.' })
      return { productName: product.productName, versions: cloneData(product.versions) }
    },
    async schedulePrice(productId, input: SchedulePriceInput) {
      await simulateLatency()
      const product = products.find((item) => item.productId === productId)
      if (!product) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Không tìm thấy sản phẩm.' })
      if (product.versions.some((item) => item.effectiveFrom === input.effectiveFrom)) {
        throw validationError({ effectiveFrom: 'Đã có mức giá áp dụng từ ngày này. Chọn ngày khác.' }, 'Trùng ngày áp dụng.')
      }
      // Thêm phiên bản mới, tuyệt đối không ghi đè phiên bản cũ (BR-25).
      const created: PriceVersion = {
        id: `v${nextVersionId++}`,
        price: input.price,
        effectiveFrom: input.effectiveFrom,
        createdBy: ADMIN_NAME,
        createdAt: new Date().toISOString(),
        note: input.note.trim() || undefined,
      }
      product.versions = [...product.versions, created]
      return toRow(product)
    },

    async listStaff() {
      await simulateLatency()
      return cloneData(staff)
    },

    async getSystemParameters() {
      await simulateLatency()
      return currentParameters()
    },
    async saveSystemParameters(next) {
      await simulateLatency()
      const shellPricing = toShellPricing(next.shellPricing)
      const { shellPricing: _ignored, ...rest } = next
      parameters = cloneData(rest)
      const orderStore = getOrderStore()
      orderStore.config = { ...orderStore.config, shellPricing }
      return currentParameters()
    },

    async getCatalogs() {
      await simulateLatency()
      return catalogsPayload()
    },
    async saveCatalogs(next) {
      await simulateLatency()
      // Dòng mới (id `new-*`) được cấp id thật như backend sẽ làm.
      editableCatalogs = {
        paymentMethods: next.paymentMethods.map((method) => ({
          id: method.id.startsWith('new-') ? `pm-${nextPaymentId++}` : method.id,
          name: method.name.trim(),
          active: method.active,
        })),
        customerGroups: cloneData(next.customerGroups),
      }
      return catalogsPayload()
    },
  }
}