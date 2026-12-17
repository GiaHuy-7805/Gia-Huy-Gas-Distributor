import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Skeleton } from '../../../shared/components/Skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'

interface DashboardPanelProps {
  title: string
  /** Liên kết "Xem tất cả" (chỉ truyền khi người dùng có quyền vào trang đó). */
  viewAll?: { to: string; label: string }
  /** `true`: đang tải, hiện skeleton. */
  loading: boolean
  /** `true`: không có dữ liệu, hiện `emptyText`. */
  empty: boolean
  emptyText: string
  children: ReactNode
}

/** Khung chung cho các bảng của dashboard: tiêu đề, đang tải, trạng thái rỗng. */
export function DashboardPanel({ title, viewAll, loading, empty, emptyText, children }: DashboardPanelProps) {
  return (
    <Card aria-busy={loading}>
      <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        {viewAll ? (
          <Link to={viewAll.to} className="shrink-0 text-sm font-medium text-primary hover:underline">{viewAll.label}</Link>
        ) : null}
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3" role="status">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
            <span className="sr-only">Đang tải</span>
          </div>
        ) : empty ? (
          <p className="rounded-md bg-muted/60 px-3 py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}
