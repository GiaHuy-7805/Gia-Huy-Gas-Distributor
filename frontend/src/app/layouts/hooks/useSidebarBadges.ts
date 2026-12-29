import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { hasPermission } from '../../../features/auth/permissions'
import { useAuth } from '../../../features/auth/useAuth'
import { dashboardService } from '../../../features/dashboard/services/dashboardService'

export interface SidebarBadges {
  orders: number
  customers: number
  inventory: number
}

const EMPTY_BADGES: SidebarBadges = { orders: 0, customers: 0, inventory: 0 }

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
      })
    return () => {
      cancelled = true
    }
  }, [canRead, pathname])

  return badges
}
