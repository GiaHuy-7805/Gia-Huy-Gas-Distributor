import { ApiError } from '../../../shared/api/ApiError'
import { canViewDashboard } from '../dashboardView'
import type { DashboardData } from '../types'
import type { DashboardService } from '../services/dashboardService'
import { authService } from '../../auth/services/authService'
import { buildManagementDashboard, buildShipperDashboard, buildStaffDashboard, createMockDataset } from './mockDashboardDb'

/**
 * MOCK ADAPTER cho dashboard (CHỈ khi `VITE_USE_MOCK=true`); mọi số liệu là mô phỏng.
 * Kịch bản thử giao diện qua URL: `/dashboard?mock=slow` (tải chậm), `?mock=empty` (không có dữ liệu),
 * `?mock=error` (lỗi máy chủ).
 */
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const mockDashboardService: DashboardService = {
  async getDashboard({ view }): Promise<DashboardData> {
    const scenario = new URLSearchParams(window.location.search).get('mock')
    await sleep(scenario === 'slow' ? 4000 : 450)
    if (scenario === 'error') {
      throw new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Mô phỏng lỗi máy chủ (?mock=error).' })
    }

    // Giống backend: người dùng và quyền suy ra từ phiên, không từ tham số của client.
    const currentUser = await authService.me()
    if (!canViewDashboard(view, currentUser.permissions)) {
      throw new ApiError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền xem tổng quan này'
      })
    }

    const dataset = createMockDataset(new Date(), { empty: scenario === 'empty' })
    if (view === 'management') return buildManagementDashboard(dataset)
    if (view === 'staff') return buildStaffDashboard(dataset)
    return buildShipperDashboard(dataset,currentUser.username)
  },
}
