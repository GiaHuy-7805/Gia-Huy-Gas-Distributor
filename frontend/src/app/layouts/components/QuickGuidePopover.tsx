import { ArrowRight, CheckCircle2, ClipboardList, HelpCircle, Truck, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTE_PATHS } from '../../../shared/config/paths'

const STEPS = [
  {
    num: '1',
    title: 'Lập đơn hàng (Đơn nháp)',
    desc: 'Chọn khách, thêm gas / gạo / nước / bếp hoặc linh kiện. In hóa đơn tạm tính đưa người giao.',
    to: `${ROUTE_PATHS.orders}?create=1`,
    cta: 'Tạo đơn ngay',
    icon: ClipboardList,
  },
  {
    num: '2',
    title: 'Xác nhận vỏ & tiền 1 bước',
    desc: 'Khi giao xong, bấm vào đơn nháp để chốt vỏ (đổi/mượn/thu mua) và tiền mặt thu về.',
    to: `${ROUTE_PATHS.orders}?status=NHAP`,
    cta: 'Xem đơn nháp',
    icon: CheckCircle2,
  },
  {
    num: '3',
    title: 'Thu nợ & thu hồi vỏ mượn',
    desc: 'Mọi khoản khách nợ tiền và vỏ đang mượn đều tập trung tại trang Khách hàng.',
    to: `${ROUTE_PATHS.customers}?tab=debts`,
    cta: 'Mở công nợ',
    icon: Users,
  },
  {
    num: '4',
    title: 'Chốt ca cuối ngày & Báo cáo',
    desc: 'Đối soát tiền nộp két, vỏ mang về theo từng người giao và xem hiệu suất thưởng cuối năm.',
    to: `${ROUTE_PATHS.reports}?tab=shippers`,
    cta: 'Chốt giao nhận',
    icon: Truck,
  },
] as const

/** Nút "?" trên thanh tiêu đề giúp người dùng mới nắm ngay 4 bước vận hành chính của đại lý. */
export function QuickGuidePopover() {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Hướng dẫn sử dụng nhanh"
        title="Hướng dẫn nhanh (4 bước vận hành)"
        className="flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast hover:bg-muted hover:text-foreground"
      >
        <HelpCircle className="h-5 w-5" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Hướng dẫn sử dụng nhanh"
          className="fixed inset-x-3 top-[3.75rem] z-50 max-h-[calc(100dvh-4.75rem)] overflow-y-auto rounded-xl border border-border/80 bg-card p-4 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"
        >
          <div className="flex items-start justify-between gap-2 border-b pb-2.5">
            <div>
              <p className="text-sm font-bold text-foreground">Hướng dẫn nhanh — 4 bước vận hành</p>
              <p className="text-xs text-muted-foreground">Quy trình chuẩn của Đại lý Gas Gia Huy</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng hướng dẫn"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <ol className="mt-3 space-y-2.5">
            {STEPS.map((step) => {
              const Icon = step.icon
              return (
                <li key={step.num} className="rounded-lg border border-border/70 bg-muted/20 p-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {step.num}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                        <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.desc}</p>
                      <Link
                        to={step.to}
                        onClick={() => setOpen(false)}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        {step.cta} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      ) : null}
    </div>
  )
}
