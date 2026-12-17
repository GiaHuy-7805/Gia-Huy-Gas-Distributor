import { Bell } from 'lucide-react'
import { Popover } from '../../../shared/components/Popover'

/**
 * Khung thông báo (skeleton). Backend chưa có API thông báo (UC-18 / BR-14: nợ đến hạn, tồn kho thấp) nên KHÔNG có
 * số đếm và không có thông báo giả: các dòng bên dưới chỉ là chỗ giữ vị trí và được ghi chú rõ như vậy.
 */
export function NotificationPopover() {
  return (
    <Popover
      label="Thông báo"
      triggerClassName="relative flex h-10 w-10 items-center justify-center rounded-md text-foreground transition-colors duration-fast hover:bg-muted"
      trigger={<Bell className="h-5 w-5" aria-hidden="true" />}
      panelClassName="sm:w-80"
    >
      <div className="border-b px-4 py-3">
        <p className="text-sm font-semibold">Thông báo</p>
      </div>
      <ul aria-hidden="true" className="space-y-3 px-4 py-4">
        {[0, 1, 2].map((row) => (
          <li key={row} className="flex items-center gap-3">
            <span className="h-8 w-8 shrink-0 rounded-md bg-muted" />
            <span className="flex-1 space-y-1.5">
              <span className="block h-2.5 w-3/4 rounded bg-muted" />
              <span className="block h-2.5 w-1/2 rounded bg-muted/70" />
            </span>
          </li>
        ))}
      </ul>
      <p role="status" className="border-t px-4 py-3 text-xs text-muted-foreground">
        Chưa có thông báo. Nhắc nợ đến hạn và tồn kho thấp sẽ hiển thị tại đây khi hệ thống có nguồn dữ liệu thông báo.
      </p>
    </Popover>
  )
}
