import { useState } from 'react'
import { env } from '../../shared/config/env'
import { createPreviewUser } from './demoPreview'
import type { AuthUser, Role } from './types'
import { useAuth } from './useAuth'

export function usePreviewUser(): {
  user: AuthUser | null
  canPreview: boolean
  previewRole: Role
  setPreviewRole: (role: Role) => void
} {
  const { user } = useAuth()
  const [previewRole, setPreviewRole] = useState<Role>('ADMIN')
  const canPreview = user === null && env.useMock && !env.enforceRouteGuard
  return { user: user ?? (canPreview ? createPreviewUser(previewRole) : null), canPreview, previewRole, setPreviewRole }
}
