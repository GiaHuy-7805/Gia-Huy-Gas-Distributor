import type { ReactNode } from 'react'
import { Card, CardContent } from '../../../shared/ui'

/** Khung chung cho màn đăng nhập và đổi mật khẩu (ngoài App Layout). */
export function AuthScreen({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardContent className="space-y-5 p-6 sm:p-8">
          <header className="space-y-1 text-center">
            <p className="text-xs font-semibold uppercase tracking-label text-muted-foreground">Gas Gia Huy</p>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </header>
          {children}
        </CardContent>
      </Card>
    </main>
  )
}
