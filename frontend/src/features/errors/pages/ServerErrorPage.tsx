import { RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '../../../shared/ui'
import { ErrorScreen } from '../components/ErrorScreen'
import { BackToDashboard } from '../components/BackToDashboard'

interface ServerErrorPageProps {
  variant?: 'page' | 'embedded'
  /** Chi tiết kỹ thuật, chỉ hiển thị khi chạy dev; không bao giờ đưa dữ liệu nhạy cảm vào đây. */
  detail?: string | null
  onRetry?: () => void
}

/** WF-16 · Lỗi hệ thống (5xx, lỗi không xác định, lỗi hiển thị trang). */
export function ServerErrorPage({ variant = 'page', detail, onRetry }: ServerErrorPageProps) {
  return (
    <ErrorScreen
      variant={variant}
      icon={TriangleAlert}
      code="Lỗi hệ thống"
      title="Đã xảy ra sự cố"
      message="Hệ thống gặp lỗi khi xử lý yêu cầu. Hãy thử lại; nếu lỗi lặp lại, vui lòng báo cho quản trị viên."
    >
      {import.meta.env.DEV && detail ? (
        <p className="w-full break-words rounded-md bg-muted p-3 text-left font-mono text-xs text-muted-foreground">{detail}</p>
      ) : null}
      <Button onClick={onRetry ?? (() => window.location.reload())}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại
      </Button>
      <BackToDashboard variant="outline" />
    </ErrorScreen>
  )
}
