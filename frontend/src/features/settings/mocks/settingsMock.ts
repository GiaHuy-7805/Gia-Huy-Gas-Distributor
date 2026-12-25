import { ApiError } from '../../../shared/api/ApiError'
import { cloneData, simulateLatency } from '../../../shared/api/mockTools'
import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { DEMO_CATEGORIES, buildRealisticProducts } from '../../../shared/mocks/realisticDemoData'
import { shiftDateKey, todayIsoDate } from '../../../shared/utils/format'
import type {
  CatalogsPayload,
  EditableCatalogs,
  PriceHistory,
  PriceVersion,
  ProductPriceRow,
  SchedulePriceInput,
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
const ADMIN_NAME = 'Gia Huy'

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

let products: MockProduct[] = SEED_SAMPLE_DATA
  ? [
      {
        productId: 'p-gas-lon-a', productName: 'Gas bình lớn', categoryName: 'Gas lớn', brandName: 'Hãng A', hasContainer: true,
        versions: [version('v1', 430000, '2026-01-01'), version('v2', 450000, '2026-07-01', 'Giá nhập tăng'), version('v3', 465000, '2026-11-01'), version('v4', 480000, '2027-01-01', 'Dự kiến theo đợt tăng đầu năm')],
      },
      {
        productId: 'p-gas-nho-b', productName: 'Gas bình nhỏ', categoryName: 'Gas nhỏ', brandName: 'Hãng B', hasContainer: true,
        versions: [version('v1', 195000, '2026-01-01'), version('v2', 210000, '2026-07-01')],
      },
      {
        productId: 'p-gao', productName: 'Gạo thơm 10 kg', categoryName: 'Gạo', brandName: 'Hãng C', hasContainer: false,
        versions: [version('v1', 185000, '2026-03-01')],
      },
      {
        productId: 'p-nuoc', productName: 'Nước đóng bình 20 L', categoryName: 'Nước', brandName: 'Hãng D', hasContainer: false,
        versions: [version('v1', 30000, '2026-01-01')],
      },
    ]
  : (() => {
      const today = todayIsoDate()
      const prevDate = shiftDateKey(today, -95)
      const curDate = shiftDateKey(today, -20)
      return buildRealisticProducts().map((p) => ({
        productId: p.id,
        productName: p.name,
        categoryName: DEMO_CATEGORIES.find((c) => c.id === p.categoryId)?.name ?? p.category,
        brandName: p.brand,
        hasContainer: p.hasContainer,
        versions: [
          ...(p.oldPrice ? [version(`${p.id}-v1`, p.oldPrice, prevDate, 'Giá niêm yết kỳ trước')] : []),
          version(`${p.id}-v2`, p.defaultPrice, curDate, 'Giá bán lẻ hiện hành'),
        ],
      }))
    })()

/**
 * Thông tin cửa hàng, giá vỏ (8 ô), hạn mức nợ chung và ngày nhắc nợ đọc/ghi từ `getOrderStore()`
 * để Cài đặt, Hóa đơn, Đơn hàng, Công nợ và Thông báo dùng chung một nguồn.
 */
let parameters: Omit<SystemParameters, 'shellPricing' | 'defaultDebtLimit' | 'debtReminderDays'> = {
  defaultDebtCycleDays: 30,
  minStockByCategory: [
    { categoryId: 'c-gas-lon', categoryName: 'Gas lớn', minQuantity: 10 },
    { categoryId: 'c-gas-nho', categoryName: 'Gas nhỏ', minQuantity: 10 },
    { categoryId: 'c-gao', categoryName: 'Gạo', minQuantity: 10 },
    { categoryId: 'c-nuoc', categoryName: 'Nước', minQuantity: 10 },
  ],
}

let editableCatalogs: EditableCatalogs = {
  paymentMethods: [
    { id: 'pm-1', name: 'Tiền mặt', active: true },
    // Chuyển khoản để giai đoạn sau: khóa, không dùng cho thu tiền mới; giữ để đọc dữ liệu cũ.
    { id: 'pm-2', name: 'Chuyển khoản', active: false, locked: true },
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
    },
  }
}

/** Bản nhập dở (cho phép `null`) → bản đầy đủ; thiếu ô nào thì báo lỗi theo từng ô như backend sẽ làm. */
function toShellPricing(draft: SystemParameters['shellPricing']): ShellPricing {
  const missing: Record<string, string> = {}
  const need = (key: string, value: number | null): number => {
    if (value === null) missing[key] = 'Nhập giá vỏ.'
    else if (!Number.isInteger(value) || value < 0) missing[key] = 'Giá vỏ phải là số tiền nguyên không âm.'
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
  if (Object.keys(missing).length > 0) throw validationError(missing, 'Bảng giá vỏ chưa hợp lệ: cần đủ 8 ô, mỗi ô là số tiền nguyên không âm.')
  return result
}

function currentParameters(): SystemParameters {
  const { config } = getOrderStore()
  return {
    ...cloneData(parameters),
    defaultDebtLimit: config.defaultDebtLimit ?? 1_000_000,
    debtReminderDays: config.debtReminderDays ?? 3,
    shellPricing: cloneData(config.shellPricing),
  }
}

export function createMockSettingsService(): SettingsService {
  return {
    async getStoreProfile() {
      await simulateLatency()
      return cloneData(getOrderStore().storeProfile)
    },
    async saveStoreProfile(profile) {
      await simulateLatency()
      getOrderStore().storeProfile = cloneData(profile)
      return cloneData(getOrderStore().storeProfile)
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

    async getSystemParameters() {
      await simulateLatency()
      return currentParameters()
    },
    async saveSystemParameters(next) {
      await simulateLatency()
      const shellPricing = toShellPricing(next.shellPricing)
      const { shellPricing: _ignored, defaultDebtLimit, debtReminderDays, ...rest } = next
      parameters = cloneData(rest)
      const orderStore = getOrderStore()
      orderStore.config = {
        ...orderStore.config,
        shellPricing,
        defaultDebtLimit: defaultDebtLimit ?? 1_000_000,
        debtReminderDays: debtReminderDays ?? 3,
      }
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
          // Hình thức bị khóa (Chuyển khoản) không bao giờ được bật lại ở luồng thu tiền mới.
          active: method.locked ? false : method.active,
          ...(method.locked ? { locked: true } : {}),
        })),
        customerGroups: cloneData(next.customerGroups),
      }
      return catalogsPayload()
    },
  }
}