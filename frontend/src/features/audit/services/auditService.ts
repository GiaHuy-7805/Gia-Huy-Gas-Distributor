import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import { createMockAuditService } from '../mocks/auditMock'
import type { AuditService } from '../types'

/**
 * Ranh giới dữ liệu nhật ký thao tác. Backend hiện CHƯA có endpoint nhật ký (chỉ có quyền AUDIT_READ),
 * nên adapter `live` luôn báo NOT_IMPLEMENTED thay vì giả vờ thành công.
 */
export const auditService: AuditService = selectAdapter<AuditService>({
  mock: createMockAuditService(),
  live: createUnavailableAdapter<AuditService>(
    'auditService',
    'Backend chưa có API nhật ký thao tác. Đặt VITE_USE_MOCK=true để xem dữ liệu demo.',
  ),
})
