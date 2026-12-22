import { Ban, Banknote, CircleCheck, Container, FilePlus2, UserCheck, type LucideIcon } from 'lucide-react'
import { formatDateTime } from '../../../shared/utils/format'
import { Card, CardContent, CardHeader, CardTitle, cn } from '../../../shared/ui'
import type { OrderEvent, OrderEventType } from '../types'

/**
 * Chỉ các sự kiện có trong nghiệp vụ: tạo đơn nháp, phân công người giao, xác nhận vỏ, xác nhận tiền, hoàn thành, hủy.
 * Không có mốc "đang giao/đã giao" vì giao hàng không phải trạng thái đơn (BR-15, BR-16).
 */
const EVENT_STYLE: Record<OrderEventType, { icon: LucideIcon; tone: string }> = {
  TAO_DON: { icon: FilePlus2, tone: 'bg-status-new/10 text-status-new' },
  PHAN_CONG_GIAO: { icon: UserCheck, tone: 'bg-secondary text-secondary-foreground' },
  XAC_NHAN_VO: { icon: Container, tone: 'bg-warning-soft text-warning' },
  SUA_DON: { icon: FilePlus2, tone: 'bg-secondary text-secondary-foreground' },
  THANH_TOAN: { icon: Banknote, tone: 'bg-success-soft text-success' },
  TRA_TIEN_KHACH: { icon: Banknote, tone: 'bg-info-soft text-info' },
  HOAN_THANH: { icon: CircleCheck, tone: 'bg-status-completed/10 text-status-completed' },
  HUY: { icon: Ban, tone: 'bg-status-cancelled/10 text-status-cancelled' },
}

export function OrderTimeline({ events }: { events: readonly OrderEvent[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>Lịch sử đơn</CardTitle></CardHeader>
      <CardContent>
        <ol className="space-y-4">
          {events.map((event, index) => {
            const { icon: Icon, tone } = EVENT_STYLE[event.type]
            return (
              <li key={event.id} className="relative flex gap-3">
                {index < events.length - 1 ? <span className="absolute left-4 top-9 -ml-px h-[calc(100%-1rem)] w-px bg-border" aria-hidden="true" /> : null}
                <span className={cn('relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full', tone)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                <div className="min-w-0 pb-1">
                  <p className="text-sm">{event.description}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(event.at)} · {event.actor.fullName}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
