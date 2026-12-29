import { RefreshCw, WifiOff } from 'lucide-react'
import { Button } from '../../../shared/ui'
import { ErrorScreen } from '../components/ErrorScreen'
import { BackToDashboard } from '../components/BackToDashboard'

interface ConnectionErrorPageProps {
  variant?: 'page' | 'embedded'
  onRetry?: () => void
  hideDashboardLink?: boolean
}

export function ConnectionErrorPage({ variant = 'page', onRetry, hideDashboardLink = false }: ConnectionErrorPageProps) {
  return (
    <ErrorScreen
      variant={variant}
      icon={WifiOff}
      code="Mất kết nối"
      title="Không kết nối được máy chủ"
      message="Kiểm tra kết nối mạng hoặc xem máy chủ đã chạy chưa, rồi thử lại. Dữ liệu bạn đã lưu trước đó không bị mất."
    >
      <Button onClick={onRetry ?? (() => window.location.reload())}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại
      </Button>
      {hideDashboardLink ? null : <BackToDashboard variant="outline" />}
    </ErrorScreen>
  )
}
