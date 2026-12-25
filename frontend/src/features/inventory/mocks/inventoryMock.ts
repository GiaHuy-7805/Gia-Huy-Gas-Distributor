import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { ApiError } from '../../../shared/api/ApiError'
import { isDateString, vietnamMinutesSinceMidnight, vietnamToday } from '../../../shared/utils/date'
import { getOrderStore, type OrderStore } from '../../orders/mocks/orderStore'
import type { InventoryService } from '../services/inventoryService'
import { inventoryItemOf } from '../stockItems'
import type {
  AdjustStockInput,
  InventoryItem,
  MovementPage,
  MovementQuery,
  MovementType,
  ReceiveStockInput,
  StockMovement,
} from '../types'

/**
 * DỮ LIỆU DEMO (chỉ nạp khi `VITE_USE_MOCK=true`). Tồn KHÔNG có kho riêng: tồn bình đầy / số lượng và vỏ rỗng là
 * `stockFull` / `stockEmpty` của sản phẩm trong kho đơn chuẩn (`orders/mocks/orderStore.ts`), cùng giá trị màn Tạo đơn kiểm tra
 * tồn, nên nhập kho hay điều chỉnh ở đây hiện ngay ở Tạo đơn, Dashboard và Báo cáo.
 *
 * Sổ phát sinh (`movements`) chỉ là LỊCH SỬ ghi kèm mỗi lần đổi tồn (BR-03: chỉ thêm, không sửa, không xóa). Mọi thay đổi tồn đi qua
 * `append`, nên tổng các phát sinh luôn bằng tồn hiện tại. Sổ gắn với đúng kho đơn đang dùng: kho được đưa về dữ liệu mẫu thì sổ
 * cũng dựng lại. Dữ liệu nằm trong bộ nhớ, tải lại trang là về dữ liệu mẫu.
 *
 * Tồn chỉ bị trừ khi HOÀN THÀNH đơn (`applyOrderStock`), cùng lúc cộng vỏ rỗng thu về. Đơn mẫu đã hoàn thành sẵn không ghi lùi.
 */

const MOCK_ACTOR = SEED_SAMPLE_DATA ? 'Bạn (demo)' : 'Bạn'
const ADMIN = 'Quản trị viên'

type NewMovement = Omit<StockMovement, 'id' | 'fullAfter' | 'emptyAfter' | 'productName' | 'unit' | 'hasShell'>

interface ProcessedRequest {
  fingerprint: string
  result: readonly StockMovement[]
}

export interface Ledger {
  /** Kho đơn chuẩn mà sổ này ghi xuyên vào. */
  store: OrderStore
  movements: StockMovement[]
  nextId: number
  /** Khóa chống ghi trùng đã xử lý (khóa → nội dung và kết quả lần đầu). */
  processed: Map<string, ProcessedRequest>
}

function toIso(date: string, minute: number): string {
  const hh = String(Math.floor(minute / 60)).padStart(2, '0')
  const mm = String(minute % 60).padStart(2, '0')
  return `${date}T${hh}:${mm}:00+07:00`
}

function nowIso(now: Date): string {
  return toIso(vietnamToday(now), vietnamMinutesSinceMidnight(now))
}

/**
 * Ghi một phát sinh vào sổ VÀ cập nhật tồn trong kho đơn chuẩn trong cùng một bước.
 * Trả `null` (không ghi gì, không đổi tồn) nếu làm tồn âm (BR-04) hoặc sản phẩm không tồn tại.
 */
function append(ledger: Ledger, input: NewMovement): StockMovement | null {
  const product = ledger.store.products.find((item) => item.id === input.productId)
  if (!product) return null
  const full = product.stockFull + input.fullDelta
  const empty = (product.stockEmpty ?? 0) + input.emptyDelta
  if (full < 0 || empty < 0) return null
  product.stockFull = full
  if (product.hasContainer) product.stockEmpty = empty
  const movement: StockMovement = {
    ...input,
    id: `pk-${String(ledger.nextId).padStart(5, '0')}`,
    productName: `${product.name} · ${product.brand}`,
    unit: product.unit,
    hasShell: product.hasContainer,
    fullAfter: full,
    emptyAfter: product.hasContainer ? empty : null,
  }
  ledger.nextId += 1
  ledger.movements.push(movement)
  return movement
}

/** Dựng sổ cho kho đơn hiện tại: mỗi sản phẩm có phát sinh nhập kho / số dư đầu kỳ khớp tồn hiện có. */
export function createLedger(store: OrderStore, now: Date = new Date()): Ledger {
  const ledger: Ledger = { store, movements: [], nextId: 1, processed: new Map() }
  const todayKey = vietnamToday(now)
  const at = toIso(todayKey, 480)
  for (const product of store.products) {
    ledger.movements.push({
      id: `pk-${String(ledger.nextId).padStart(5, '0')}`,
      occurredAt: at,
      type: SEED_SAMPLE_DATA ? 'DIEU_CHINH' : 'NHAP',
      productId: product.id,
      productName: `${product.name} · ${product.brand}`,
      unit: product.unit,
      hasShell: product.hasContainer,
      fullDelta: product.stockFull,
      emptyDelta: product.hasContainer ? (product.stockEmpty ?? 0) : 0,
      fullAfter: product.stockFull,
      emptyAfter: product.hasContainer ? (product.stockEmpty ?? 0) : null,
      actorName: ADMIN,
      orderCode: null,
      reference: SEED_SAMPLE_DATA ? null : `PN-${todayKey.replaceAll('-', '')}-${String(ledger.nextId).padStart(2, '0')}`,
      documentDate: SEED_SAMPLE_DATA ? null : todayKey,
      note: SEED_SAMPLE_DATA ? 'Số dư đầu kỳ (dữ liệu demo)' : `Nhập hàng từ tổng đại lý ${product.brand}`,
    })
    ledger.nextId += 1
  }
  return ledger
}

let ledgerState: Ledger | null = null
function getLedger(): Ledger {
  const store = getOrderStore()
  if (!ledgerState || ledgerState.store !== store) ledgerState = createLedger(store)
  return ledgerState
}

/** Chỉ dùng cho kiểm thử. */
export function resetMockInventory(): void {
  ledgerState = null
}

/** Tồn hiện tại của mọi sản phẩm, đọc trực tiếp từ kho đơn chuẩn. Dashboard và Báo cáo dùng chung hàm này. */
export function getStockItems(): InventoryItem[] {
  return getOrderStore().products.map(inventoryItemOf)
}

export function currentItems(ledger: Ledger): InventoryItem[] {
  return ledger.store.products.map(inventoryItemOf)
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

/**
 * Chống ghi trùng: cùng khóa + cùng nội dung → trả kết quả lần đầu, KHÔNG ghi gì thêm. Cùng khóa mà nội dung khác → từ chối.
 * Kiểm tra TRƯỚC mọi bước kiểm tra khác để thử lại một thao tác đã thành công luôn trả kết quả cũ.
 */
function replayOf(ledger: Ledger, requestId: string | undefined, fingerprint: string): readonly StockMovement[] | null {
  if (!requestId) return null
  const previous = ledger.processed.get(requestId)
  if (!previous) return null
  if (previous.fingerprint !== fingerprint) {
    throw new ApiError({ status: 409, code: 'IDEMPOTENCY_KEY_REUSED', message: 'Khóa chống ghi trùng đã dùng cho một thao tác khác.' })
  }
  return previous.result
}

function remember(ledger: Ledger, requestId: string | undefined, fingerprint: string, result: readonly StockMovement[]): void {
  if (requestId) ledger.processed.set(requestId, { fingerprint, result })
}

export function receiveInLedger(ledger: Ledger, input: ReceiveStockInput, now: Date = new Date()): StockMovement[] {
  const reference = input.reference.trim() || null
  const note = input.note.trim() || null
  const fingerprint = JSON.stringify(['receive', input.documentDate, reference, note, input.lines.map((line) => [line.productId, line.quantity])])
  const replay = replayOf(ledger, input.requestId, fingerprint)
  if (replay) return [...replay]

  const today = vietnamToday(now)
  if (!isDateString(input.documentDate) || input.documentDate > today) throw validation('documentDate', 'Ngày nhập không hợp lệ hoặc ở tương lai.')
  if (input.lines.length === 0) throw validation('lines', 'Phiếu nhập cần ít nhất một dòng.')
  const seen = new Set<string>()
  for (const line of input.lines) {
    if (!ledger.store.products.some((product) => product.id === line.productId)) throw validation('lines', 'Sản phẩm không tồn tại.')
    if (seen.has(line.productId)) throw validation('lines', 'Mỗi sản phẩm chỉ xuất hiện một lần trong phiếu.')
    seen.add(line.productId)
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) throw validation('lines', 'Số lượng phải là số nguyên dương.')
  }
  const created = input.lines.map((line) => {
    const movement = append(ledger, {
      occurredAt: nowIso(now), type: 'NHAP', productId: line.productId, fullDelta: line.quantity, emptyDelta: 0,
      actorName: MOCK_ACTOR, orderCode: null, reference, documentDate: input.documentDate, note,
    })
    if (!movement) throw validation('lines', 'Không ghi được phát sinh nhập kho.')
    return movement
  })
  remember(ledger, input.requestId, fingerprint, created)
  return created
}

export interface OrderStockChange {
  productId: string
  fullDelta: number
  emptyDelta: number
}

/** Ghi tồn khi hoàn thành đơn. Kiểm tra đủ mọi dòng trước rồi mới ghi, nên không bao giờ ghi nửa chừng hay âm. */
export function applyOrderStock(orderCode: string, changes: readonly OrderStockChange[], now: Date = new Date()): void {
  const ledger = getLedger()
  for (const change of changes) {
    const product = ledger.store.products.find((item) => item.id === change.productId)
    if (!product || product.stockFull + change.fullDelta < 0 || (product.stockEmpty ?? 0) + change.emptyDelta < 0) {
      throw new ApiError({ status: 409, code: 'INSUFFICIENT_STOCK', message: `${product?.name ?? 'Sản phẩm'}: không đủ tồn kho để hoàn thành đơn.` })
    }
  }
  for (const change of changes) {
    append(ledger, {
      occurredAt: nowIso(now), type: 'BAN', productId: change.productId, fullDelta: change.fullDelta, emptyDelta: change.emptyDelta,
      actorName: MOCK_ACTOR, orderCode, reference: null, documentDate: null, note: null,
    })
  }
}

export function adjustInLedger(ledger: Ledger, input: AdjustStockInput, now: Date = new Date()): StockMovement {
  const reason = input.reason.trim()
  const fingerprint = JSON.stringify(['adjust', input.productId, input.bucket, input.delta, reason])
  const replay = replayOf(ledger, input.requestId, fingerprint)
  if (replay?.[0]) return replay[0]

  const product = ledger.store.products.find((item) => item.id === input.productId)
  if (!product) throw validation('productId', 'Sản phẩm không tồn tại.')
  if (!Number.isInteger(input.delta) || input.delta === 0) throw validation('delta', 'Lượng điều chỉnh phải là số nguyên khác 0.')
  if (reason.length < 10) throw validation('reason', 'Bắt buộc nhập lý do điều chỉnh (tối thiểu 10 ký tự).')
  if (input.bucket === 'EMPTY' && !product.hasContainer) throw validation('bucket', 'Sản phẩm này không có vỏ.')
  const created = append(ledger, {
    occurredAt: nowIso(now), type: 'DIEU_CHINH', productId: input.productId,
    fullDelta: input.bucket === 'FULL' ? input.delta : 0, emptyDelta: input.bucket === 'EMPTY' ? input.delta : 0,
    actorName: MOCK_ACTOR, orderCode: null, reference: null, documentDate: null, note: reason,
  })
  if (!created) {
    // Mã lỗi do mock đặt tạm; backend sẽ có mã riêng cho vi phạm tồn âm (BR-04).
    throw new ApiError({ status: 409, code: 'STOCK_NEGATIVE', message: 'Tồn kho không được âm. Điều chỉnh bị từ chối.' })
  }
  remember(ledger, input.requestId, fingerprint, [created])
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
