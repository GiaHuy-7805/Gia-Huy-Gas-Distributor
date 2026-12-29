import { useEffect, useState } from 'react'
import { env } from '../../../shared/config/env'
import { hasPermission } from '../../auth/permissions'
import { useAuth } from '../../auth/useAuth'
import { setMockActor } from '../mocks/staffMock'
import { DEFAULT_PREVIEW_VIEWER_ID, PREVIEW_VIEWERS, type PreviewViewer } from '../mocks/previewViewers'
import { USER_PERMISSIONS } from '../types'

export interface StaffViewer {
  id: string | null
  canRead: boolean
  canWrite: boolean
  isPreview: boolean
  previewOptions: readonly PreviewViewer[]
  previewId: string
  setPreviewId: (id: string) => void
}

export function useStaffViewer(): StaffViewer {
  const { user } = useAuth()
  const [previewId, setPreviewId] = useState(DEFAULT_PREVIEW_VIEWER_ID)

  const preview = !user && env.useMock ? (PREVIEW_VIEWERS.find((viewer) => viewer.id === previewId) ?? null) : null
  const id = user?.id ?? preview?.id ?? null

  useEffect(() => {
    setMockActor(id)
    return () => setMockActor(null)
  }, [id])

  const permissions = user ? user.permissions : (preview?.permissions ?? [])
  const has = (code: string) => (user ? hasPermission(user, code) : permissions.includes(code))

  return {
    id,
    canRead: has(USER_PERMISSIONS.read),
    canWrite: has(USER_PERMISSIONS.write),
    isPreview: preview !== null,
    previewOptions: PREVIEW_VIEWERS,
    previewId,
    setPreviewId,
  }
}
