import { NavLink } from 'react-router-dom'
import { cn } from '../../../shared/ui'
import { ROUTE_PATHS } from '../../../shared/config/paths'

interface InventoryTabsProps {
  /** Ẩn tab "Nhập kho" với người không có quyền ghi kho. */
  canWrite: boolean
}

/** Điều hướng giữa ba màn của module Kho. */
export function InventoryTabs({ canWrite }: InventoryTabsProps) {
  const tabs = [
    { to: ROUTE_PATHS.inventory, label: 'Tồn kho' },
    ...(canWrite ? [{ to: ROUTE_PATHS.inventoryReceive, label: 'Nhập kho' }] : []),
    { to: ROUTE_PATHS.inventoryHistory, label: 'Lịch sử phát sinh' },
  ]
  return (
    <nav aria-label="Các màn của module Kho" className="flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end
          className={({ isActive }) =>
            cn(
              '-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isActive ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
