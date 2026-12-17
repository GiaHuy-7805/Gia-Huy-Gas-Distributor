import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent, cn } from '../../../shared/ui'

export interface ErrorScreenProps {
  icon: LucideIcon
  /** Mã ngắn hiển thị phía trên tiêu đề, ví dụ `403`. */
  code: string
  title: string
  message: string
  /** `page`: chiếm toàn màn hình. `embedded`: nằm trong khung ứng dụng (giữ nguyên menu/header). */
  variant?: 'page' | 'embedded'
  children?: ReactNode
}

/** Khung chung cho các trang lỗi; mỗi loại lỗi có trang riêng (403, 404, hệ thống, mất kết nối). */
export function ErrorScreen({ icon: Icon, code, title, message, variant = 'page', children }: ErrorScreenProps) {
  const card = (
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
  )

  return (
    <main
      className={cn(
        'flex items-center justify-center',
        variant === 'page' ? 'min-h-screen bg-background p-4' : 'py-10',
      )}
    >
      {card}
    </main>
  )
}
