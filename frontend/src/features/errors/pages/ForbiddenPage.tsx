import { ShieldAlert } from 'lucide-react'
import { ErrorScreen } from '../components/ErrorScreen'
import { BackToDashboard } from '../components/BackToDashboard'

/** WF-16 · 403: đã đăng nhập nhưng không đủ quyền. Không phải 404: trang có tồn tại. */
export function ForbiddenPage({ variant = 'page' }: { variant?: 'page' | 'embedded' }) {
  return (
    <ErrorScreen
      variant={variant}
      icon={ShieldAlert}
      code="403"
      title="Bạn không có quyền truy cập"
      message="Tài khoản của bạn không được phép xem trang hoặc thực hiện thao tác này. Liên hệ chủ cửa hàng nếu cần cấp quyền."
    >
      <BackToDashboard />
    </ErrorScreen>
  )
}
