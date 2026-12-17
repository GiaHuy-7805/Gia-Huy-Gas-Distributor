import { RefreshCw, TriangleAlert } from 'lucide-react'
import { ApiError, CLIENT_ERROR_CODES } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { Badge, Button, Card, CardContent } from '../../../shared/ui'

/** Báo rõ số liệu trên trang là mô phỏng, không phải số liệu cửa hàng. */
export function SimulatedDataNotice() {
  return (
    <div role="note" className="mb-6 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-soft/40 p-3 text-sm">
      <Badge variant="warning" className="shrink-0">DEMO</Badge>
      <p className="text-muted-foreground">
        Mọi số liệu trên trang này là <strong className="text-foreground">dữ liệu mô phỏng</strong>, không phải số liệu của cửa hàng.
        Backend chưa có API dashboard.
      </p>
    </div>
  )
}

export function DashboardError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const notImplemented = error instanceof ApiError && error.code === CLIENT_ERROR_CODES.notImplemented
  return (
    <Card role="alert">
      <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <TriangleAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold">Không tải được số liệu tổng quan</p>
          <p className="text-sm text-muted-foreground">{getErrorMessage(error)}</p>
          {notImplemented ? (
            <p className="text-sm text-muted-foreground">Backend chưa có API dashboard. Đặt <code className="font-mono text-xs">VITE_USE_MOCK=true</code> để xem dữ liệu mô phỏng.</p>
          ) : null}
        </div>
        <Button type="button" variant="outline" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Thử lại
        </Button>
      </CardContent>
    </Card>
  )
}

/** Người dùng không có quyền xem dashboard nào (không nên xảy ra với 4 vai trò chuẩn). */
export function NoDashboardAccess() {
  return (
    <Card>
      <CardContent className="p-6 text-center text-sm text-muted-foreground">
        Tài khoản của bạn chưa có số liệu tổng quan. Hãy dùng menu bên trái để vào các chức năng được phép.
      </CardContent>
    </Card>
  )
}
