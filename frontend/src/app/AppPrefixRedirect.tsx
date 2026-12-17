import { Navigate, useLocation, useParams } from 'react-router-dom'

/** `/app/orders` → `/orders`: giữ tương thích với đường dẫn dự kiến có tiền tố `/app`. */
export function AppPrefixRedirect() {
  const { '*': rest = '' } = useParams()
  const { search, hash } = useLocation()
  return <Navigate to={`/${rest}${search}${hash}`} replace />
}
