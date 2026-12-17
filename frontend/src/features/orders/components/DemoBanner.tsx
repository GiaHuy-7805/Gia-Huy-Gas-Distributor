import { FlaskConical } from 'lucide-react'
import { Alert } from '../../../shared/ui'
import { PreviewRoleSelect } from '../../auth/components/PreviewRoleSelect'
import type { Role } from '../../auth/types'

interface DemoBannerProps {
  /** Có phiên đăng nhập thật hay chưa. Chưa có thì cho chọn vai trò xem thử. */
  isPreviewRole: boolean
  previewRole: Role
  onPreviewRole: (role: Role) => void
}

/** Báo rõ dữ liệu demo (mock) và, khi chưa có đăng nhập thật, cho chọn vai trò để thử quyền. */
export function DemoBanner({ isPreviewRole, previewRole, onPreviewRole }: DemoBannerProps) {
  return (
    <Alert variant="warning" title="Dữ liệu demo">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
          Khách, tồn kho, giá, hạn mức và mức cọc đều là dữ liệu mẫu (VITE_USE_MOCK=true), không phải số liệu thực. Dữ liệu mất khi tải lại trang.
        </p>
        {isPreviewRole ? <PreviewRoleSelect value={previewRole} onChange={onPreviewRole} /> : null}
      </div>
      {isPreviewRole ? <p className="mt-1">Chưa có đăng nhập thật (làm ở B1), nên vai trò này chỉ để xem thử giao diện; không phải bảo mật.</p> : null}
    </Alert>
  )
}
