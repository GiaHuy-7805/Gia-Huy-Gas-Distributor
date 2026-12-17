import { LayoutDashboard } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../../shared/ui'
import { ROUTE_PATHS } from '../../../shared/config/paths'

export function BackToDashboard({ variant = 'default' }: { variant?: 'default' | 'outline' }) {
  return (
    <Button asChild variant={variant}>
      <Link to={ROUTE_PATHS.dashboard}>
        <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> Về Dashboard
      </Link>
    </Button>
  )
}
