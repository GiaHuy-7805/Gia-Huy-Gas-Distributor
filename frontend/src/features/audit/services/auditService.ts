import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { PageResult } from '../../../shared/api/types'
import { createMockAuditService } from '../mocks/auditMock'
import type { AuditAction, AuditLogEntry, AuditModule, AuditService } from '../types'

interface BackendAuditRow {
  id: string
  actorUserId: string | null
  actorUsername: string | null
  actorFullName: string | null
  action: string
  entityType: string
  entityId: string
  beforeData: string | null
  afterData: string | null
  createdAt: string
}

function mapModule(entityType: string): AuditModule {
  const upper = entityType.toUpperCase()
  if (upper.includes('ORDER')) return 'ORDER'
  if (upper.includes('CUSTOMER')) return 'CUSTOMER'
  if (upper.includes('INVENTORY')) return 'INVENTORY'
  if (upper.includes('RECEIVABLE') || upper.includes('PAYMENT')) return 'PAYMENT'
  if (upper.includes('SHELL')) return 'SHELL'
  if (upper.includes('PRICE') || upper.includes('PRODUCT')) return 'PRICE'
  if (upper.includes('USER')) return 'USER'
  return 'SETTING'
}

function mapAction(action: string): AuditAction {
  const upper = action.toUpperCase()
  if (upper.includes('CANCEL') || upper.includes('DELETE') || upper.includes('LOCK')) return 'CANCEL'
  if (upper.includes('CREATE') || upper.includes('ADD') || upper.includes('RECEIVE')) return 'CREATE'
  return 'UPDATE'
}

const ENTITY_LABELS: Record<string, string> = {
  order: 'Đơn hàng',
  customer: 'Khách hàng',
  inventory: 'Kho hàng',
  receivable: 'Công nợ',
  payment: 'Thanh toán',
  product: 'Sản phẩm',
  brand: 'Thương hiệu',
  category: 'Loại hàng',
  user: 'Tài khoản',
  delivery_person: 'Người giao hàng',
  store_profile: 'Thông tin cửa hàng',
  system_settings: 'Cài đặt hệ thống',
}

const ACTION_LABELS: Record<string, string> = {
  ORDER_CREATE_DRAFT: 'Tạo đơn nháp',
  ORDER_UPDATE_DRAFT: 'Cập nhật đơn nháp',
  ORDER_CONFIRM: 'Xác nhận hoàn thành đơn',
  ORDER_CANCEL: 'Hủy đơn nháp',
  ORDER_ASSIGN_SHIPPER: 'Phân công người giao hàng',
  SHELL_RETURN: 'Thu hồi vỏ mượn',
  DEBT_PAYMENT: 'Ghi nhận thu nợ',
  PAYMENT_CONFIRMATION_CORRECT: 'Hiệu chỉnh xác nhận tiền',
  INVENTORY_RECEIVE: 'Nhập kho hàng hóa',
  INVENTORY_ADJUST: 'Điều chỉnh tồn kho',
  CUSTOMER_CREATE: 'Thêm khách hàng mới',
  CUSTOMER_UPDATE: 'Cập nhật thông tin khách hàng',
  CUSTOMER_DEBT_MODE: 'Đổi chế độ công nợ khách hàng',
  CUSTOMER_AGREED_PRICE_ADD: 'Thêm giá thỏa thuận',
  CUSTOMER_AGREED_PRICE_END: 'Kết thúc giá thỏa thuận',
  STORE_PROFILE_UPDATE: 'Cập nhật thông tin cửa hàng',
  SYSTEM_PARAMETERS_UPDATE: 'Cập nhật thông số hệ thống',
  SYSTEM_SEED: 'Khởi tạo dữ liệu vận hành',
}

function formatTargetCode(entityId: string): string {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(entityId)) {
    return entityId.slice(0, 8).toUpperCase()
  }
  return entityId
}

function parseJsonNote(raw: string | null): string | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (typeof parsed.note === 'string' && parsed.note.trim()) return parsed.note.trim()
    if (typeof parsed.reason === 'string' && parsed.reason.trim()) return parsed.reason.trim()
  } catch {
    // ignore malformed json
  }
  return null
}

const mapEntry = (row: BackendAuditRow): AuditLogEntry => {
  const actionLabel = ACTION_LABELS[row.action] ?? row.action
  const targetType = ENTITY_LABELS[row.entityType.toLowerCase()] ?? row.entityType
  const shortCode = formatTargetCode(row.entityId)
  const extraNote = parseJsonNote(row.afterData)
  const actorRole: AuditLogEntry['actorRole'] = row.actorUsername === 'manager' ? 'MANAGER' : 'ADMIN'
  return {
    id: row.id,
    occurredAt: row.createdAt,
    actorId: row.actorUserId ?? 'system',
    actorName: row.actorFullName ?? row.actorUsername ?? 'Hệ thống',
    actorRole,
    module: mapModule(row.entityType),
    action: mapAction(row.action),
    targetType,
    targetCode: shortCode,
    description: extraNote ? `${actionLabel} (${shortCode}): ${extraNote}` : `${actionLabel} (${targetType.toLowerCase()} #${shortCode})`,
    changes: [],
  }
}

const liveAuditService: AuditService = {
  async list(params, signal) {
    const page = await apiRequest<PageResult<BackendAuditRow>>('/api/v1/audit-logs', {
      query: {
        actorUserId: params.actorId === 'ALL' ? undefined : params.actorId,
        action: params.action === 'ALL' ? undefined : params.action,
        module: params.module === 'ALL' ? undefined : params.module,
        q: params.search?.trim() || undefined,
        from: params.dateFrom ? `${params.dateFrom}T00:00:00+07:00` : undefined,
        to: params.dateTo ? `${params.dateTo}T23:59:59+07:00` : undefined,
        page: params.page,
        pageSize: params.pageSize,
      },
      signal,
    })
    return { ...page, items: page.items.map(mapEntry) }
  },
  async actors(signal) {
    const page = await apiRequest<PageResult<BackendAuditRow>>('/api/v1/audit-logs', {
      query: { page: 1, pageSize: 100 },
      signal,
    })
    const seen = new Map<string, { id: string; name: string; role: 'ADMIN' | 'MANAGER' }>()
    for (const row of page.items) {
      if (row.actorUserId && !seen.has(row.actorUserId)) {
        seen.set(row.actorUserId, {
          id: row.actorUserId,
          name: row.actorFullName ?? row.actorUsername ?? 'Quản trị viên',
          role: row.actorUsername === 'manager' ? 'MANAGER' : 'ADMIN',
        })
      }
    }
    return [...seen.values()]
  },
  async exportAll(params, signal) {
    const page = await liveAuditService.list({ ...params, page: 1, pageSize: 100 }, signal)
    return [...page.items]
  },
}

export const auditService: AuditService = selectAdapter<AuditService>({
  mock: createMockAuditService(),
  live: liveAuditService,
})
