import { useAuth } from '../../auth/useAuth'
import { useEffectiveRole } from '../../auth/useEffectiveRole'
import { getProductCapabilities, type ProductCapabilities } from '../lib/productPermissions'

export function useProductCapabilities(): ProductCapabilities {
  const { user } = useAuth()
  const { role } = useEffectiveRole()
  return getProductCapabilities(user, role)
}
