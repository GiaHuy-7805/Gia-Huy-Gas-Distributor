import { Construction } from 'lucide-react'
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui'

interface PlaceholderPageProps {
  title: string
  description?: string
  /** Mã wireframe, ví dụ `WF-09`. */
  screenCode?: string
  /** Mã use case, ví dụ `UC-09, UC-10`. */
  useCases?: string
  /** Vai trò được phép truy cập (chỉ để thông tin; quyền thật do backend kiểm tra). */
  roles?: readonly string[]
  /** Căn giữa toàn màn hình, dùng cho trang ngoài khung chính (đăng nhập, đổi mật khẩu). */
  standalone?: boolean
}

/** Trang giữ chỗ: nói rõ chức năng chưa được triển khai, không giả vờ hoàn chỉnh. */
export function PlaceholderPage({
  title,
  description,
  screenCode,
  useCases,
  roles,
  standalone = false,
}: PlaceholderPageProps) {
  const card = (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
            <Construction className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <CardTitle className="text-xl">{title}</CardTitle>
            <CardDescription>Trang giữ chỗ — chưa triển khai</CardDescription>
          </div>
          <Badge variant="warning" className="ml-auto shrink-0">Chưa triển khai</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        <dl className="grid gap-3 text-sm sm:grid-cols-[8rem_1fr]">
          {screenCode ? (
            <>
              <dt className="font-semibold text-muted-foreground">Màn hình</dt>
              <dd>{screenCode}</dd>
            </>
          ) : null}
          {useCases ? (
            <>
              <dt className="font-semibold text-muted-foreground">Use case</dt>
              <dd>{useCases}</dd>
            </>
          ) : null}
          {roles ? (
            <>
              <dt className="font-semibold text-muted-foreground">Vai trò</dt>
              <dd className="flex flex-wrap gap-1.5">
                {roles.map((role) => (
                  <Badge key={role} variant="secondary">{role}</Badge>
                ))}
              </dd>
            </>
          ) : null}
        </dl>
      </CardContent>
    </Card>
  )

  if (!standalone) return card
  return <main className="flex min-h-screen items-center justify-center bg-background p-4">{card}</main>
}
