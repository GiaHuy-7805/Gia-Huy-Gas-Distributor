import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarOff,
  Cylinder,
  Flame,
  Package,
  PackagePlus,
  ReceiptText,
  ShoppingCart,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { can } from '../../auth/permissions'
import type { AuthUser } from '../../auth/types'
import { payrollService, type LeaveSlot } from '../../payroll/services/payrollService'
import { orderDetailPath, ROUTE_PATHS } from '../../../shared/config/paths'
import { Skeleton } from '../../../shared/components/Skeleton'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { KpiCard } from '../components/KpiCard'
import { RevenueChart } from '../components/RevenueChart'
import { TrendText } from '../components/TrendText'
import type { ManagementDashboard } from '../types'
import { describeDueDate, toDateKey } from '../utils/dates'
import { viewAllLink } from '../utils/viewAllLink'

type AlertFilter = 'all' | 'debts' | 'stock' | 'shells'

interface UnifiedAlert {
  id: string
  kind: 'debts' | 'stock' | 'shells' | 'leaves'
  severity: 'danger' | 'warning' | 'info'
  title: string
  detail: string
  meta: string
  to: string
}

/**
 * Dashboard quản lý theo đúng bố cục Light Blue / Dark Blue đã chốt:
 * 1) 4 thẻ KPI (Doanh thu hôm nay, Đơn hàng hôm nay, Công nợ cần thu, Tồn kho hiện tại)
 * 2) Hàng giữa 2 cột (8/4): Biểu đồ doanh thu Orange | Tình trạng đơn hàng (Donut) + Thao tác nhanh
 * 3) Hàng dưới 2 cột (7/5): Đơn hàng gần đây | Cảnh báo quan trọng
 */
export function ManagementView({ data, user }: { data: ManagementDashboard | null; user: AuthUser | null }) {
  const today = data ? toDateKey(data.meta.asOf) : ''
  const show = (permission: string) => can(user, { permissions: [permission] })

  const [alertFilter, setAlertFilter] = useState<AlertFilter>('all')
  const [todayLeaves, setTodayLeaves] = useState<LeaveSlot[]>([])

  useEffect(() => {
    let cancelled = false
    payrollService
      .getTodayLeaves()
      .then((list) => {
        if (!cancelled) setTodayLeaves(list)
      })
      .catch(() => {
        // Không làm lỗi Dashboard nếu chưa có API bảng lương ở chế độ mock.
      })
    return () => {
      cancelled = true
    }
  }, [])

  const debtLink = viewAllLink(user, ROUTE_PATHS.debts, 'Xem tất cả')
  const shellLink = viewAllLink(user, ROUTE_PATHS.containers, 'Xem tất cả')
  const orderLink = viewAllLink(user, ROUTE_PATHS.orders, 'Xem tất cả')
  const stockLink = viewAllLink(user, ROUTE_PATHS.inventory, 'Xem tất cả')

  const draftCount = data?.todayOrders.draft ?? 0
  const completedCount = data?.todayOrders.completed ?? 0
  const cancelledRecentCount = data ? data.recentOrders.filter((o) => o.status === 'HUY').length : 0
  const totalOrdersCount = data ? data.todayOrders.total : 0
  const overdueCount = data?.debts.overdueCount ?? 0
  const lowStockCount = data?.stock.belowMinimumCount ?? 0

  const orderStatusSegments = [
    { name: 'Chờ xác nhận', value: draftCount, color: 'hsl(var(--warning))', dotClass: 'bg-warning' },
    { name: 'Hoàn thành', value: completedCount, color: 'hsl(var(--success))', dotClass: 'bg-success' },
    { name: 'Đã hủy (gần đây)', value: cancelledRecentCount, color: 'hsl(var(--destructive))', dotClass: 'bg-destructive' },
  ]
  const donutData = orderStatusSegments.filter((s) => s.value > 0)

  const quickActionItems = [
    {
      show: show('ORDER_WRITE'),
      to: `${ROUTE_PATHS.orders}?create=1`,
      icon: ShoppingCart,
      label: 'Tạo đơn hàng',
      highlight: true,
    },
    {
      show: can(user, { roles: ['ADMIN', 'MANAGER'] }),
      to: ROUTE_PATHS.productNew,
      icon: PackagePlus,
      label: 'Thêm sản phẩm',
      highlight: false,
    },
    {
      show: show('CUSTOMER_WRITE'),
      to: ROUTE_PATHS.customerNew,
      icon: UserPlus,
      label: 'Thêm khách hàng',
      highlight: false,
    },
    {
      show: show('REPORT_READ'),
      to: ROUTE_PATHS.reports,
      icon: BarChart3,
      label: 'Xem báo cáo',
      highlight: false,
    },
  ].filter((item) => item.show)

  // Tổng hợp danh sách Cảnh báo quan trọng từ dữ liệu thật (nghỉ phép hôm nay, tồn kho, công nợ, vỏ mượn)
  const unifiedAlerts: UnifiedAlert[] = []
  for (const leave of todayLeaves) {
    unifiedAlerts.push({
      id: `leave-${leave.id}`,
      kind: 'leaves',
      severity: 'info',
      title: `Hôm nay nghỉ phép: ${leave.fullName}`,
      detail: `${leave.status === 'PAID_LEAVE' ? 'Nghỉ có lương' : 'Nghỉ không lương'}${leave.note ? ` · ${leave.note}` : ''}`,
      meta: 'Lịch nghỉ',
      to: `${ROUTE_PATHS.payroll}?tab=leaves`,
    })
  }
  if (data) {
    if (show('INVENTORY_READ')) {
      for (const item of data.lowStock) {
        unifiedAlerts.push({
          id: `stock-${item.productId}`,
          kind: 'stock',
          severity: item.stock <= Math.max(1, Math.floor(item.minimum / 2)) ? 'danger' : 'warning',
          title: `Thiếu tồn kho: ${item.name}`,
          detail: `Chỉ còn ${formatQuantity(item.stock)} (tối thiểu ${formatQuantity(item.minimum)})`,
          meta: 'Kho hàng',
          to: ROUTE_PATHS.inventory,
        })
      }
    }
    if (show('PAYMENT_READ')) {
      for (const item of data.dueDebts) {
        const overdue = item.dueDate < today
        unifiedAlerts.push({
          id: `debt-${item.customerId}-${item.dueDate}`,
          kind: 'debts',
          severity: overdue ? 'danger' : 'warning',
          title: `${overdue ? 'Công nợ quá hạn' : 'Công nợ đến hạn'}: ${item.customerName}`,
          detail: `Còn nợ ${formatVnd(item.amount)}`,
          meta: describeDueDate(item.dueDate, today),
          to: ROUTE_PATHS.customerDetail(item.customerId),
        })
      }
    }
    if (show('SHELL_READ')) {
      for (const item of data.borrowedShells) {
        unifiedAlerts.push({
          id: `shell-${item.customerId}`,
          kind: 'shells',
          severity: 'info',
          title: `Vỏ đang mượn: ${item.customerName}`,
          detail: `Đang mượn ${formatQuantity(item.shellCount)} vỏ`,
          meta: `Từ ${formatDate(`${item.since}T00:00:00+07:00`)}`,
          to: ROUTE_PATHS.customerDetail(item.customerId),
        })
      }
    }
  }

  const visibleAlerts =
    alertFilter === 'all' ? unifiedAlerts : unifiedAlerts.filter((alert) => alert.kind === alertFilter)

  const alertViewAll =
    alertFilter === 'stock'
      ? stockLink
      : alertFilter === 'shells'
        ? shellLink
        : debtLink ?? stockLink ?? shellLink

  const revenuePositive = (data?.todayRevenue.changePercent ?? 0) >= 0

  return (
    <div className="space-y-5">
      {/* 1. Hàng KPI 4 thẻ phối 4 sắc loãng hài hòa (Teal, Orange, Indigo, Sky) */}
      <section aria-label="Chỉ số tổng quan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Doanh thu hôm nay"
          icon={Wallet}
          tone="teal"
          sparkline={revenuePositive ? 'up' : 'down'}
          value={data ? formatVnd(data.todayRevenue.amount) : null}
          caption={data ? <TrendText trend={data.todayRevenue} against="hôm qua" /> : undefined}
        />
        <KpiCard
          title="Đơn hàng hoàn thành"
          icon={ShoppingCart}
          tone="accent"
          sparkline="up"
          value={data ? formatQuantity(data.todayOrders.completed) : null}
          caption={
            data
              ? `${formatQuantity(data.todayOrders.total)} đơn hôm nay · ${formatQuantity(draftCount)} chờ xử lý`
              : undefined
          }
        />
        <KpiCard
          title="Công nợ cần thu"
          icon={AlertCircle}
          tone={overdueCount > 0 ? 'danger' : 'indigo'}
          sparkline={overdueCount > 0 ? 'down' : 'up'}
          value={data ? formatVnd(data.debts.totalAmount) : null}
          caption={
            data
              ? `${formatQuantity(data.debts.customerCount)} khách · ${formatQuantity(overdueCount)} quá hạn`
              : undefined
          }
        />
        <KpiCard
          title="Tồn kho hiện tại"
          icon={Package}
          tone="sky"
          sparkline={lowStockCount > 0 ? 'down' : 'steady'}
          value={
            data
              ? `${formatQuantity(data.stock.fullCylinders)} / ${formatQuantity(data.stock.emptyShells)}`
              : null
          }
          caption={
            data
              ? lowStockCount > 0
                ? `${formatQuantity(lowStockCount)} mặt hàng dưới mức tối thiểu`
                : 'Bình đầy / Vỏ rỗng ổn định'
              : undefined
          }
        />
      </section>

      {/* 2. Hàng giữa: Biểu đồ doanh thu (8 cols) + Tình trạng đơn hàng & Thao tác nhanh (4 cols) */}
      <div className="grid gap-4 lg:grid-cols-12">
        {show('REPORT_READ') ? (
          <div className="flex flex-col lg:col-span-8">
            <RevenueChart revenue={data ? data.revenue : null} className="h-full" />
          </div>
        ) : null}

        <div className={cn('flex flex-col gap-4', show('REPORT_READ') ? 'lg:col-span-4' : 'lg:col-span-12')}>
          {/* 2A. Biểu đồ tròn Tình trạng đơn hàng */}
          <Card aria-busy={!data}>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
                Tình trạng đơn hàng
              </CardTitle>
              {orderLink ? (
                <Link to={orderLink.to} className="text-xs font-semibold text-primary hover:underline">
                  Xem chi tiết →
                </Link>
              ) : null}
            </CardHeader>
            <CardContent className="pt-1">
              {!data ? (
                <div className="flex items-center gap-4 py-3">
                  <Skeleton className="h-28 w-28 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-4 w-3/5" />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 min-[380px]:flex-row">
                  <div className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData.length > 0 ? donutData : [{ name: 'Chưa có đơn', value: 1, color: 'hsl(var(--muted))' }]}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={38}
                          outerRadius={54}
                          paddingAngle={donutData.length > 1 ? 3 : 0}
                          stroke="none"
                        >
                          {(donutData.length > 0 ? donutData : [{ name: 'Chưa có đơn', value: 1, color: 'hsl(var(--muted))' }]).map(
                            (entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ),
                          )}
                        </Pie>
                        {donutData.length > 0 ? (
                          <Tooltip
                            formatter={(val) => [`${formatQuantity(Number(val ?? 0))} đơn`, '']}
                            contentStyle={{
                              backgroundColor: 'hsl(var(--popover))',
                              borderColor: 'hsl(var(--border))',
                              borderRadius: '0.75rem',
                              fontSize: '12px',
                              color: 'hsl(var(--popover-foreground))',
                            }}
                          />
                        ) : null}
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xl font-extrabold tabular-nums text-foreground">
                        {formatQuantity(totalOrdersCount)}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">Tổng đơn</span>
                    </div>
                  </div>

                  <div className="w-full min-w-0 flex-1 space-y-2">
                    {orderStatusSegments.map((seg) => (
                      <div key={seg.name} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                          <span className={cn('h-2 w-2 shrink-0 rounded-full', seg.dotClass)} aria-hidden="true" />
                          <span className="truncate">{seg.name}</span>
                        </span>
                        <span className="font-bold tabular-nums text-foreground">{formatQuantity(seg.value)}</span>
                      </div>
                    ))}
                    <p className="border-t border-border/70 pt-1.5 text-[11px] text-muted-foreground">
                      Giao tận nơi: <strong className="text-foreground">{formatQuantity(data.todayOrders.delivery)}</strong> · Tại quầy:{' '}
                      <strong className="text-foreground">{formatQuantity(data.todayOrders.counter)}</strong>
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2B. Thao tác nhanh — thẻ xanh biển chuyển sắc sang trọng kèm watermark ngọn lửa mờ + 4 ô kính mờ */}
          {quickActionItems.length > 0 ? (
            <section
              aria-label="Thao tác nhanh"
              className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1B64AC] via-[#2477C2] to-[#154C87] p-4 text-white shadow-md dark:border dark:border-primary/25 dark:from-[#0F355E] dark:via-[#15467A] dark:to-[#0C294A]"
            >
              <Flame
                className="pointer-events-none absolute -bottom-5 -right-4 h-32 w-32 text-white/[0.07]"
                aria-hidden="true"
              />
              <div className="relative z-10 mb-3 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold leading-snug">Thao tác nhanh</h2>
                  <p className="text-xs text-white/75">Thực hiện các nghiệp vụ thường dùng</p>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur-xs">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {quickActionItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      className={cn(
                        'group flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-all duration-fast hover:-translate-y-0.5',
                        item.highlight
                          ? 'border-accent/60 bg-gradient-to-b from-accent to-[hsl(18_94%_48%)] text-white shadow-[0_4px_12px_-2px_hsl(var(--accent)/0.5)] hover:brightness-105'
                          : 'border-white/15 bg-white/10 text-white backdrop-blur-xs hover:bg-white/20',
                      )}
                    >
                      <Icon className="h-4 w-4 transition-transform group-hover:scale-110" aria-hidden="true" />
                      <span className="text-[11px] font-semibold leading-tight">{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            </section>
          ) : null}
        </div>
      </div>

      {/* 3. Hàng dưới: Đơn hàng gần đây (7 cols) + Cảnh báo quan trọng (5 cols) */}
      <div className="grid gap-4 lg:grid-cols-12">
        {show('ORDER_READ') ? (
          <Card className="overflow-hidden lg:col-span-7">
            <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ReceiptText className="h-4 w-4 text-primary" aria-hidden="true" />
                Đơn hàng gần đây
              </CardTitle>
              {orderLink ? (
                <Link to={orderLink.to} className="text-xs font-semibold text-primary hover:underline">
                  {orderLink.label} →
                </Link>
              ) : null}
            </CardHeader>
            <CardContent className="p-0">
              {!data ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">Đang tải đơn hàng…</p>
              ) : data.recentOrders.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">Chưa có đơn hàng nào hôm nay.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Mã đơn</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead className="hidden sm:table-cell">Ngày đặt</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentOrders.slice(0, 6).map((item) => (
                      <TableRow key={item.orderId}>
                        <TableCell>
                          <Link
                            to={orderDetailPath(item.orderId)}
                            className="whitespace-nowrap font-mono text-xs font-bold text-primary hover:underline"
                          >
                            {item.code}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-[7.5rem] truncate font-medium sm:max-w-[10rem]">{item.customerName}</TableCell>
                        <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground tabular-nums sm:table-cell">
                          {formatDate(item.createdAt)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">
                          {formatVnd(item.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell className="hidden text-right sm:table-cell">
                          <Link
                            to={orderDetailPath(item.orderId)}
                            className="whitespace-nowrap text-xs font-semibold text-primary hover:underline"
                          >
                            Xem →
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        ) : null}

        <Card className="overflow-hidden lg:col-span-5">
          <CardHeader className="space-y-2.5 pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                Cảnh báo quan trọng
              </CardTitle>
              {alertViewAll ? (
                <Link to={alertViewAll.to} className="text-xs font-semibold text-primary hover:underline">
                  {alertViewAll.label} →
                </Link>
              ) : null}
            </div>

            <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-muted/75 p-1 sm:inline-flex" role="tablist" aria-label="Lọc cảnh báo">
              {(
                [
                  { id: 'all', label: 'Tất cả', count: unifiedAlerts.length },
                  { id: 'debts', label: 'Công nợ', count: data?.dueDebts.length ?? 0 },
                  { id: 'stock', label: 'Tồn kho', count: data?.lowStock.length ?? 0 },
                  { id: 'shells', label: 'Vỏ mượn', count: data?.borrowedShells.length ?? 0 },
                ] as const
              ).map((tab) => {
                const selected = alertFilter === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setAlertFilter(tab.id)}
                    className={cn(
                      'flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-all',
                      selected ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span className="truncate">{tab.label}</span>
                    {tab.count > 0 ? (
                      <span
                        className={cn(
                          'rounded-full px-1.5 text-[10px] font-bold tabular-nums',
                          selected ? 'bg-primary/15 text-primary' : 'bg-muted-foreground/20 text-foreground',
                        )}
                      >
                        {tab.count}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </CardHeader>

          <CardContent className="space-y-2 pt-0">
            {!data ? (
              <div className="space-y-2 py-2">
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            ) : visibleAlerts.length === 0 ? (
              <p className="rounded-xl bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
                Không có cảnh báo nào cần xử lý.
              </p>
            ) : (
              visibleAlerts.slice(0, 5).map((alert) => (
                <Link
                  key={alert.id}
                  to={alert.to}
                  className="group flex items-start gap-3 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 transition-colors hover:border-primary/35 hover:bg-muted/60"
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                      alert.severity === 'danger' && 'bg-destructive/15 text-destructive',
                      alert.severity === 'warning' && 'bg-warning-soft text-warning',
                      alert.severity === 'info' && 'bg-info-soft text-info',
                    )}
                  >
                    {alert.kind === 'leaves' ? (
                      <CalendarOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : alert.kind === 'shells' ? (
                      <Cylinder className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : alert.severity === 'danger' ? (
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-foreground group-hover:text-primary">{alert.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{alert.detail}</p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-muted-foreground">
                    {alert.meta}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
