import { Navigate, useLocation, useParams } from 'react-router-dom'

export function AppPrefixRedirect() {
  const { '*': rest = '' } = useParams()
  const { search, hash } = useLocation()
  return <Navigate to={`/${rest}${search}${hash}`} replace />
}
