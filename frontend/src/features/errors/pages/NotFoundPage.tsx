import { ArrowLeft, FileQuestion } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../shared/ui'
import { ErrorScreen } from '../components/ErrorScreen'
import { BackToDashboard } from '../components/BackToDashboard'

/** WF-16 · 404: đường dẫn hoặc dữ liệu không tồn tại. */
export function NotFoundPage({ variant = 'page' }: { variant?: 'page' | 'embedded' }) {
  const navigate = useNavigate()
  return (
    <ErrorScreen
      variant={variant}
      icon={FileQuestion}
      code="404"
      title="Không tìm thấy trang"
      message="Đường dẫn không tồn tại hoặc đã được di chuyển."
    >
      <BackToDashboard />
      <Button variant="outline" onClick={() => navigate(-1)}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Quay lại
      </Button>
    </ErrorScreen>
  )
}
