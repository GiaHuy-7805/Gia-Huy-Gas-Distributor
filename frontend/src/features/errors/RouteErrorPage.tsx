import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { classifyError } from './classify'
import { ConnectionErrorPage } from './pages/ConnectionErrorPage'
import { ForbiddenPage } from './pages/ForbiddenPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ServerErrorPage } from './pages/ServerErrorPage'

/** `errorElement` của router: chọn trang lỗi đúng loại thay vì một trang chung. */
export function RouteErrorPage({ variant = 'page' }: { variant?: 'page' | 'embedded' }) {
  const error = useRouteError()
  const kind = classifyError(error)

  if (kind === 'forbidden') return <ForbiddenPage variant={variant} />
  if (kind === 'not-found') return <NotFoundPage variant={variant} />
  if (kind === 'connection') return <ConnectionErrorPage variant={variant} />

  const detail = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : null
  return <ServerErrorPage variant={variant} detail={detail} />
}
