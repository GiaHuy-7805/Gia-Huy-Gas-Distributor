import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { hasPermission } from '../../../features/auth/permissions'
import { useAuth } from '../../../features/auth/useAuth'
import { dashboardService } from '../../../features/dashboard/services/dashboardService'

export interface SidebarBadges {
  /** Số đơn nháp hôm nay đang chờ xác nhận. */
  orders: number
  /** Số khách hàng đang có khoản nợ quá hạn. */
  customers: number
  /** Số sản phẩm có tồn kho thấp hơn mức tối thiểu. */
  inventory: number
}

const EMPTY_BADGES: SidebarBadges = { orders: 0, customers: 0, inventory: 0 }

/**
 * Đọc số liệu cảnh báo gọn cho Thanh Menu từ nguồn tổng quan (`/api/v1/dashboard` hoặc mock).
 * Tự cập nhật mỗi lần chuyển trang để khi vừa xác nhận đơn, nhập kho hay thu nợ thì số trên menu đổi theo.
 */
export function useSidebarBadges(): SidebarBadges {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const canRead = Boolean(user && hasPermission(user, 'REPORT_READ'))
  const [badges, setBadges] = useState<SidebarBadges>(EMPTY_BADGES)

  useEffect(() => {
    if (!canRead) {
      setBadges(EMPTY_BADGES)
      return
    }
    let cancelled = false
    dashboardService
      .getDashboard()
      .then((data) => {
        if (cancelled) return
        setBadges({
          orders: data.todayOrders.draft,
          customers: data.debts.overdueCount,
          inventory: data.stock.belowMinimumCount,
        })
      })
      .catch(() => {
        // Không làm gián đoạn điều hướng nếu mất kết nối tạm thời.
      })
    return () => {
      cancelled = true
    }
  }, [canRead, pathname])

  return badges
}
