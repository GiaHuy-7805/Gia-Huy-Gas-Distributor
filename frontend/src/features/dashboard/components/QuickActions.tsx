import { Link } from 'react-router-dom'
import { Button } from '../../../shared/ui'
import type { QuickAction } from '../quickActions'

/** Nút thao tác nhanh. Danh sách đã được lọc theo permission bằng `getVisibleQuickActions`. */
export function QuickActions({ actions }: { actions: readonly QuickAction[] }) {
  return (
    <>
      {actions.map((action) => {
        const Icon = action.icon
        return (
          <Button key={action.id} asChild variant={action.variant}>
            <Link to={action.to}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {action.label}
            </Link>
          </Button>
        )
      })}
    </>
  )
}
