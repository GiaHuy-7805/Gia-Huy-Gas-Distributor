import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'

/** Một nhóm cấu hình có tiêu đề; mọi tab dùng chung để form chia section đồng nhất. */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
