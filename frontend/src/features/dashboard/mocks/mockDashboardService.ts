import { ApiError } from '../../../shared/api/ApiError'
import { authService } from '../../auth/services/authService'
import { getStockItems } from '../../inventory/mocks/inventoryMock'
import { getOrderStore } from '../../orders/mocks/orderStore'
import { buildManagementDashboard } from '../buildDashboard'
import { hasDashboardPermission } from '../dashboardView'
import type { DashboardService } from '../services/dashboardService'
import type { ManagementDashboard } from '../types'

/**
 * MOCK ADAPTER cho dashboard (CHỈ khi `VITE_USE_MOCK=true`). KHÔNG có dữ liệu riêng: mọi con số được dẫn xuất từ kho đơn chuẩn
 * (`getOrderStore().orders`) và tồn kho chuẩn (`getStockItems()`), nên khớp với Danh sách đơn và Báo cáo. Vì vậy vẫn là dữ liệu
 * demo trong bộ nhớ (tải lại trang là về dữ liệu mẫu).
 * Kịch bản thử giao diện qua URL: `/dashboard?mock=slow` (tải chậm), `?mock=empty` (không có dữ liệu),
 * `?mock=error` (lỗi máy chủ).
 */
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const mockDashboardService: DashboardService = {
  async getDashboard(): Promise<ManagementDashboard> {
    const scenario = new URLSearchParams(window.location.search).get('mock')
    await sleep(scenario === 'slow' ? 4000 : 450)
    if (scenario === 'error') {
      throw new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Mô phỏng lỗi máy chủ (?mock=error).' })
    }

    // Giống backend: người dùng và quyền suy ra từ phiên, không từ tham số của client.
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
