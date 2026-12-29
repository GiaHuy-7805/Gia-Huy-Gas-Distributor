import { useMemo } from 'react'
import { buildPreviewUser } from './previewSession'
import type { AuthUser } from './types'
import { useAuth } from './useAuth'

export function useActor(): AuthUser | null {
  const { user, previewRole } = useAuth()
  return useMemo(() => user ?? (previewRole ? buildPreviewUser(previewRole) : null), [user, previewRole])
}
