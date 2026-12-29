import {
  AppstoreAddOutlined,
  BarChartOutlined,
  CalendarOutlined,
  ExclamationCircleOutlined,
  InboxOutlined,
  ShoppingCartOutlined,
  UserAddOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { Button, Card, Col, Empty, Row, Segmented, Skeleton, Space, Statistic, Table, Tag, Typography, theme as antdTheme } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { orderDetailPath, ROUTE_PATHS } from '../../../shared/config/paths'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { can } from '../../auth/permissions'
import type { AuthUser } from '../../auth/types'
import { payrollService, type LeaveSlot } from '../../payroll/services/payrollService'
import { RevenueChart } from '../components/RevenueChart'
import { TrendText } from '../components/TrendText'
import type { ManagementDashboard, RecentOrderItem } from '../types'
import { describeDueDate, toDateKey } from '../utils/dates'
import { viewAllLink } from '../utils/viewAllLink'

type AlertFilter = 'all' | 'debts' | 'stock' | 'shells'

interface UnifiedAlert {
  id: string
  kind: 'debts' | 'stock' | 'shells' | 'leaves'
  severity: 'error' | 'warning' | 'processing'
  title: string
  detail: string
  meta: string
  to: string
}

const ORDER_STATUS_TAG: Record<string, { label: string; color: string }> = {
  NHAP: { label: 'Chờ xác nhận', color: 'warning' },
  HOAN_THANH: { label: 'Hoàn thành', color: 'success' },
  HUY: { label: 'Đã hủy', color: 'error' },
}

export function ManagementView({ data, user }: { data: ManagementDashboard | null; user: AuthUser | null }) {
  const navigate = useNavigate()
  const { token } = antdTheme.useToken()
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
      .catch(() => {})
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
    { name: 'Chờ xác nhận', value: draftCount, color: '#faad14' },
    { name: 'Hoàn thành', value: completedCount, color: '#52c41a' },
    { name: 'Đã hủy (gần đây)', value: cancelledRecentCount, color: '#ff4d4f' },
  ]
  const donutData = orderStatusSegments.filter((s) => s.value > 0)

  const quickActions = [
    { show: show('ORDER_WRITE'), to: `${ROUTE_PATHS.orders}?create=1`, icon: <ShoppingCartOutlined />, label: 'Tạo đơn hàng', primary: true },
    { show: show('CUSTOMER_WRITE'), to: ROUTE_PATHS.customerNew, icon: <UserAddOutlined />, label: 'Thêm khách hàng', primary: false },
    { show: can(user, { roles: ['ADMIN', 'MANAGER'] }), to: ROUTE_PATHS.productNew, icon: <AppstoreAddOutlined />, label: 'Thêm sản phẩm', primary: false },
    { show: show('REPORT_READ'), to: ROUTE_PATHS.reports, icon: <BarChartOutlined />, label: 'Xem báo cáo', primary: false },
  ].filter((item) => item.show)

  const unifiedAlerts: UnifiedAlert[] = []
  for (const leave of todayLeaves) {
    unifiedAlerts.push({
      id: `leave-${leave.id}`,
      kind: 'leaves',
      severity: 'processing',
      title: `Hôm nay nghỉ phép: ${leave.fullName}`,
      detail: `${leave.status === 'PAID_LEAVE' ? 'Nghỉ có lương' : 'Nghỉ không lương'}${leave.note ? ` · ${leave.note}` : ''}`,
      meta: 'Lịch nghỉ',
      to: `${ROUTE_PATHS.payroll}?tab=leaves`,
    })
  }
  if (data) {
    if (show('PAYMENT_READ')) {
      for (const item of data.dueDebts) {
        const overdue = item.dueDate < today
        unifiedAlerts.push({
          id: `debt-${item.customerId}-${item.dueDate}`,
          kind: 'debts',
          severity: overdue ? 'error' : 'warning',
          title: `${overdue ? 'Nợ quá hạn' : 'Nợ đến hạn'}: ${item.customerName}`,
          detail: `Còn nợ ${formatVnd(item.amount)}`,
          meta: describeDueDate(item.dueDate, today),
          to: ROUTE_PATHS.customerDetail(item.customerId),
        })
      }
    }
    if (show('INVENTORY_READ')) {
      for (const item of data.lowStock) {
        unifiedAlerts.push({
          id: `stock-${item.productId}`,
          kind: 'stock',
          severity: item.stock <= Math.max(1, Math.floor(item.minimum / 2)) ? 'error' : 'warning',
          title: `Thiếu tồn: ${item.name}`,
          detail: `Còn ${formatQuantity(item.stock)} (tối thiểu ${formatQuantity(item.minimum)})`,
          meta: 'Nhập kho',
          to: ROUTE_PATHS.inventory,
        })
      }
    }
    if (show('SHELL_READ')) {
      for (const item of data.borrowedShells) {
        unifiedAlerts.push({
          id: `shell-${item.customerId}`,
          kind: 'shells',
          severity: 'processing',
          title: `Vỏ đang mượn: ${item.customerName}`,
          detail: `Đang mượn ${formatQuantity(item.shellCount)} vỏ`,
          meta: `Từ ${formatDate(`${item.since}T00:00:00+07:00`)}`,
          to: ROUTE_PATHS.customerDetail(item.customerId),
        })
      }
    }
  }

  const visibleAlerts = alertFilter === 'all' ? unifiedAlerts : unifiedAlerts.filter((a) => a.kind === alertFilter)
  const alertViewAll = alertFilter === 'stock' ? stockLink : alertFilter === 'shells' ? shellLink : debtLink ?? stockLink ?? shellLink

  const recentColumns: ColumnsType<RecentOrderItem> = [
    {
      title: 'Mã đơn',
      dataIndex: 'code',
      key: 'code',
      render: (code: string, row) => (
        <Link to={orderDetailPath(row.orderId)} style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
          {code}
        </Link>
      ),
    },
    {
      title: 'Khách hàng',
      dataIndex: 'customerName',
      key: 'customerName',
      ellipsis: true,
    },
    {
      title: 'Ngày đặt',
      dataIndex: 'createdAt',
      key: 'createdAt',
      responsive: ['sm'],
      render: (v: string) => <Typography.Text type="secondary">{formatDate(v)}</Typography.Text>,
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      render: (v: number) => <Typography.Text strong>{formatVnd(v)}</Typography.Text>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const meta = ORDER_STATUS_TAG[status] ?? { label: status, color: 'default' }
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
  ]

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      {quickActions.length > 0 ? (
        <Card size="small" styles={{ body: { padding: 12 } }}>
          <Row gutter={[10, 10]}>
            {quickActions.map((item) => (
              <Col xs={12} sm={6} key={item.label}>
                <Button
                  type={item.primary ? 'primary' : 'default'}
                  size="large"
                  icon={item.icon}
                  block
                  onClick={() => navigate(item.to)}
                  style={{ height: 42, fontWeight: 600 }}
                >
                  {item.label}
                </Button>
              </Col>
            ))}
          </Row>
        </Card>
      ) : null}

      <Row gutter={[12, 12]}>
        <Col xs={12} xl={6}>
          <Card size="small" loading={!data} style={{ height: '100%' }}>
            <Statistic
              title="Doanh thu hôm nay"
              value={data ? formatVnd(data.todayRevenue.amount) : '—'}
              prefix={<WalletOutlined style={{ color: '#1677ff' }} />}
              styles={{ content: { fontSize: 19, fontWeight: 700 } }}
            />
            {data ? (
              <div style={{ marginTop: 6, fontSize: 11 }}>
                <TrendText trend={data.todayRevenue} against="hôm qua" />
              </div>
            ) : null}
          </Card>
        </Col>
        <Col xs={12} xl={6}>
          <Card size="small" loading={!data} style={{ height: '100%' }}>
            <Statistic
              title="Đơn hoàn thành"
              value={data ? data.todayOrders.completed : 0}
              prefix={<ShoppingCartOutlined style={{ color: '#52c41a' }} />}
              styles={{ content: { fontSize: 19, fontWeight: 700 } }}
            />
            {data ? (
              <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 11 }}>
                {formatQuantity(data.todayOrders.total)} đơn · {formatQuantity(draftCount)} chờ xác nhận
              </Typography.Text>
            ) : null}
          </Card>
        </Col>
        <Col xs={12} xl={6}>
          <Card size="small" loading={!data} style={{ height: '100%' }}>
            <Statistic
              title="Công nợ cần thu"
              value={data ? formatVnd(data.debts.totalAmount) : '—'}
              prefix={<ExclamationCircleOutlined style={{ color: overdueCount > 0 ? '#ff4d4f' : '#faad14' }} />}
              styles={{ content: { fontSize: 19, fontWeight: 700, color: overdueCount > 0 ? '#ff4d4f' : undefined } }}
            />
            {data ? (
              <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 11 }}>
                {formatQuantity(data.debts.customerCount)} khách · {formatQuantity(overdueCount)} quá hạn
              </Typography.Text>
            ) : null}
          </Card>
        </Col>
        <Col xs={12} xl={6}>
          <Card size="small" loading={!data} style={{ height: '100%' }}>
            <Statistic
              title="Tồn kho (Đầy / Rỗng)"
              value={data ? `${formatQuantity(data.stock.fullCylinders)} / ${formatQuantity(data.stock.emptyShells)}` : '—'}
              prefix={<InboxOutlined style={{ color: lowStockCount > 0 ? '#faad14' : '#1677ff' }} />}
              styles={{ content: { fontSize: 19, fontWeight: 700 } }}
            />
            {data ? (
              <Typography.Text type={lowStockCount > 0 ? 'warning' : 'secondary'} style={{ display: 'block', marginTop: 6, fontSize: 11 }}>
                {lowStockCount > 0 ? `${formatQuantity(lowStockCount)} hàng dưới tối thiểu` : 'Tồn kho ổn định'}
              </Typography.Text>
            ) : null}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} align="stretch">
        <Col xs={24} lg={10} style={{ display: 'flex' }}>
          <Card
            title={
              <Space size={8}>
                <span>Cảnh báo cần xử lý ngay</span>
                {unifiedAlerts.length > 0 ? <Tag color="error">{unifiedAlerts.length}</Tag> : null}
              </Space>
            }
            extra={alertViewAll ? <Link to={alertViewAll.to}>{alertViewAll.label} →</Link> : null}
            style={{ width: '100%', display: 'flex', flexDirection: 'column' }}
            styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column', paddingBlock: 14 } }}
          >
            <div style={{ overflowX: 'auto', marginBottom: 10 }}>
              <Segmented<AlertFilter>
                block
                size="small"
                value={alertFilter}
                onChange={setAlertFilter}
                options={[
                  { label: `Tất cả (${unifiedAlerts.length})`, value: 'all' },
                  { label: `Nợ (${data?.dueDebts.length ?? 0})`, value: 'debts' },
                  { label: `Kho (${data?.lowStock.length ?? 0})`, value: 'stock' },
                  { label: `Vỏ (${data?.borrowedShells.length ?? 0})`, value: 'shells' },
                ]}
              />
            </div>

            {!data ? (
              <Skeleton active paragraph={{ rows: 4 }} />
            ) : visibleAlerts.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có cảnh báo nào cần xử lý" />
              </div>
            ) : (
              <div style={{ flex: 1, maxHeight: 332, overflowY: 'auto', paddingRight: 2 }}>
                <Space orientation="vertical" size={8} style={{ width: '100%' }}>
                  {visibleAlerts.slice(0, 10).map((alert) => (
                    <Link
                      key={alert.id}
                      to={alert.to}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 11px',
                        borderRadius: 8,
                        border: `1px solid ${token.colorBorderSecondary}`,
                        textDecoration: 'none',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <Typography.Text strong ellipsis style={{ display: 'block', fontSize: 13 }}>
                          {alert.title}
                        </Typography.Text>
                        <Typography.Text type="secondary" ellipsis style={{ display: 'block', fontSize: 12 }}>
                          {alert.detail}
                        </Typography.Text>
                      </div>
                      <Tag
                        color={alert.severity}
                        icon={alert.kind === 'leaves' ? <CalendarOutlined /> : <WarningOutlined />}
                        style={{ marginInlineEnd: 0, flexShrink: 0 }}
                      >
                        {alert.meta}
                      </Tag>
                    </Link>
                  ))}
                </Space>
              </div>
            )}
          </Card>
        </Col>

        {show('ORDER_READ') ? (
          <Col xs={24} lg={14} style={{ display: 'flex' }}>
            <Card
              title="Đơn hàng gần đây"
              extra={orderLink ? <Link to={orderLink.to}>{orderLink.label} →</Link> : null}
              style={{ width: '100%', display: 'flex', flexDirection: 'column' }}
              styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column', padding: 0 } }}
            >
              <div style={{ flex: 1 }}>
                <div className="divide-y divide-border/75 sm:hidden">
                  {!data ? (
                    <div className="p-4"><Skeleton active paragraph={{ rows: 4 }} /></div>
                  ) : data.recentOrders.length === 0 ? (
                    <div className="py-6">
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có đơn hàng nào hôm nay" />
                    </div>
                  ) : (
                    data.recentOrders.slice(0, 7).map((row) => {
                      const meta = ORDER_STATUS_TAG[row.status] ?? { label: row.status, color: 'default' }
                      return (
                        <div
                          key={row.orderId}
                          onClick={() => navigate(orderDetailPath(row.orderId))}
                          className="flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 active:bg-muted/40"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 13, color: token.colorPrimary }}>
                                {row.code}
                              </span>
                              <Tag color={meta.color} style={{ marginInlineEnd: 0, fontSize: 11 }}>{meta.label}</Tag>
                            </div>
                            <Typography.Text ellipsis style={{ display: 'block', fontSize: 13 }}>
                              {row.customerName}
                            </Typography.Text>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <Typography.Text strong style={{ display: 'block', fontSize: 13 }}>
                              {formatVnd(row.totalAmount)}
                            </Typography.Text>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              {formatDate(row.createdAt)}
                            </Typography.Text>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                <div className="hidden sm:block">
                  <Table<RecentOrderItem>
                    rowKey="orderId"
                    size="middle"
                    loading={!data}
                    columns={recentColumns}
                    dataSource={data?.recentOrders.slice(0, 7) ?? []}
                    pagination={false}
                    scroll={{ x: 460 }}
                    onRow={(row) => ({
                      onClick: () => navigate(orderDetailPath(row.orderId)),
                      style: { cursor: 'pointer' },
                    })}
                    locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có đơn hàng nào hôm nay" /> }}
                  />
                </div>
              </div>
              {data && data.recentOrders.length > 0 && orderLink ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    padding: '10px 16px',
                    borderTop: `1px solid ${token.colorBorderSecondary}`,
                    fontSize: 12,
                  }}
                >
                  <Link to={orderLink.to} style={{ fontWeight: 600 }}>
                    Mở danh sách đơn →
                  </Link>
                </div>
              ) : null}
            </Card>
          </Col>
        ) : null}
      </Row>

      <Row gutter={[16, 16]}>
        {show('REPORT_READ') ? (
          <Col xs={24} lg={16}>
            <RevenueChart revenue={data ? data.revenue : null} />
          </Col>
        ) : null}

        <Col xs={24} lg={show('REPORT_READ') ? 8 : 24}>
          <Card
            title="Tình trạng đơn hàng hôm nay"
            extra={orderLink ? <Link to={orderLink.to}>Chi tiết →</Link> : null}
            style={{ height: '100%' }}
          >
            {!data ? (
              <Skeleton active paragraph={{ rows: 3 }} />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', width: 124, height: 124, flexShrink: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData.length > 0 ? donutData : [{ name: 'Chưa có đơn', value: 1, color: token.colorFillSecondary }]}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={38}
                        outerRadius={54}
                        paddingAngle={donutData.length > 1 ? 3 : 0}
                        stroke="none"
                      >
                        {(donutData.length > 0 ? donutData : [{ name: 'Chưa có đơn', value: 1, color: token.colorFillSecondary }]).map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      {donutData.length > 0 ? (
                        <Tooltip formatter={(val) => [`${formatQuantity(Number(val ?? 0))} đơn`, '']} />
                      ) : null}
                    </PieChart>
                  </ResponsiveContainer>
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                    }}
                  >
                    <Typography.Text strong style={{ fontSize: 18 }}>{formatQuantity(totalOrdersCount)}</Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>Tổng đơn</Typography.Text>
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <Space orientation="vertical" size={8} style={{ width: '100%' }}>
                    {orderStatusSegments.map((seg) => (
                      <div key={seg.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                        <Space size={8}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: seg.color, display: 'inline-block' }} />
                          <Typography.Text type="secondary">{seg.name}</Typography.Text>
                        </Space>
                        <Typography.Text strong>{formatQuantity(seg.value)}</Typography.Text>
                      </div>
                    ))}
                    <Typography.Text type="secondary" style={{ fontSize: 12, paddingTop: 4, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
                      Giao tận nơi: <strong>{formatQuantity(data.todayOrders.delivery)}</strong> · Tại quầy:{' '}
                      <strong>{formatQuantity(data.todayOrders.counter)}</strong>
                    </Typography.Text>
                  </Space>
                </div>
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </Space>
  )
}
