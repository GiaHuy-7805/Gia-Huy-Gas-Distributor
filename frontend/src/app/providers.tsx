import type { ReactNode } from 'react'
import { AuthProvider } from '../features/auth/AuthProvider'
import { NotificationsProvider } from '../features/notifications/NotificationsProvider'
import { env } from '../shared/config/env'
import { NotificationProvider } from '../shared/components/NotificationProvider'
import { ToastHost } from '../shared/components/ToastHost'
import { AntdThemeProvider } from '../shared/theme/AntdThemeProvider'
import { ThemeProvider } from '../shared/theme/ThemeProvider'

/** Hiện thay cho ứng dụng khi cấu hình môi trường sai: không render route nào, không có dữ liệu demo. */
function ConfigErrorScreen({ errors }: { errors: readonly string[] }) {
  return (
    <main role="alert" className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-xl space-y-4 rounded-lg border border-destructive/30 bg-card p-6 shadow-sm">
        <h1 className="text-xl font-bold text-destructive">Cấu hình ứng dụng chưa đúng</h1>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          Sửa biến môi trường (xem <code>.env.example</code> và README) rồi build lại. Ứng dụng chưa khởi chạy.
        </p>
      </div>
    </main>
  )
}

/**
 * Nơi gom mọi provider toàn cục. Thêm provider mới ở đây, không rải rác trong App.
 *
 * Ranh giới trách nhiệm:
 * - `ToastHost`: toast tạm thời DUY NHẤT (một viewport). `useToast`, `useNotify`, `useToastHost` đều dùng nó.
 * - `NotificationProvider`: chỉ giữ API `useNotify`, chuyển tiếp sang ToastHost nên phải nằm bên trong ToastHost.
 * - `NotificationsProvider` (số nhiều, features/notifications): thông báo nghiệp vụ lưu trữ (nhắc nợ, tồn thấp),
 *   cần phiên đăng nhập; KHÔNG phải toast.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  if (env.configErrors.length > 0) {
    return (
      <ThemeProvider>
        <AntdThemeProvider>
          <ConfigErrorScreen errors={env.configErrors} />
        </AntdThemeProvider>
      </ThemeProvider>
    )
  }
  return (
    <ThemeProvider>
      <AntdThemeProvider>
        <ToastHost>
          <NotificationProvider>
            <AuthProvider>
              <NotificationsProvider>{children}</NotificationsProvider>
            </AuthProvider>
          </NotificationProvider>
        </ToastHost>
      </AntdThemeProvider>
    </ThemeProvider>
  )
}