import {
  CarOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  MoreOutlined,
  PrinterOutlined,
  ShopOutlined,
} from '@ant-design/icons'
import { Button, Dropdown, Pagination, Space, Spin, Table, Tag, Typography, type MenuProps } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Link, useNavigate } from 'react-router-dom'
import { orderDetailPath } from '../../../shared/config/paths'
import { formatVnd } from '../../../shared/utils/format'
import { SHELL_STATUS_LABELS } from '../lib/labels'
import { pendingLabelOf } from '../lib/orderActions'
import type { OrderListQuery, OrderSortField, OrderSummary } from '../types'

export type OrderRowAction = 'confirm' | 'view' | 'edit' | 'print' | 'delete'

const STATUS_TAG: Record<string, { label: string; color: string }> = {
  NHAP: { label: 'Chờ xác nhận', color: 'warning' },
  HOAN_THANH: { label: 'Hoàn thành', color: 'success' },
  HUY: { label: 'Đã hủy', color: 'error' },
}

interface OrdersTableProps {
  orders: readonly OrderSummary[]
  query: OrderListQuery
  total: number
  pageSizeOptions: readonly number[]
  onPageChange: (page: number, pageSize: number) => void
  onSort: (field: OrderSortField) => void
  showPayments: boolean
  refreshing: boolean
  onAction: (action: OrderRowAction, order: OrderSummary) => void
}

export function OrdersTable({
  orders,
  query,
  total,
  pageSizeOptions,
  onPageChange,
  onSort,
  showPayments,
  refreshing,
  onAction,
}: OrdersTableProps) {
  const navigate = useNavigate()

  const menuItemsFor = (order: OrderSummary): MenuProps['items'] => {
    if (order.status === 'NHAP') {
      return [
        { key: 'confirm', icon: <CheckCircleOutlined />, label: 'Xác nhận đơn', onClick: () => onAction('confirm', order) },
        { key: 'print', icon: <PrinterOutlined />, label: 'In hóa đơn tạm tính', onClick: () => onAction('print', order) },
        { key: 'view', icon: <EyeOutlined />, label: 'Xem chi tiết', onClick: () => onAction('view', order) },
        { key: 'edit', icon: <EditOutlined />, label: 'Sửa đơn nháp', onClick: () => onAction('edit', order) },
        { type: 'divider' },
        { key: 'delete', icon: <DeleteOutlined />, danger: true, label: 'Xóa đơn nháp', onClick: () => onAction('delete', order) },
      ]
    }
    if (order.status === 'HOAN_THANH') {
      return [
        { key: 'view', icon: <EyeOutlined />, label: 'Xem chi tiết', onClick: () => onAction('view', order) },
        { key: 'print', icon: <PrinterOutlined />, label: 'In hóa đơn bán hàng', onClick: () => onAction('print', order) },
      ]
    }
    return [{ key: 'view', icon: <EyeOutlined />, label: 'Xem chi tiết', onClick: () => onAction('view', order) }]
  }

  const columns: ColumnsType<OrderSummary> = [
    {
      title: 'STT',
      key: 'stt',
      width: 56,
      align: 'center',
      responsive: ['md'],
      render: (_value, _row, index) => (
        <Typography.Text type="secondary">{(query.page - 1) * query.pageSize + index + 1}</Typography.Text>
      ),
    },
    {
      title: 'Mã đơn',
      dataIndex: 'code',
      key: 'code',
      width: 145,
      sorter: true,
      sortOrder: query.sortBy === 'code' ? (query.sortDir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_code, order) => (
        <div>
          <Link to={orderDetailPath(order.id)} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
            {order.code}
          </Link>
          {order.supplementOf ? (
            <Typography.Text type="warning" style={{ display: 'block', fontSize: 11 }}>
              Bổ sung #{order.supplementOf.invoiceNumber}
            </Typography.Text>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Khách hàng',
      key: 'customer',
      width: 210,
      sorter: true,
      sortOrder: query.sortBy === 'customer' ? (query.sortDir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, order) => (
        <div>
          <Typography.Text strong ellipsis style={{ display: 'block', maxWidth: 195 }}>
            {order.customer.name}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {order.customer.phone}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Hàng hóa & Vỏ',
      key: 'items',
      responsive: ['lg'],
      render: (_value, order) => (
        <div>
          <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: 0, fontSize: 13 }}>
            {order.itemsSummary}
          </Typography.Paragraph>
          {order.shellStatus ? (
            <Space size={4} style={{ marginTop: 4 }} wrap>
              <Tag color={order.shellStatus === 'MUON_VO' ? 'error' : order.shellStatus === 'CHUA_XAC_NHAN' ? 'warning' : 'default'}>
                {SHELL_STATUS_LABELS[order.shellStatus]}
              </Tag>
              {order.shellOutstanding ? <Tag color="red">Nợ {order.shellOutstanding} vỏ</Tag> : null}
            </Space>
          ) : null}
        </div>
      ),
    },
    {
      title: showPayments ? 'Số tiền' : 'Tổng tiền',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 175,
      align: 'right',
      sorter: true,
      sortOrder: query.sortBy === 'totalAmount' ? (query.sortDir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, order) => (
        <div>
          <Typography.Text strong>{formatVnd(order.totalAmount)}</Typography.Text>
          {showPayments ? (
            order.debtAmount > 0 ? (
              <div style={{ fontSize: 12 }}>
                {order.paidAmount > 0 ? <Typography.Text type="secondary">Thu {formatVnd(order.paidAmount)} · </Typography.Text> : null}
                <Typography.Text type="danger" strong>Nợ {formatVnd(order.debtAmount)}</Typography.Text>
              </div>
            ) : order.storePayoutAmount > 0 ? (
              <Typography.Text type="warning" style={{ display: 'block', fontSize: 12 }}>
                Trả khách {formatVnd(order.storePayoutAmount)}
              </Typography.Text>
            ) : order.status === 'HOAN_THANH' ? (
              <Typography.Text type="success" style={{ display: 'block', fontSize: 12 }}>Đã thu đủ</Typography.Text>
            ) : (
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>Chưa thu</Typography.Text>
            )
          ) : null}
        </div>
      ),
    },
    {
      title: 'Trạng thái & Giao nhận',
      key: 'status',
      width: 195,
      render: (_value, order) => {
        const meta = STATUS_TAG[order.status] ?? { label: order.status, color: 'default' }
        const pending = pendingLabelOf(order)
        return (
          <Space orientation="vertical" size={2}>
            <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>{meta.label}</Tag>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {order.shipper ? (
                <><CarOutlined /> {order.shipper.fullName}</>
              ) : order.fulfillment === 'GIAO_TAN_NOI' ? (
                <Typography.Text type="danger">Chưa gán người giao</Typography.Text>
              ) : (
                <><ShopOutlined /> Tại cửa hàng</>
              )}
            </Typography.Text>
            {pending ? <Typography.Text type="secondary" style={{ fontSize: 11 }}>{pending}</Typography.Text> : null}
          </Space>
        )
      },
    },
    {
      title: '',
      key: 'actions',
      width: 48,
      align: 'right',
      render: (_value, order) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Dropdown menu={{ items: menuItemsFor(order) }} trigger={['click']} placement="bottomRight">
            <Button type="text" size="small" icon={<MoreOutlined />} aria-label={`Thao tác đơn ${order.code}`} />
          </Dropdown>
        </span>
      ),
    },
  ]

  return (
    <>
      <div className="md:hidden">
        <Spin spinning={refreshing}>
          <div className="divide-y divide-border/75">
            {orders.map((order) => {
              const meta = STATUS_TAG[order.status] ?? { label: order.status, color: 'default' }
              return (
                <div
                  key={order.id}
                  onClick={(event) => {
                    const target = event.target as HTMLElement
                    if (!target.closest('a,button,.ant-dropdown-trigger')) {
                      navigate(orderDetailPath(order.id))
                    }
                  }}
                  style={{ opacity: order.status === 'HUY' ? 0.65 : 1 }}
                  className="cursor-pointer space-y-2 p-3 active:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Link
                        to={orderDetailPath(order.id)}
                        style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 13 }}
                      >
                        {order.code}
                      </Link>
                      <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>{meta.label}</Tag>
                    </div>
                    <span onClick={(e) => e.stopPropagation()}>
                      <Dropdown menu={{ items: menuItemsFor(order) }} trigger={['click']} placement="bottomRight">
                        <Button type="text" size="small" icon={<MoreOutlined />} aria-label={`Thao tác đơn ${order.code}`} />
                      </Dropdown>
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Typography.Text strong ellipsis style={{ display: 'block', fontSize: 14 }}>
                        {order.customer.name}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                        {order.customer.phone}
                      </Typography.Text>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <Typography.Text strong style={{ display: 'block', fontSize: 14 }}>
                        {formatVnd(order.totalAmount)}
                      </Typography.Text>
                      {showPayments && order.debtAmount > 0 ? (
                        <Typography.Text type="danger" strong style={{ fontSize: 12 }}>
                          Nợ {formatVnd(order.debtAmount)}
                        </Typography.Text>
                      ) : showPayments && order.status === 'HOAN_THANH' ? (
                        <Typography.Text type="success" style={{ fontSize: 12 }}>Đã thu đủ</Typography.Text>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {order.shipper ? (
                        <><CarOutlined /> {order.shipper.fullName}</>
                      ) : order.fulfillment === 'GIAO_TAN_NOI' ? (
                        <Typography.Text type="danger">Chưa gán người giao</Typography.Text>
                      ) : (
                        <><ShopOutlined /> Tại cửa hàng</>
                      )}
                    </Typography.Text>
                    <Space size={6} onClick={(e) => e.stopPropagation()}>
                      {order.status === 'NHAP' ? (
                        <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => onAction('confirm', order)}>
                          Xác nhận
                        </Button>
                      ) : null}
                      {order.status !== 'HUY' ? (
                        <Button size="small" icon={<PrinterOutlined />} onClick={() => onAction('print', order)}>
                          In
                        </Button>
                      ) : null}
                    </Space>
                  </div>
                </div>
              )
            })}
          </div>
          {total > query.pageSize ? (
            <div className="flex justify-center border-t border-border/75 py-3">
              <Pagination
                size="small"
                current={query.page}
                pageSize={query.pageSize}
                total={total}
                showSizeChanger={false}
                onChange={onPageChange}
              />
            </div>
          ) : null}
        </Spin>
      </div>

      <div className="hidden md:block">
        <Table<OrderSummary>
          rowKey="id"
          loading={refreshing}
          columns={columns}
          dataSource={[...orders]}
          scroll={{ x: 760 }}
          pagination={{
            current: query.page,
            pageSize: query.pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: pageSizeOptions.map(String),
            showTotal: (t, range) => `${range[0]}–${range[1]} / ${t} đơn hàng`,
            onChange: onPageChange,
          }}
          onChange={(_pagination, _filters, sorter) => {
            if (!Array.isArray(sorter) && sorter.columnKey) {
              const field = String(sorter.columnKey) as OrderSortField
              if (field === 'code' || field === 'customer' || field === 'totalAmount') {
                onSort(field)
              }
            }
          }}
          onRow={(order) => ({
            onClick: (event) => {
              const target = event.target as HTMLElement
              if (!target.closest('a,button,.ant-dropdown-trigger')) {
                navigate(orderDetailPath(order.id))
              }
            },
            style: {
              cursor: 'pointer',
              opacity: order.status === 'HUY' ? 0.65 : 1,
            },
          })}
        />
      </div>
    </>
  )
}
