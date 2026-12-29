import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { ManagementDashboard } from '../types'

export interface DashboardService {
  getDashboard(): Promise<ManagementDashboard>
}

const liveDashboardService: DashboardService = {
  getDashboard: () => apiRequest<ManagementDashboard>('/api/v1/dashboard'),
}

const loadMock = () => import('../mocks/mockDashboardService').then((module) => module.mockDashboardService)

const lazyMockDashboardService: DashboardService = {
  getDashboard: async () => (await loadMock()).getDashboard(),
}

export const dashboardService: DashboardService = selectAdapter<DashboardService>({
  mock: lazyMockDashboardService,
  live: liveDashboardService,
})
