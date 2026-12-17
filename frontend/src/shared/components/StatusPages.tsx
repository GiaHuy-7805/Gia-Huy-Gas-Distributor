import { FileQuestion, Loader2, ShieldAlert, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { Button, Card, CardContent } from '../ui'

interface StatusScreenProps {
  icon: LucideIcon
  code: string
  title: string
  message: string
  children?: ReactNode
}

function StatusScreen({ icon: Icon, code, title, message, children }: StatusScreenProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md text-center">
        <CardContent className="flex flex-col items-center gap-4 p-8">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="text-xs font-semibold uppercase tracking-label text-muted-foreground">{code}</p>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>
        </CardContent>
      </Card>
    </main>
  )
}

/** WF-16 · 404 */
export function NotFoundPage() {
  return (
    <StatusScreen icon={FileQuestion} code="404" title="Không tìm thấy trang" message="Đường dẫn không tồn tại hoặc đã được di chuyển.">
      <Button asChild><Link to="/">Về trang chủ</Link></Button>
    </StatusScreen>
  )
}

/** WF-16 · 403 */
export function ForbiddenPage() {
  return (
    <StatusScreen icon={ShieldAlert} code="403" title="Bạn không có quyền truy cập" message="Tài khoản của bạn không được phép xem trang này. Liên hệ chủ cửa hàng nếu cần cấp quyền.">
      <Button asChild><Link to="/">Về trang chủ</Link></Button>
    </StatusScreen>
  )
}

/** WF-16 · lỗi hệ thống. Dùng làm `errorElement` của router. */
export function RouteErrorPage() {
  const error = useRouteError()
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : null

  return (
    <StatusScreen icon={TriangleAlert} code="Lỗi hệ thống" title="Đã xảy ra sự cố" message="Trang không tải được. Hãy thử tải lại; nếu lỗi lặp lại, vui lòng báo cho quản trị viên.">
      {import.meta.env.DEV && detail ? (
        <p className="w-full break-words rounded-md bg-muted p-3 text-left font-mono text-xs text-muted-foreground">{detail}</p>
      ) : null}
      <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
      <Button variant="outline" asChild><Link to="/">Về trang chủ</Link></Button>
    </StatusScreen>
  )
}

/** Hiển thị trong lúc tải chunk trang (lazy loading). */
export function LoadingScreen({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" role="status" aria-live="polite">
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  )
}
