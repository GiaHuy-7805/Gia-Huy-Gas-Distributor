import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { DashboardData, DashboardRequest } from '../types'

export interface DashboardService {
  /**
   * Số liệu tổng quan theo vai trò. Backend thật phải tự suy ra người dùng và phạm vi từ token
   * (SHIPPER chỉ thấy đơn của mình), không tin tham số `view` do client gửi.
   */
  getDashboard(request: DashboardRequest): Promise<DashboardData>
}

/**
 * Backend CHƯA có API dashboard (chưa có module đơn hàng, kho, báo cáo) và không có endpoint nào được tạo ở bước này.
 * Chế độ thật (`VITE_USE_MOCK=false`) vì vậy báo lỗi NOT_IMPLEMENTED rõ ràng, không trả số liệu giả.
 */
const liveDashboardService = createUnavailableAdapter<DashboardService>(
  'dashboardService',
  'Backend chưa có API dashboard (đơn hàng, kho, báo cáo).',
)

/** Mock được nạp động nên dữ liệu mô phỏng không nằm trong bản chạy thật. */
const loadMock = () => import('../mocks/mockDashboardService').then((module) => module.mockDashboardService)

const lazyMockDashboardService: DashboardService = {
  getDashboard: async (request) => (await loadMock()).getDashboard(request),
}

export const dashboardService: DashboardService = selectAdapter<DashboardService>({
  mock: lazyMockDashboardService,
  live: liveDashboardService,
})
