import { ApiError } from '../../../shared/api/ApiError'
import { authService } from '../../auth/services/authService'
import { getStockItems } from '../../inventory/mocks/inventoryMock'
import { getOrderStore } from '../../orders/mocks/orderStore'
import { buildManagementDashboard } from '../buildDashboard'
import { hasDashboardPermission } from '../dashboardView'
import type { DashboardService } from '../services/dashboardService'
import type { ManagementDashboard } from '../types'

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const mockDashboardService: DashboardService = {
  async getDashboard(): Promise<ManagementDashboard> {
    const scenario = new URLSearchParams(window.location.search).get('mock')
    await sleep(scenario === 'slow' ? 4000 : 450)
    if (scenario === 'error') {
      throw new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Mô phỏng lỗi máy chủ (?mock=error).' })
    }

    const currentUser = await authService.me()
    if (!hasDashboardPermission(currentUser.permissions)) {
      throw new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền xem tổng quan này' })
    }

    const empty = scenario === 'empty'
    return buildManagementDashboard({
      now: new Date(),
      orders: empty ? [] : getOrderStore().orders,
      stock: empty ? [] : getStockItems(),
    })
  },
}
