import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import type { PageResult } from '../../../shared/api/types'
import type {
  AuditActor,
  AuditChange,
  AuditListParams,
  AuditLogEntry,
  AuditModule,
  AuditAction,
  AuditService,
} from '../types'

/**
 * DỮ LIỆU DEMO (VITE_USE_MOCK=true): minh họa BR-24, không phải nhật ký thật của Gas Gia Huy.
 * Thời điểm tính lùi từ lúc tải trang; lưu trong bộ nhớ.
 */
const LATENCY_MS = 250

export const MOCK_ACTORS: AuditActor[] = [
  { id: 'u-admin', name: 'Quản trị viên', role: 'ADMIN' },
  { id: 'u-manager', name: 'Phạm Gia Bảo', role: 'MANAGER' },
]

const actor = (id: string): AuditActor => {
  const found = MOCK_ACTORS.find((item) => item.id === id)
  if (!found) throw new Error(`Mock actor không tồn tại: ${id}`)
  return found
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .toLowerCase()
}

const vnDayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })
/** Ngày theo giờ Việt Nam dạng `YYYY-MM-DD` để so với bộ lọc ngày. */
export function vietnamDayKey(iso: string): string {
  return vnDayFormat.format(new Date(iso))
}

interface Template {
  module: AuditModule
  action: AuditAction
  actors: string[]
  targetType: string
  code: (n: number) => string
  description: string
  reason?: string
  changes: AuditChange[]
}

const money = (label: string, field: string, oldValue: number | null, newValue: number | null): AuditChange => ({ field, label, oldValue, newValue, valueType: 'money' })
const text = (label: string, field: string, oldValue: string | null, newValue: string | null): AuditChange => ({ field, label, oldValue, newValue, valueType: 'text' })
const num = (label: string, field: string, oldValue: number | null, newValue: number | null): AuditChange => ({ field, label, oldValue, newValue, valueType: 'number' })

const TEMPLATES: Template[] = [
  { module: 'PRICE', action: 'UPDATE', actors: ['u-admin'], targetType: 'Giá mặc định', code: () => 'GAS_LON', description: 'Đổi giá mặc định Gas lớn, áp dụng từ ngày mới', changes: [money('Giá mặc định', 'defaultPrice', 395000, 410000), text('Ngày áp dụng', 'effectiveDate', null, '15/12/2026')] },
  { module: 'PRICE', action: 'CREATE', actors: ['u-admin'], targetType: 'Giá thỏa thuận', code: (n) => `KH-${String(100 + (n % 9)).padStart(4, '0')}`, description: 'Thêm giá thỏa thuận cho khách quán', changes: [money('Giá thỏa thuận', 'agreedPrice', null, 385000), text('Ghi chú', 'note', null, 'Mua trên 10 bình/tháng')] },
  { module: 'INVENTORY', action: 'CREATE', actors: ['u-manager', 'u-admin'], targetType: 'Phiếu nhập kho', code: (n) => `NK-${String(2000 + n).padStart(6, '0')}`, description: 'Nhập kho bình gas đầy', changes: [num('Số lượng bình đầy', 'fullQty', null, 40), text('Thương hiệu', 'brand', null, 'Petrolimex Gas')] },
  { module: 'INVENTORY', action: 'UPDATE', actors: ['u-manager'], targetType: 'Điều chỉnh kho', code: () => 'GAS_NHO', description: 'Điều chỉnh tồn vỏ rỗng sau kiểm kê', reason: 'Kiểm kê cuối tuần phát hiện thiếu vỏ', changes: [num('Vỏ rỗng', 'emptyQty', 52, 50)] },
  { module: 'ORDER', action: 'CREATE', actors: ['u-admin', 'u-manager'], targetType: 'Đơn hàng', code: (n) => `DH-${String(5000 + n).padStart(6, '0')}`, description: 'Tạo đơn bán gas (V1 đổi vỏ)', changes: [text('Trạng thái', 'status', null, 'Mới'), money('Tổng tiền', 'total', null, 410000)] },
  { module: 'ORDER', action: 'UPDATE', actors: ['u-manager'], targetType: 'Đơn hàng', code: (n) => `DH-${String(5000 + n).padStart(6, '0')}`, description: 'Hoàn thành đơn, xuất hóa đơn', changes: [text('Trạng thái', 'status', 'Mới', 'Hoàn thành')] },
  { module: 'ORDER', action: 'CANCEL', actors: ['u-manager', 'u-admin'], targetType: 'Đơn hàng', code: (n) => `DH-${String(4900 + n).padStart(6, '0')}`, description: 'Hủy đơn đã hoàn thành, hoàn lại tồn và công nợ', reason: 'Khách đặt nhầm loại bình', changes: [text('Trạng thái', 'status', 'Hoàn thành', 'Đã hủy'), money('Công nợ', 'debt', 410000, 0)] },
  { module: 'PAYMENT', action: 'CREATE', actors: ['u-manager'], targetType: 'Thanh toán', code: (n) => `DH-${String(5000 + n).padStart(6, '0')}`, description: 'Thu tiền một phần, phần còn lại ghi nợ', changes: [money('Đã thu', 'paid', null, 300000), money('Còn nợ', 'debt', null, 110000)] },
  { module: 'PAYMENT', action: 'CREATE', actors: ['u-admin', 'u-manager'], targetType: 'Thu nợ', code: (n) => `KH-${String(1 + (n % 9)).padStart(4, '0')}`, description: 'Thu nợ theo kỳ (khách lẻ)', changes: [money('Số tiền thu', 'amount', null, 820000), money('Nợ còn lại', 'remaining', 1240000, 420000)] },
  { module: 'CUSTOMER', action: 'UPDATE', actors: ['u-admin'], targetType: 'Hạn mức nợ', code: (n) => `KH-${String(100 + (n % 9)).padStart(4, '0')}`, description: 'Tăng hạn mức nợ của khách quán', changes: [money('Hạn mức nợ', 'debtLimit', 2000000, 3000000)] },
  { module: 'CUSTOMER', action: 'CREATE', actors: ['u-manager'], targetType: 'Khách hàng', code: (n) => `KH-${String(200 + n).padStart(4, '0')}`, description: 'Thêm khách mới (nhóm LE)', changes: [text('Nhóm khách', 'group', null, 'Khách lẻ'), money('Hạn mức nợ', 'debtLimit', null, 0)] },
  { module: 'SHELL', action: 'CREATE', actors: ['u-manager', 'u-admin'], targetType: 'Hoàn cọc vỏ', code: (n) => `KH-${String(1 + (n % 9)).padStart(4, '0')}`, description: 'Hoàn cọc khi khách trả vỏ (BR-05b)', reason: 'Khách ngừng sử dụng gas', changes: [money('Tiền cọc hoàn', 'refund', null, 200000), num('Vỏ rỗng trong kho', 'emptyQty', 50, 51)] },
  { module: 'SETTING', action: 'UPDATE', actors: ['u-admin'], targetType: 'Thông số hệ thống', code: () => 'KY_THU_NO', description: 'Đổi kỳ thu nợ mặc định (tối đa 30 ngày)', changes: [num('Kỳ thu nợ (ngày)', 'debtPeriodDays', 30, 21)] },
  { module: 'USER', action: 'UPDATE', actors: ['u-admin'], targetType: 'Nhân viên', code: () => 'nv.tuan', description: 'Chuyển nhân viên sang đã nghỉ, giữ lịch sử', changes: [text('Trạng thái', 'employmentStatus', 'Đang làm', 'Đã nghỉ')] },
]

const V2_TEMPLATES: Template[] = [
  { module: 'PRICE', action: 'UPDATE', actors: ['u-admin'], targetType: 'Giá mặc định', code: () => 'GAS12-PLX', description: 'Cập nhật giá bán lẻ Gas Petrolimex 12kg theo kỳ giá mới', changes: [money('Giá mặc định', 'defaultPrice', 595000, 615000)] },
  { module: 'PRICE', action: 'CREATE', actors: ['u-admin', 'u-manager'], targetType: 'Giá thỏa thuận', code: (n) => `KH${String(101 + (n % 25)).padStart(4, '0')}`, description: 'Thiết lập giá thỏa thuận bình 45kg cho khách quán Nha Trang', changes: [money('Giá thỏa thuận', 'agreedPrice', null, 2240000), text('Ghi chú', 'note', null, 'Hợp đồng khách quán')] },
  { module: 'INVENTORY', action: 'CREATE', actors: ['u-manager', 'u-admin'], targetType: 'Phiếu nhập kho', code: (n) => `PN-${String(2601 + n).padStart(4, '0')}`, description: 'Nhập kho bình gas đầy từ tổng đại lý Petrolimex Khánh Hòa', changes: [num('Số lượng bình đầy', 'fullQty', null, 30), text('Kho', 'warehouse', null, 'Kho Gas')] },
  { module: 'INVENTORY', action: 'CREATE', actors: ['u-manager'], targetType: 'Phiếu nhập kho', code: (n) => `PN-${String(2701 + n).padStart(4, '0')}`, description: 'Nhập kho Gạo ST25 Ông Cua & nước khoáng La Vie 19L', changes: [num('Số lượng nhập', 'fullQty', null, 50)] },
  { module: 'INVENTORY', action: 'UPDATE', actors: ['u-manager'], targetType: 'Điều chỉnh kho', code: () => 'GAS12-SP', description: 'Điều chỉnh tồn vỏ rỗng Saigon Petro 12kg sau kiểm kê', reason: 'Kiểm kê kho cuối tuần đối chiếu thực tế', changes: [num('Vỏ rỗng', 'emptyQty', 12, 11)] },
  { module: 'ORDER', action: 'CREATE', actors: ['u-admin', 'u-manager'], targetType: 'Đơn hàng', code: (n) => `DH-2612-${String(10 + (n % 80)).padStart(3, '0')}`, description: 'Tạo đơn nháp và cấp hóa đơn tạm tính', changes: [text('Trạng thái', 'status', null, 'Nháp'), money('Tổng tạm tính', 'total', null, 1230000)] },
  { module: 'ORDER', action: 'UPDATE', actors: ['u-manager'], targetType: 'Đơn hàng', code: (n) => `DH-2612-${String(10 + (n % 80)).padStart(3, '0')}`, description: 'Xác nhận đơn 1 bước: trừ kho, cập nhật vỏ và phát hành hóa đơn chính thức', changes: [text('Trạng thái', 'status', 'Nháp', 'Hoàn thành')] },
  { module: 'ORDER', action: 'CANCEL', actors: ['u-manager', 'u-admin'], targetType: 'Đơn hàng', code: (n) => `DH-2612-${String(1 + (n % 9)).padStart(3, '0')}`, description: 'Xóa đơn nháp (chuyển sang Đã hủy)', reason: 'Khách báo hủy do đi vắng đột xuất', changes: [text('Trạng thái', 'status', 'Nháp', 'Đã hủy')] },
  { module: 'PAYMENT', action: 'CREATE', actors: ['u-manager'], targetType: 'Thu nợ', code: (n) => `KH${String(101 + (n % 20)).padStart(4, '0')}`, description: 'Ghi nhận thu nợ tiền mặt và phân bổ vào khoản phải thu cũ nhất', changes: [money('Số tiền thu', 'amount', null, 850000)] },
  { module: 'CUSTOMER', action: 'UPDATE', actors: ['u-admin'], targetType: 'Chế độ công nợ', code: (n) => `KH${String(1 + (n % 10)).padStart(4, '0')}`, description: 'Bật chế độ công nợ theo kỳ tháng (hạn ngày cuối tháng)', changes: [text('Chế độ nợ', 'debtMode', 'TUNG_DON', 'THEO_KY')] },
  { module: 'SHELL', action: 'UPDATE', actors: ['u-manager'], targetType: 'Thu hồi vỏ mượn', code: (n) => `KH${String(101 + (n % 15)).padStart(4, '0')}`, description: 'Thu hồi vỏ bình 12kg khách đang mượn về kho vỏ rỗng', changes: [num('Số vỏ thu hồi', 'returnedQty', null, 2)] },
  { module: 'SETTING', action: 'UPDATE', actors: ['u-admin'], targetType: 'Bảng giá vỏ', code: () => 'SHELL_45KG', description: 'Đính chính giá vỏ bình 45kg theo bảng giá đại lý', changes: [money('Giá bán vỏ 45kg', 'sell45kg', 250000, 1500000)] },
]

function buildEntries(): AuditLogEntry[] {
  const now = Date.now()
  const entries: AuditLogEntry[] = []
  const list = SEED_SAMPLE_DATA ? TEMPLATES : V2_TEMPLATES
  const COUNT = SEED_SAMPLE_DATA ? 87 : 48
  for (let n = 0; n < COUNT; n += 1) {
    const template = list[(n * 5 + 3) % list.length]
    if (!template) continue
    const who = actor(template.actors[n % template.actors.length] ?? 'u-admin')
    // Rải đều ~35 ngày, mỗi bản ghi lệch vài giờ để có nhiều ngày khác nhau.
    const minutesAgo = 25 + n * 570 + ((n * 37) % 180)
    entries.push({
      id: `audit-${String(COUNT - n).padStart(5, '0')}`,
      occurredAt: new Date(now - minutesAgo * 60_000).toISOString(),
      actorId: who.id,
      actorName: who.name,
      actorRole: who.role,
      module: template.module,
      action: template.action,
      targetType: template.targetType,
      targetCode: template.code(n),
      description: template.description,
      reason: template.reason,
      changes: template.changes.map((change) => ({ ...change })),
    })
  }
  return entries
}

const ENTRIES: readonly AuditLogEntry[] = buildEntries()

function applyFilters(params: Omit<AuditListParams, 'page' | 'pageSize'>): AuditLogEntry[] {
  const keyword = normalize(params.search)
  const filtered = ENTRIES.filter((entry) => {
    if (params.actorId !== 'ALL' && entry.actorId !== params.actorId) return false
    if (params.module !== 'ALL' && entry.module !== params.module) return false
    if (params.action !== 'ALL' && entry.action !== params.action) return false
    const day = vietnamDayKey(entry.occurredAt)
    if (params.dateFrom && day < params.dateFrom) return false
    if (params.dateTo && day > params.dateTo) return false
    if (keyword && !normalize(`${entry.targetCode} ${entry.targetType} ${entry.description}`).includes(keyword)) return false
    return true
  })

  const direction = params.sortDir === 'asc' ? 1 : -1
  return [...filtered].sort((a, b) => {
    const primary =
      params.sortBy === 'occurredAt'
        ? a.occurredAt.localeCompare(b.occurredAt)
        : a[params.sortBy].localeCompare(b[params.sortBy], 'vi')
    if (primary !== 0) return primary * direction
    return b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id)
  })
}

const cloneEntry = (entry: AuditLogEntry): AuditLogEntry => structuredClone(entry)

/** Mock chỉ có thao tác đọc; luôn trả bản sao để người gọi không thể làm đổi nhật ký gốc. */
export function createMockAuditService(): AuditService {
  return {
    async list(params, signal): Promise<PageResult<AuditLogEntry>> {
      await sleep(LATENCY_MS, signal)
      const all = applyFilters(params)
      const pageCount = Math.max(1, Math.ceil(all.length / params.pageSize))
      const page = Math.min(Math.max(1, params.page), pageCount)
      const start = (page - 1) * params.pageSize
      return { items: all.slice(start, start + params.pageSize).map(cloneEntry), total: all.length, page, pageSize: params.pageSize }
    },
    async actors(signal) {
      await sleep(LATENCY_MS / 2, signal)
      return MOCK_ACTORS.map((item) => ({ ...item }))
    },
    async exportAll(params, signal) {
      await sleep(LATENCY_MS, signal)
      return applyFilters(params).map(cloneEntry)
    },
  }
}
