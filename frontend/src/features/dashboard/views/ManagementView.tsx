import { ArrowRight, CheckCircle2, Package, PackagePlus, PlusCircle, ShoppingCart, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { can } from '../../auth/permissions'
import type { AuthUser } from '../../auth/types'
import { orderDetailPath, ROUTE_PATHS } from '../../../shared/config/paths'
import { Badge, Card, CardContent, CardHeader, CardTitle, cn, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { KpiCard } from '../components/KpiCard'
import { RevenueChart } from '../components/RevenueChart'
import { TrendText } from '../components/TrendText'
import type { ManagementDashboard } from '../types'
import { describeDueDate, toDateKey } from '../utils/dates'
import { viewAllLink } from '../utils/viewAllLink'

type AttentionTab = 'debts' | 'shells' | 'stock'

/**
 * Dashboard tinh gọn cho ADMIN & MANAGER:
 * 1) 4 thẻ thao tác nhanh giúp người dùng mới biết bấm vào đâu ngay lập tức
 * 2) 4 chỉ số tổng quan gọn gàng
 * 3) Biểu đồ doanh thu mượt
 * 4) 2 khung dưới cân đối: Đơn hàng gần đây (bấm mở chi tiết) + Cần xử lý ngay (gom 3 tab Nợ / Vỏ / Tồn thấp)
 */
export function ManagementView({ data, user }: { data: ManagementDashboard | null; user: AuthUser | null }) {
  const today = data ? toDateKey(data.meta.asOf) : ''
  const show = (permission: string) => can(user, { permissions: [permission] })

  const [attentionTab, setAttentionTab] = useState<AttentionTab>('debts')

  const debtLink = viewAllLink(user, ROUTE_PATHS.debts, 'Xem tất cả công nợ')
  const shellLink = viewAllLink(user, ROUTE_PATHS.containers, 'Xem tất cả vỏ mượn')
  const orderLink = viewAllLink(user, ROUTE_PATHS.orders, 'Xem tất cả đơn')
  const stockLink = viewAllLink(user, ROUTE_PATHS.inventory, 'Đi tới Kho')

  const draftCount = data?.todayOrders.draft ?? 0
  const overdueCount = data?.debts.overdueCount ?? 0
  const lowStockCount = data?.stock.belowMinimumCount ?? 0

  const quickCards = [
    {
      show: show('ORDER_WRITE'),
      to: `${ROUTE_PATHS.orders}?create=1`,
      icon: PlusCircle,
      title: 'Tạo đơn mới',
      desc: 'Bán gas, gạo, nước, bếp & linh kiện',
      badge: null as string | null,
      accent: 'bg-primary text-primary-foreground',
    },
    {
      show: show('ORDER_READ'),
      to: `${ROUTE_PATHS.orders}?status=NHAP`,
      icon: CheckCircle2,
      title: 'Xác nhận đơn nháp',
      desc: 'Chốt vỏ bình & tiền mặt giao về',
      badge: draftCount > 0 ? `${draftCount} chờ` : null,
      accent: 'bg-primary/10 text-primary',
    },
    {
      show: show('PAYMENT_READ'),
      to: `${ROUTE_PATHS.customers}?tab=debts`,
      icon: Users,
      title: 'Thu nợ & Vỏ bình',
      desc: 'Theo dõi nợ đến hạn & thu hồi vỏ',
      badge: overdueCount > 0 ? `${overdueCount} quá hạn` : null,
      accent: overdueCount > 0 ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
    },
    {
      show: show('INVENTORY_WRITE'),
      to: ROUTE_PATHS.inventoryReceive,
      icon: PackagePlus,
      title: 'Nhập kho hàng',
      desc: 'Bổ sung gas đầy, bếp & linh kiện',
      badge: lowStockCount > 0 ? `${lowStockCount} sắp hết` : null,
      accent: lowStockCount > 0 ? 'bg-warning/15 text-warning' : 'bg-primary/10 text-primary',
    },
  ].filter((c) => c.show)

  const allAttentionTabs: { id: AttentionTab; label: string; count: number; visible: boolean }[] = [
    { id: 'debts', label: 'Nợ đến hạn', count: data?.dueDebts.length ?? 0, visible: show('PAYMENT_READ') },
    { id: 'shells', label: 'Vỏ đang mượn', count: data?.borrowedShells.length ?? 0, visible: show('SHELL_READ') },
    { id: 'stock', label: 'Tồn kho thấp', count: data?.lowStock.length ?? 0, visible: show('INVENTORY_READ') },
  ]
  const attentionTabs = allAttentionTabs.filter((t) => t.visible)

  const activeAttention = attentionTabs.some((t) => t.id === attentionTab)
    ? attentionTab
    : (attentionTabs[0]?.id ?? 'debts')

  return (
    <div className="space-y-5">
      {/* 1. Thanh tác vụ nhanh giúp người dùng mới thao tác ngay */}
      {quickCards.length > 0 ? (
        <section aria-label="Thao tác nhanh" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickCards.map((card) => {
            const Icon = card.icon
            return (
              <Link
                key={card.title}
                to={card.to}
                className="group flex items-center gap-3.5 rounded-xl border border-border/80 bg-card p-3.5 shadow-xs transition-all hover:border-primary/40 hover:shadow-sm"
              >
                <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105', card.accent)}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-foreground group-hover:text-primary">{card.title}</p>
                    {card.badge ? (
                      <Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-[10px] font-bold">
                        {card.badge}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{card.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </Link>
            )
          })}
        </section>
      ) : null}

      {/* 2. 4 chỉ số tổng quan */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Doanh thu hôm nay"
          icon={Wallet}
          value={data ? formatVnd(data.todayRevenue.amount) : null}
          caption={data ? <TrendText trend={data.todayRevenue} against="hôm qua cùng giờ" /> : undefined}
        />
        <KpiCard
          title="Đơn hàng hôm nay"
          icon={ShoppingCart}
          value={data ? `${formatQuantity(data.todayOrders.total)} đơn` : null}
          caption={
            data
              ? `${formatQuantity(data.todayOrders.completed)} hoàn thành · ${formatQuantity(data.todayOrders.draft)} nháp`
              : undefined
          }
        />
        <KpiCard
          title="Kho gas (Đầy / Rỗng)"
          icon={Package}
          tone={lowStockCount > 0 ? 'warning' : 'default'}
          value={data ? `${formatQuantity(data.stock.fullCylinders)} / ${formatQuantity(data.stock.emptyShells)}` : null}
          caption={data ? (lowStockCount > 0 ? `${formatQuantity(lowStockCount)} mặt hàng dưới mức tối thiểu` : 'Tồn kho đang ổn định') : undefined}
        />
        <KpiCard
          title="Công nợ cần thu"
          icon={Wallet}
          tone={overdueCount > 0 ? 'danger' : 'default'}
          value={data ? `${formatQuantity(data.debts.customerCount)} khách` : null}
          caption={data ? `${formatVnd(data.debts.totalAmount)} · ${formatQuantity(overdueCount)} quá hạn` : undefined}
        />
      </div>

      {/* 3. Biểu đồ doanh thu toàn chiều rộng thoáng mắt */}
      {show('REPORT_READ') ? <RevenueChart revenue={data ? data.revenue : null} /> : null}

      {/* 4. Hai khung cân đối: Đơn hàng gần đây + Cần xử lý ngay (gom gọn 3 tab) */}
      <div className="grid gap-4 lg:grid-cols-12">
        {show('ORDER_READ') ? (
          <Card className="overflow-hidden lg:col-span-7">
            <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-base">Đơn hàng gần đây</CardTitle>
                <p className="text-xs text-muted-foreground">Bấm vào mã đơn để xem chi tiết hoặc xác nhận ngay</p>
              </div>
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
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentOrders.map((item) => (
                      <TableRow key={item.orderId}>
                        <TableCell>
                          <Link to={orderDetailPath(item.orderId)} className="font-mono text-xs font-bold text-primary hover:underline">
                            {item.code}
                          </Link>
                        </TableCell>
                        <TableCell className="font-medium">{item.customerName}</TableCell>
                        <TableCell><StatusBadge status={item.status} /></TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{formatVnd(item.totalAmount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        ) : null}

        {attentionTabs.length > 0 ? (
          <Card className="overflow-hidden lg:col-span-5">
            <CardHeader className="space-y-3 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Cần xử lý ngay</CardTitle>
                {activeAttention === 'debts' && debtLink ? (
                  <Link to={debtLink.to} className="text-xs font-semibold text-primary hover:underline">{debtLink.label} →</Link>
                ) : activeAttention === 'shells' && shellLink ? (
                  <Link to={shellLink.to} className="text-xs font-semibold text-primary hover:underline">{shellLink.label} →</Link>
                ) : activeAttention === 'stock' && stockLink ? (
                  <Link to={stockLink.to} className="text-xs font-semibold text-primary hover:underline">{stockLink.label} →</Link>
                ) : null}
              </div>

              <div className="inline-flex w-full rounded-lg bg-muted/70 p-1" role="tablist" aria-label="Danh mục cần xử lý">
                {attentionTabs.map((tab) => {
                  const selected = tab.id === activeAttention
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setAttentionTab(tab.id)}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-all',
                        selected ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <span className="truncate">{tab.label}</span>
                      {tab.count > 0 ? (
                        <span className={cn('rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums', selected ? 'bg-primary/15 text-primary' : 'bg-muted-foreground/20 text-foreground')}>
                          {tab.count}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {!data ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">Đang tải dữ liệu…</p>
              ) : activeAttention === 'debts' ? (
                data.dueDebts.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-muted-foreground">Không có khoản nợ nào đến hạn hoặc quá hạn.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Khách hàng</TableHead>
                        <TableHead>Hạn</TableHead>
                        <TableHead className="text-right">Số tiền</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.dueDebts.slice(0, 6).map((item) => {
                        const overdue = item.dueDate < today
                        return (
                          <TableRow key={`${item.customerId}-${item.dueDate}`}>
                            <TableCell>
                              <Link to={ROUTE_PATHS.customerDetail(item.customerId)} className="font-medium hover:text-primary hover:underline">
                                {item.customerName}
                              </Link>
                            </TableCell>
                            <TableCell className={cn('whitespace-nowrap text-xs', overdue && 'font-semibold text-destructive')}>
                              {describeDueDate(item.dueDate, today)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(item.amount)}</TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )
              ) : activeAttention === 'shells' ? (
                data.borrowedShells.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-muted-foreground">Không có khách nào đang mượn vỏ.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Khách hàng</TableHead>
                        <TableHead className="text-right">Số vỏ</TableHead>
                        <TableHead className="text-right">Từ ngày</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.borrowedShells.slice(0, 6).map((item) => (
                        <TableRow key={item.customerId}>
                          <TableCell>
                            <Link to={ROUTE_PATHS.customerDetail(item.customerId)} className="font-medium hover:text-primary hover:underline">
                              {item.customerName}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums">{formatQuantity(item.shellCount)}</TableCell>
                          <TableCell className="whitespace-nowrap text-right text-xs text-muted-foreground">{formatDate(`${item.since}T00:00:00+07:00`)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )
              ) : data.lowStock.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">Không có mặt hàng nào dưới mức tồn tối thiểu.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead className="text-right">Tồn</TableHead>
                      <TableHead className="text-right">Tối thiểu</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.lowStock.slice(0, 6).map((item) => (
                      <TableRow key={item.productId}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell className="text-right"><Badge variant="warning">{formatQuantity(item.stock)}</Badge></TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{formatQuantity(item.minimum)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  )
}
