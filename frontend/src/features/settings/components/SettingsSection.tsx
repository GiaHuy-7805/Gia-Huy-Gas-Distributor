import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'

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
