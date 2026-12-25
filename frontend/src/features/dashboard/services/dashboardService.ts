import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { ManagementDashboard } from '../types'

export interface DashboardService {
  /** Số liệu tổng quan quản lý (một dashboard duy nhất cho ADMIN và MANAGER). */
  getDashboard(): Promise<ManagementDashboard>
}

const liveDashboardService: DashboardService = {
  getDashboard: () => apiRequest<ManagementDashboard>('/api/v1/dashboard'),
}

/** Mock được nạp động nên dữ liệu mô phỏng không nằm trong bản chạy thật. */
const loadMock = () => import('../mocks/mockDashboardService').then((module) => module.mockDashboardService)

const lazyMockDashboardService: DashboardService = {
  getDashboard: async () => (await loadMock()).getDashboard(),
}

export const dashboardService: DashboardService = selectAdapter<DashboardService>({
  mock: lazyMockDashboardService,
  live: liveDashboardService,
})
