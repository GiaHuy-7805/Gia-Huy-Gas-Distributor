import { FlaskConical } from 'lucide-react'
import { env } from '../../../shared/config/env'
import { Alert } from '../../../shared/ui'
import { PreviewRoleSelect } from '../../auth/components/PreviewRoleSelect'
import { useEffectiveRole } from '../../auth/useEffectiveRole'

/** Báo rõ dữ liệu demo và cho chọn vai trò xem thử khi chưa có đăng nhập thật. */
export function ProductsDemoBanner() {
  const { isPreview, previewRole, setPreviewRole } = useEffectiveRole()
  if (!env.useMock) return null
  return (
    <Alert variant="warning" title="Dữ liệu demo">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
          Sản phẩm, giá và tồn đều là dữ liệu mẫu (VITE_USE_MOCK=true), không phải số liệu thực. Dữ liệu mất khi tải lại trang.
        </p>
        {isPreview ? <PreviewRoleSelect value={previewRole} onChange={setPreviewRole} /> : null}
      </div>
      {isPreview ? <p className="mt-1">Chưa có đăng nhập thật (làm ở B1), nên vai trò chỉ để xem thử giao diện; không phải bảo mật.</p> : null}
    </Alert>
  )
}
