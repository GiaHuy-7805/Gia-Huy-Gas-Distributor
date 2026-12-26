import { Flame } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent } from '../../../shared/ui'

/** Khung chung cho màn đăng nhập và đổi mật khẩu (ngoài App Layout). */
export function AuthScreen({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-background to-primary/[0.06] p-4">
      <Card className="w-full max-w-sm shadow-md">
        <CardContent className="space-y-6 p-6 sm:p-8">
          <header className="flex flex-col items-center space-y-2 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-sm ring-1 ring-primary/20">
              <Flame className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-[11px] font-bold uppercase tracking-label text-primary">Gas Gia Huy · Nha Trang</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{title}</h1>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </header>
          {children}
        </CardContent>
      </Card>
    </main>
  )
}
