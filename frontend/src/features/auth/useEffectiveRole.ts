import { useSyncExternalStore } from 'react'
import { env } from '../../shared/config/env'
import { getPrimaryRole } from './permissions'
import type { Role } from './types'
import { useAuth } from './useAuth'

export const PREVIEW_ROLES: readonly Role[] = ['MANAGER', 'ADMIN']

let previewRole: Role = 'MANAGER'
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setPreviewRole(role: Role) {
  previewRole = role
  listeners.forEach((listener) => listener())
}

export interface EffectiveRole {
  role: Role | null
  isPreview: boolean
  previewRole: Role
  setPreviewRole: (role: Role) => void
}

export function useEffectiveRole(): EffectiveRole {
  const { user } = useAuth()
  const selected = useSyncExternalStore(subscribe, () => previewRole)
  const realRole = getPrimaryRole(user)
  const isPreview = realRole === null && env.useMock
  return { role: realRole ?? (isPreview ? selected : null), isPreview, previewRole: selected, setPreviewRole }
}
