import { ApiError } from '../../../shared/api/ApiError'
import { addDays, isDateString, vietnamMinutesSinceMidnight, vietnamToday } from '../../../shared/utils/date'
import type { InventoryService } from '../services/inventoryService'
import type {
  AdjustStockInput,
  InventoryItem,
  MovementPage,
  MovementQuery,
  MovementType,
  ReceiveStockInput,
  StockCategory,
  StockMovement,
} from '../types'

/**
 * DỮ LIỆU DEMO. Sản phẩm, thương hiệu, mức tồn tối thiểu, số lượng, mã đơn và tên người thực hiện đều là bịa để dựng giao diện.
 * Mock mô phỏng đúng nguyên tắc BR-03: tồn KHÔNG phải số lưu sẵn mà luôn được cộng dồn từ sổ phát sinh (`ledger`);
 * nhập kho và điều chỉnh chỉ thêm dòng phát sinh mới. Dữ liệu nằm trong bộ nhớ và mất khi tải lại trang.
 * Mã loại phát sinh (NHAP, BAN...) là quy ước tạm, chờ backend xác nhận.
 */

interface DemoProduct {
  productId: string
  name: string
  brand: string
  category: StockCategory
  unit: string
  hasShell: boolean
  minStock: number
  openingFull: number
  openingEmpty: number
  /** Số ngày (tính từ đầu kỳ demo) còn được bổ sung hàng tự động; sau đó tồn cạn dần để minh họa cảnh báo. */
  restockDays: number
}

const PRODUCTS: readonly DemoProduct[] = [
  { productId: 'sp-gas-lon-a', name: 'Gas lớn', brand: 'Thương hiệu A', category: 'GAS_LON', unit: 'bình', hasShell: true, minStock: 8, openingFull: 20, openingEmpty: 6, restockDays: 99 },
  { productId: 'sp-gas-lon-b', name: 'Gas lớn', brand: 'Thương hiệu B', category: 'GAS_LON', unit: 'bình', hasShell: true, minStock: 8, openingFull: 12, openingEmpty: 4, restockDays: 5 },
  { productId: 'sp-gas-nho-a', name: 'Gas nhỏ', brand: 'Thương hiệu A', category: 'GAS_NHO', unit: 'bình', hasShell: true, minStock: 15, openingFull: 30, openingEmpty: 10, restockDays: 99 },
  { productId: 'sp-gas-nho-b', name: 'Gas nhỏ', brand: 'Thương hiệu B', category: 'GAS_NHO', unit: 'bình', hasShell: true, minStock: 10, openingFull: 18, openingEmpty: 5, restockDays: 99 },
  { productId: 'sp-gao-thom', name: 'Gạo thơm', brand: 'Nhà cung cấp X', category: 'GAO', unit: 'bao', hasShell: false, minStock: 20, openingFull: 40, openingEmpty: 0, restockDays: 99 },
  { productId: 'sp-gao-thuong', name: 'Gạo thường', brand: 'Nhà cung cấp X', category: 'GAO', unit: 'bao', hasShell: false, minStock: 20, openingFull: 30, openingEmpty: 0, restockDays: 11 },
  { productId: 'sp-nuoc', name: 'Nước đóng chai', brand: 'Nhãn Y', category: 'NUOC', unit: 'thùng', hasShell: false, minStock: 30, openingFull: 60, openingEmpty: 0, restockDays: 99 },
]

const DEMO_DAYS = 14
const SELLERS = ['Thu Hà', 'Ngọc Trâm'] as const
const MANAGER = 'Minh Tuấn'
const ADMIN = 'Quản trị viên'
const MOCK_ACTOR = 'Bạn (demo)'

type Rng = () => number
function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}
function createRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const between = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1))

function toIso(date: string, minute: number): string {
  const hh = String(Math.floor(minute / 60)).padStart(2, '0')
  const mm = String(minute % 60).padStart(2, '0')
  return `${date}T${hh}:${mm}:00+07:00`
}

interface Balance {
  full: number
  empty: number
}

type NewMovement = Omit<StockMovement, 'id' | 'fullAfter' | 'emptyAfter' | 'productName' | 'unit' | 'hasShell'>

interface Ledger {
  movements: StockMovement[]
  balances: Map<string, Balance>
  nextId: number
}

function findProduct(productId: string): DemoProduct | undefined {
  return PRODUCTS.find((product) => product.productId === productId)
}

/** Ghi một phát sinh vào sổ và cập nhật số dư chạy. Trả `null` nếu làm tồn âm (BR-04) và không ghi gì. */
function append(ledger: Ledger, input: NewMovement): StockMovement | null {
  const product = findProduct(input.productId)
  if (!product) return null
  const balance = ledger.balances.get(input.productId) ?? { full: 0, empty: 0 }
  const full = balance.full + input.fullDelta
  const empty = balance.empty + input.emptyDelta
  if (full < 0 || empty < 0) return null
  ledger.balances.set(input.productId, { full, empty })
  const movement: StockMovement = {
    ...input,
    id: `pk-${String(ledger.nextId).padStart(5, '0')}`,
    productName: `${product.name} · ${product.brand}`,
    unit: product.unit,
    hasShell: product.hasShell,
    fullAfter: full,
    emptyAfter: product.hasShell ? empty : null,
  }
  ledger.nextId += 1
  ledger.movements.push(movement)
  return movement
}

/** Sinh sổ phát sinh 14 ngày gần nhất theo thứ tự thời gian, để số dư chạy luôn đúng và không âm. */
export function generateDemoLedger(now: Date = new Date()): Ledger {
  const today = vietnamToday(now)
  const rng = createRng(hashString(`kho:${today}`))
  const ledger: Ledger = { movements: [], balances: new Map(), nextId: 1 }

  for (let offset = -DEMO_DAYS; offset <= 0; offset += 1) {
    const date = addDays(today, offset)
    const dayIndex = offset + DEMO_DAYS
    const limit = offset === 0 ? vietnamMinutesSinceMidnight(now) : 24 * 60

    if (dayIndex === 0) {
      for (const product of PRODUCTS) {
        append(ledger, {
          occurredAt: toIso(date, 7 * 60), type: 'DIEU_CHINH', productId: product.productId,
          fullDelta: product.openingFull, emptyDelta: product.hasShell ? product.openingEmpty : 0,
          actorName: ADMIN, orderCode: null, reference: null, documentDate: null, note: 'Số dư đầu kỳ (dữ liệu demo)',
        })
      }
    }

    type Event = { minute: number; run: (minute: number) => void }
    const events: Event[] = []
    const sales: StockMovement[] = []
    const cancelled = new Set<string>()
    let orderSeq = 0

    for (const product of PRODUCTS) {
      if (dayIndex > 0 && dayIndex <= product.restockDays && rng() < 0.7) {
        events.push({
          minute: 8 * 60 + between(rng, 0, 30),
          run: (minute) => {
            const balance = ledger.balances.get(product.productId) ?? { full: 0, empty: 0 }
            if (balance.full >= product.minStock) return
            const quantity = product.minStock * 2 - balance.full + between(rng, 0, 5)
            append(ledger, {
              occurredAt: toIso(date, minute), type: 'NHAP', productId: product.productId, fullDelta: quantity, emptyDelta: 0,
              actorName: MANAGER, orderCode: null, reference: `PN-${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}`,
              documentDate: date, note: 'Nhập hàng (dữ liệu demo)',
            })
          },
        })
      }
      const saleCount = product.hasShell ? between(rng, 2, 5) : between(rng, 1, 3)
      for (let i = 0; i < saleCount; i += 1) {
        const quantity = product.hasShell ? (rng() < 0.85 ? 1 : 2) : between(rng, 1, 4)
        // V1/V4 thu vỏ rỗng về kho; V2/V3 không có vỏ về (khách mượn hoặc giữ vỏ đã cọc).
        const returnsShell = product.hasShell && rng() < 0.8
        events.push({
          minute: between(rng, 6 * 60 + 30, 18 * 60 + 45),
          run: (minute) => {
            orderSeq += 1
            const sale = append(ledger, {
              occurredAt: toIso(date, minute), type: 'BAN', productId: product.productId, fullDelta: -quantity,
              emptyDelta: returnsShell ? quantity : 0, actorName: SELLERS[orderSeq % SELLERS.length] ?? SELLERS[0],
              orderCode: `DH-${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}-${String(orderSeq).padStart(3, '0')}`,
              reference: null, documentDate: null, note: null,
            })
            if (sale) sales.push(sale)
            else orderSeq -= 1
          },
        })
      }
      if (product.hasShell) {
        for (let i = 0; i < between(rng, 0, 2); i += 1) {
          events.push({
            minute: between(rng, 7 * 60, 18 * 60),
            run: (minute) => {
              append(ledger, {
                occurredAt: toIso(date, minute), type: 'THU_HOI_VO', productId: product.productId, fullDelta: 0, emptyDelta: 1,
                actorName: SELLERS[0], orderCode: null, reference: null, documentDate: null, note: 'Khách trả vỏ đã mượn',
              })
            },
          })
        }
      }
    }
    if (rng() < 0.2) {
      events.push({
        minute: between(rng, 9 * 60, 17 * 60),
        run: (minute) => {
          const sale = sales.find((item) => !cancelled.has(item.id) && item.occurredAt > toIso(date, minute - 90))
          if (!sale) return
          const inverse = append(ledger, {
            occurredAt: toIso(date, minute), type: 'HUY_DON_HOAN_TON', productId: sale.productId, fullDelta: 0 - sale.fullDelta,
            emptyDelta: 0 - sale.emptyDelta, actorName: MANAGER, orderCode: sale.orderCode, reference: null, documentDate: null,
            note: 'Hủy đơn đã hoàn thành, hoàn lại tồn',
          })
          if (inverse) cancelled.add(sale.id)
        },
      })
    }
    if (dayIndex > 0 && rng() < 0.2) {
      const product = PRODUCTS[between(rng, 0, PRODUCTS.length - 1)]
      if (product) {
        events.push({
          minute: 17 * 60 + 30,
          run: (minute) =>
            void append(ledger, {
              occurredAt: toIso(date, minute), type: 'DIEU_CHINH', productId: product.productId, fullDelta: -1, emptyDelta: 0,
              actorName: ADMIN, orderCode: null, reference: null, documentDate: null, note: 'Kiểm kê phát hiện thiếu 1 đơn vị so với sổ (dữ liệu demo)',
            }),
        })
      }
    }

    events.filter((event) => event.minute <= limit).sort((a, b) => a.minute - b.minute).forEach((event) => event.run(event.minute))
  }
  return ledger
}

let ledgerState: Ledger | null = null
function getLedger(): Ledger {
  if (!ledgerState) ledgerState = generateDemoLedger()
  return ledgerState
}

/** Chỉ dùng cho kiểm thử. */
export function resetMockInventory(now?: Date): void {
  ledgerState = now ? generateDemoLedger(now) : null
}

export function currentItems(ledger: Ledger): InventoryItem[] {
  return PRODUCTS.map((product) => {
    const balance = ledger.balances.get(product.productId) ?? { full: 0, empty: 0 }
    return {
      productId: product.productId, name: product.name, brand: product.brand, category: product.category, unit: product.unit,
      hasShell: product.hasShell, minStock: product.minStock, fullQuantity: balance.full, emptyShells: product.hasShell ? balance.empty : null,
    }
  })
}

export function movementsOf(ledger: Ledger): readonly StockMovement[] {
  return ledger.movements
}

function delay(milliseconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Đã hủy yêu cầu', 'AbortError'))
    const timer = window.setTimeout(resolve, milliseconds)
    signal?.addEventListener('abort', () => { window.clearTimeout(timer); reject(new DOMException('Đã hủy yêu cầu', 'AbortError')) }, { once: true })
  })
}

const validation = (field: string, message: string) =>
  new ApiError({ status: 400, code: 'VALIDATION_ERROR', message, fieldErrors: { [field]: message } })

function nowIso(now: Date): string {
  return toIso(vietnamToday(now), vietnamMinutesSinceMidnight(now))
}

export function receiveInLedger(ledger: Ledger, input: ReceiveStockInput, now: Date = new Date()): StockMovement[] {
  const today = vietnamToday(now)
  if (!isDateString(input.documentDate) || input.documentDate > today) throw validation('documentDate', 'Ngày nhập không hợp lệ hoặc ở tương lai.')
  if (input.lines.length === 0) throw validation('lines', 'Phiếu nhập cần ít nhất một dòng.')
  const seen = new Set<string>()
  for (const line of input.lines) {
    if (!findProduct(line.productId)) throw validation('lines', 'Sản phẩm không tồn tại.')
    if (seen.has(line.productId)) throw validation('lines', 'Mỗi sản phẩm chỉ xuất hiện một lần trong phiếu.')
    seen.add(line.productId)
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) throw validation('lines', 'Số lượng phải là số nguyên dương.')
  }
  const reference = input.reference.trim() || null
  const note = input.note.trim() || null
  return input.lines.map((line) => {
    const created = append(ledger, {
      occurredAt: nowIso(now), type: 'NHAP', productId: line.productId, fullDelta: line.quantity, emptyDelta: 0,
      actorName: MOCK_ACTOR, orderCode: null, reference, documentDate: input.documentDate, note,
    })
    if (!created) throw validation('lines', 'Không ghi được phát sinh nhập kho.')
    return created
  })
}

export function adjustInLedger(ledger: Ledger, input: AdjustStockInput, now: Date = new Date()): StockMovement {
  const product = findProduct(input.productId)
  if (!product) throw validation('productId', 'Sản phẩm không tồn tại.')
  if (!Number.isInteger(input.delta) || input.delta === 0) throw validation('delta', 'Lượng điều chỉnh phải là số nguyên khác 0.')
  if (input.reason.trim().length < 10) throw validation('reason', 'Bắt buộc nhập lý do điều chỉnh (tối thiểu 10 ký tự).')
  if (input.bucket === 'EMPTY' && !product.hasShell) throw validation('bucket', 'Sản phẩm này không có vỏ.')
  const created = append(ledger, {
    occurredAt: nowIso(now), type: 'DIEU_CHINH', productId: input.productId,
    fullDelta: input.bucket === 'FULL' ? input.delta : 0, emptyDelta: input.bucket === 'EMPTY' ? input.delta : 0,
    actorName: MOCK_ACTOR, orderCode: null, reference: null, documentDate: null, note: input.reason.trim(),
  })
  if (!created) {
    // Mã lỗi do mock đặt tạm; backend sẽ có mã riêng cho vi phạm tồn âm (BR-04).
    throw new ApiError({ status: 409, code: 'STOCK_NEGATIVE', message: 'Tồn kho không được âm. Điều chỉnh bị từ chối.' })
  }
  return created
}

export function queryMovements(ledger: Ledger, query: MovementQuery): MovementPage {
  const matches = ledger.movements.filter((movement) => {
    if (query.productId && movement.productId !== query.productId) return false
    if (query.type && movement.type !== (query.type as MovementType)) return false
    const day = movement.occurredAt.slice(0, 10)
    if (query.fromDate && day < query.fromDate) return false
    if (query.toDate && day > query.toDate) return false
    return true
  })
  const sorted = [...matches].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.id.localeCompare(a.id))
  const pageSize = Math.max(1, query.pageSize)
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const page = Math.min(Math.max(1, query.page), pageCount)
  return { items: sorted.slice((page - 1) * pageSize, page * pageSize), total: sorted.length, page, pageSize }
}

export const mockInventoryService: InventoryService = {
  async getOverview(signal) {
    await delay(300, signal)
    return { items: currentItems(getLedger()) }
  },
  async listMovements(query, signal) {
    await delay(300, signal)
    return queryMovements(getLedger(), query)
  },
  async receiveStock(input) {
    await delay(500)
    return receiveInLedger(getLedger(), input)
  },
  async adjustStock(input) {
    await delay(500)
    return adjustInLedger(getLedger(), input)
  },
}
