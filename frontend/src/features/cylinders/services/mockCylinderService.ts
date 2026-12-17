import { ApiError } from '../../../shared/api/ApiError'
import { findMockStaffById, MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import type { ViewerIdentity } from '../../auth/types'
import { buildCylinderSeed, DEFAULT_SHELL_STATUSES, type SeedDebt } from '../mocks/mockCylinders'
import type {
  DebtCustomerSummary, DepositPage, ShellDebt, ShellDeposit, ShellStatus,
} from '../types'
import type { CylinderService } from './cylinderService'

/** Mock giữ dữ liệu trong bộ nhớ; tải lại trang là về dữ liệu mẫu ban đầu. */
interface Store {
  debts: SeedDebt[]
  deposits: ShellDeposit[]
  statuses: ShellStatus[]
  /** Mô phỏng nhật ký thao tác (BR-24); chưa có màn hình xem nhật ký. */
  audit: { at: string; actorId: string; action: string; detail: string }[]
}
let store: Store | null = null
const getStore = (): Store => {
  if (!store) {
    const seed = buildCylinderSeed()
    store = { debts: seed.debts, deposits: seed.deposits, statuses: DEFAULT_SHELL_STATUSES.map((status) => ({ ...status })), audit: [] }
  }
  return store
}

const delay = (ms = 300) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const hasRole = (viewer: ViewerIdentity, ...roles: string[]) => viewer.roles.some((role) => roles.includes(role))
const isOwnScope = (viewer: ViewerIdentity) => hasRole(viewer, 'SHIPPER') && !hasRole(viewer, 'ADMIN', 'MANAGER', 'STAFF')
const forbidden = (message: string) => new ApiError({ status: 403, code: 'FORBIDDEN', message })
const invalid = (fieldErrors: Record<string, string>, status = 400, code = 'VALIDATION_ERROR') =>
  new ApiError({ status, code, message: 'Dữ liệu không hợp lệ.', fieldErrors })
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim()
const actorOf = (viewer: ViewerIdentity) => findMockStaffById(viewer.id) ?? MOCK_STAFF.admin

function log(viewer: ViewerIdentity, action: string, detail: string) {
  getStore().audit.push({ at: new Date().toISOString(), actorId: viewer.id, action, detail })
}

function toDebt(debt: SeedDebt): ShellDebt {
  const { shipperId: _shipperId, ...rest } = debt
  const status = getStore().statuses.find((item) => item.code === debt.statusCode)
  return { ...rest, statusName: status?.name ?? debt.statusCode }
}

const visibleDebts = (viewer: ViewerIdentity) => buildCylinderSeed().debts.filter((debt) => !isOwnScope(viewer) || debt.shipperId === viewer.id)
const isOutstanding = (debt: SeedDebt) => debt.statusCode === 'CHUA_THU_HOI' && debt.outstandingQuantity > 0

function requireNotOwnScope(viewer: ViewerIdentity) {
  if (isOwnScope(viewer)) throw forbidden('Bạn không có quyền xem mục này.')
}

export const mockCylinderService: CylinderService = {
  async listDebtCustomers(query, viewer) {
    await delay()
    const byCustomer = new Map<string, SeedDebt[]>()
    for (const debt of visibleDebts(viewer).filter(isOutstanding)) {
      byCustomer.set(debt.customer.id, [...(byCustomer.get(debt.customer.id) ?? []), debt])
    }
    const needle = normalize(query.q)
    const digits = query.q.replace(/\D/g, '')
    const summaries: DebtCustomerSummary[] = [...byCustomer.values()]
      .filter((debts) => {
        const { customer } = debts[0]
        if (query.group && customer.group !== query.group) return false
        if (!needle) return true
        return normalize(customer.name).includes(needle) || (digits.length > 0 && customer.phone.replace(/\D/g, '').includes(digits)) || debts.some((debt) => normalize(debt.order.code).includes(needle))
      })
      .map((debts) => {
        const sorted = [...debts].sort((a, b) => a.borrowedAt.localeCompare(b.borrowedAt))
        return {
          customer: sorted[0].customer,
          outstandingQuantity: sorted.reduce((sum, debt) => sum + debt.outstandingQuantity, 0),
          oldestBorrowedAt: sorted[0].borrowedAt,
          orders: sorted.map((debt) => debt.order),
          debts: sorted.map(toDebt),
        }
      })
      .sort((a, b) => a.oldestBorrowedAt.localeCompare(b.oldestBorrowedAt))
    const start = (query.page - 1) * query.pageSize
    return { items: summaries.slice(start, start + query.pageSize), total: summaries.length, page: query.page, pageSize: query.pageSize }
  },

  async listOpenDebts(viewer) {
    await delay(200)
    return visibleDebts(viewer).filter(isOutstanding).sort((a, b) => a.borrowedAt.localeCompare(b.borrowedAt)).map(toDebt)
  },

  async listDeposits(query, viewer) {
    await delay()
    requireNotOwnScope(viewer)
    const all = getStore().deposits
    const needle = normalize(query.q)
    const digits = query.q.replace(/\D/g, '')
    const filtered = all.filter((deposit) => {
      if (query.status && deposit.status !== query.status) return false
      if (query.cylinderType && deposit.cylinderType !== query.cylinderType) return false
      if (!needle) return true
      return normalize(deposit.customer.name).includes(needle) || normalize(deposit.order.code).includes(needle) || (digits.length > 0 && deposit.customer.phone.replace(/\D/g, '').includes(digits))
    }).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    const holding = all.filter((deposit) => deposit.status === 'DANG_GIU')
    const start = (query.page - 1) * query.pageSize
    const page: DepositPage = {
      items: filtered.slice(start, start + query.pageSize), total: filtered.length, page: query.page, pageSize: query.pageSize,
      holdingCount: holding.length, holdingAmount: holding.reduce((sum, deposit) => sum + deposit.amount, 0),
    }
    return page
  },

  async listHoldingDeposits(viewer) {
    await delay(200)
    requireNotOwnScope(viewer)
    return getStore().deposits.filter((deposit) => deposit.status === 'DANG_GIU').sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
  },

  async getRefundMethods(viewer) {
    await delay(100)
    requireNotOwnScope(viewer)
    // Danh mục hình thức thanh toán do ADMIN cấu hình (BR-27); giá trị demo.
    return ['Tiền mặt', 'Chuyển khoản']
  },

  async refundDeposit(input, viewer) {
    await delay(500)
    if (!hasRole(viewer, 'ADMIN', 'MANAGER')) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được hoàn cọc vỏ.')
    const deposit = getStore().deposits.find((item) => item.id === input.depositId)
    if (!deposit) throw new ApiError({ status: 404, code: 'DEPOSIT_NOT_FOUND', message: 'Không tìm thấy khoản cọc.' })
    if (deposit.status !== 'DANG_GIU') throw new ApiError({ status: 409, code: 'DEPOSIT_ALREADY_REFUNDED', message: 'Khoản cọc này đã được hoàn.' })

    const errors: Record<string, string> = {}
    if (!input.receivedShells) errors.receivedShells = 'Cần xác nhận đã nhận lại vỏ từ khách trước khi hoàn cọc.'
    if (!Number.isInteger(input.amount) || input.amount <= 0) errors.amount = 'Số tiền hoàn phải là số nguyên VND lớn hơn 0.'
    else if (input.amount > deposit.amount) errors.amount = 'Số tiền hoàn không được vượt số cọc đang giữ.'
    else if (input.amount < deposit.amount && !input.note.trim()) errors.note = 'Hoàn ít hơn số cọc đang giữ: bắt buộc ghi chú lý do.'
    if (!input.method) errors.method = 'Chọn phương thức hoàn.'
    if (Object.keys(errors).length > 0) throw invalid(errors)

    const updated: ShellDeposit = {
      ...deposit, status: 'DA_HOAN',
      refund: { refundedAt: new Date().toISOString(), amount: input.amount, method: input.method, refundedBy: actorOf(viewer), note: input.note.trim() || undefined },
    }
    const { deposits } = getStore()
    deposits[deposits.indexOf(deposit)] = updated
    log(viewer, 'HOAN_COC_VO', `${deposit.id}: hoàn ${input.amount}đ (${input.method}), vỏ rỗng kho +${deposit.quantity}`)
    return updated
  },

  async listStatuses(viewer) {
    await delay(200)
    requireNotOwnScope(viewer)
    return getStore().statuses.map((status) => ({ ...status }))
  },

  async createStatus(input, viewer) {
    await delay(350)
    if (!hasRole(viewer, 'ADMIN')) throw forbidden('Chỉ chủ cửa hàng được thêm trạng thái vỏ.')
    const code = input.code.trim().toUpperCase()
    const name = input.name.trim()
    const errors: Record<string, string> = {}
    if (!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)) errors.code = 'Mã gồm chữ in hoa, số, dấu gạch dưới; bắt đầu bằng chữ; 2–40 ký tự.'
    else if (getStore().statuses.some((status) => status.code === code)) errors.code = 'Mã trạng thái đã tồn tại.'
    if (!name) errors.name = 'Nhập tên hiển thị.'
    if (Object.keys(errors).length > 0) throw invalid(errors)
    const created: ShellStatus = { code, name, description: input.description.trim(), isSystem: false, active: true }
    getStore().statuses.push(created)
    log(viewer, 'THEM_TRANG_THAI_VO', code)
    return { ...created }
  },

  async updateStatus(code, input, viewer) {
    await delay(350)
    if (!hasRole(viewer, 'ADMIN')) throw forbidden('Chỉ chủ cửa hàng được sửa trạng thái vỏ.')
    const status = getStore().statuses.find((item) => item.code === code)
    if (!status) throw new ApiError({ status: 404, code: 'STATUS_NOT_FOUND', message: 'Không tìm thấy trạng thái.' })
    const errors: Record<string, string> = {}
    if (!input.name.trim()) errors.name = 'Nhập tên hiển thị.'
    if (status.isSystem && !input.active) errors.active = 'Trạng thái mặc định không thể tắt.'
    if (Object.keys(errors).length > 0) throw invalid(errors)
    status.name = input.name.trim()
    status.description = input.description.trim()
    status.active = input.active
    log(viewer, 'SUA_TRANG_THAI_VO', code)
    return { ...status }
  },
}