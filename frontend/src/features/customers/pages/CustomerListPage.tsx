import {
  ClearOutlined,
  EditOutlined,
  EyeOutlined,
  MoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Button, Card, Checkbox, Col, Dropdown, Empty, Input, Pagination, Result, Row, Select, Space, Spin, Table, Tag, Typography, type MenuProps } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { useActor } from '../../auth/useActor'
import { CustomerDrawer, type DrawerTab } from '../components/hub/CustomerDrawer'
import { DueDate } from '../components/hub/DueDate'
import { loadNearestDueDates } from '../components/hub/nearestDueDates'
import { getCustomerCapabilities } from '../permissions'
import { formatPhone } from '../rules'
import { customerService } from '../services/customerService'
import { CUSTOMER_GROUPS, type CustomerListQuery, type CustomerSummary } from '../types'

const PAGE_SIZE = 10
const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

const GROUP_TAG: Record<string, { label: string; color: string }> = {
  LE: { label: 'Khách lẻ', color: 'blue' },
  QUAN: { label: 'Khách quán', color: 'purple' },
  VANG_LAI: { label: 'Vãng lai', color: 'default' },
}

function parseQuery(params: URLSearchParams): CustomerListQuery {
  const group = params.get('group')
  const status = params.get('status')
  const page = Number(params.get('page'))
  const rawSize = Number(params.get('pageSize'))
  const pageSize = PAGE_SIZE_OPTIONS.includes(rawSize as (typeof PAGE_SIZE_OPTIONS)[number]) ? rawSize : PAGE_SIZE
  return {
    q: params.get('q') ?? '',
    group: CUSTOMER_GROUPS.find((item) => item === group) ?? 'ALL',
    status: status === 'HOAT_DONG' || status === 'NGUNG' ? status : 'ALL',
    hasDebt: params.get('debt') === '1',
    overdue: params.get('overdue') === '1',
    borrowingShell: params.get('shell') === '1',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize,
  }
}

function parseTab(value: string | null): DrawerTab | null {
  if (value === 'debts' || value === 'orders' || value === 'containers') return value
  return value === 'shells' ? 'containers' : null
}

export function CustomerListPage() {
  const actor = useActor()
  const capabilities = getCustomerCapabilities(actor)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const query = parseQuery(params)
  const [searchText, setSearchText] = useState(query.q)
  const selectedId = params.get('customer')
  const tab = parseTab(params.get('tab'))
  const openerRef = useRef<HTMLElement | null>(null)

  const { q, group, status, hasDebt, overdue, borrowingShell, page, pageSize } = query

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, value)
          }
          if (!('page' in changes) && !('customer' in changes) && !('tab' in changes)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  useEffect(() => {
    if (searchText === q) return
    const timer = setTimeout(() => updateParams({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText, q, updateParams])

  useEffect(() => {
    if (selectedId || !tab) return
    updateParams({ tab: null, ...(tab === 'debts' ? { debt: '1' } : tab === 'containers' ? { shell: '1' } : {}) })
  }, [selectedId, tab, updateParams])

  const load = useCallback(
    () => customerService.list({ q, group, status, hasDebt, overdue, borrowingShell, page, pageSize }),
    [q, group, status, hasDebt, overdue, borrowingShell, page, pageSize],
  )
  const { status: loadStatus, data, error, reload } = useAsyncResource(load)

  const canViewDebts = capabilities.canViewDebts
  const loadDueDates = useCallback(
    () => (canViewDebts ? loadNearestDueDates() : Promise.resolve(new Map<string, string>())),
    [canViewDebts],
  )
  const dueDates = useAsyncResource(loadDueDates)

  const outOfRange = data !== null && data.total > 0 && data.items.length === 0
  useEffect(() => {
    if (outOfRange) updateParams({ page: null })
  }, [outOfRange, updateParams])

  if (!capabilities.canView) return <ForbiddenPage />

  const hasFilter = q !== '' || group !== 'ALL' || status !== 'ALL' || hasDebt || overdue || borrowingShell
  const clearFilters = () => {
    setSearchText('')
    setParams(new URLSearchParams(), { replace: true })
  }

  const openCustomer = (customerId: string, initialTab: DrawerTab) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    updateParams({ customer: customerId, tab: initialTab })
  }
  const defaultTab: DrawerTab = borrowingShell ? 'containers' : 'debts'

  const menuItemsFor = (customer: CustomerSummary): MenuProps['items'] => [
    { key: 'view', icon: <EyeOutlined />, label: 'Xem công nợ & vỏ', onClick: () => openCustomer(customer.id, defaultTab) },
    ...(capabilities.canEdit
      ? [{ key: 'edit', icon: <EditOutlined />, label: 'Sửa thông tin khách', onClick: () => navigate(ROUTE_PATHS.customerEdit(customer.id)) }]
      : []),
    { key: 'profile', icon: <UserOutlined />, label: 'Hồ sơ đầy đủ', onClick: () => navigate(ROUTE_PATHS.customerDetail(customer.id)) },
  ]

  const columns: ColumnsType<CustomerSummary> = [
    {
      title: 'STT',
      key: 'stt',
      width: 56,
      align: 'center',
      responsive: ['md'],
      render: (_value, _row, index) => (
        <Typography.Text type="secondary">{((data?.page ?? page) - 1) * (data?.pageSize ?? pageSize) + index + 1}</Typography.Text>
      ),
    },
    {
      title: 'Khách hàng',
      key: 'name',
      render: (_value, customer) => (
        <div>
          <Space size={6} wrap>
            <Link
              to={ROUTE_PATHS.customerDetail(customer.id)}
              style={{ fontWeight: 600 }}
              onClick={(event) => {
                event.stopPropagation()
                if (event.ctrlKey || event.metaKey || event.shiftKey) return
                event.preventDefault()
                openCustomer(customer.id, defaultTab)
              }}
            >
              {customer.name}
            </Link>
            {customer.status === 'NGUNG' ? <Tag color="default">Ngừng GD</Tag> : null}
          </Space>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
            {formatPhone(customer.phone)}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Nhóm',
      dataIndex: 'group',
      key: 'group',
      width: 130,
      render: (g: string) => {
        const meta = GROUP_TAG[g] ?? { label: g, color: 'default' }
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: 'Nợ hiện tại',
      dataIndex: 'totalDebt',
      key: 'totalDebt',
      width: 150,
      align: 'right',
      render: (debt: number) => (
        <Typography.Text strong={debt > 0} type={debt > 0 ? 'danger' : 'secondary'}>
          {formatVnd(debt)}
        </Typography.Text>
      ),
    },
    {
      title: 'Vỏ đang mượn',
      dataIndex: 'shellBorrowedCount',
      key: 'shellBorrowedCount',
      width: 130,
      align: 'right',
      render: (count: number, customer) =>
        count > 0 ? (
          <Tag color="warning">{formatQuantity(count)} vỏ</Tag>
        ) : (
          <Typography.Text type="secondary">{customer.group === 'VANG_LAI' ? '—' : 0}</Typography.Text>
        ),
    },
    {
      title: 'Hạn gần nhất',
      key: 'due',
      width: 150,
      render: (_value, customer) => {
        const due = dueDates.data?.get(customer.id)
        return due ? (
          <DueDate value={due} />
        ) : (
          <Typography.Text type="secondary">{dueDates.status === 'error' ? 'Không tải được' : '—'}</Typography.Text>
        )
      },
    },
    {
      title: '',
      key: 'actions',
      width: 48,
      align: 'right',
      render: (_value, customer) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Dropdown menu={{ items: menuItemsFor(customer) }} trigger={['click']} placement="bottomRight">
            <Button type="text" size="small" icon={<MoreOutlined />} aria-label={`Thao tác ${customer.name}`} />
          </Dropdown>
        </span>
      ),
    },
  ]

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>Khách hàng</Typography.Title>
          <Typography.Text type="secondary">Quản lý thông tin khách hàng, công nợ và vỏ bình đang mượn.</Typography.Text>
        </div>
        {capabilities.canCreate ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(ROUTE_PATHS.customerNew)}>
            Thêm khách hàng
          </Button>
        ) : null}
      </div>

      <Card size="small">
        <Space orientation="vertical" size={12} style={{ width: '100%' }}>
          <Row gutter={[12, 12]}>
            <Col xs={24} md={12}>
              <Input
                allowClear
                prefix={<SearchOutlined style={{ opacity: 0.5 }} />}
                placeholder="Tìm theo tên, mã hoặc số điện thoại..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </Col>
            <Col xs={12} md={6}>
              <Select
                style={{ width: '100%' }}
                value={group}
                onChange={(value) => updateParams({ group: value === 'ALL' ? null : value })}
                options={[
                  { value: 'ALL', label: 'Tất cả nhóm khách' },
                  { value: 'LE', label: 'Khách lẻ (LE)' },
                  { value: 'QUAN', label: 'Khách quán (QUAN)' },
                  { value: 'VANG_LAI', label: 'Khách vãng lai (VANG_LAI)' },
                ]}
              />
            </Col>
            <Col xs={12} md={6}>
              <Select
                style={{ width: '100%' }}
                value={status}
                onChange={(value) => updateParams({ status: value === 'ALL' ? null : value })}
                options={[
                  { value: 'ALL', label: 'Tất cả trạng thái' },
                  { value: 'HOAT_DONG', label: 'Đang giao dịch' },
                  { value: 'NGUNG', label: 'Ngừng giao dịch' },
                ]}
              />
            </Col>
          </Row>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Space size={16} wrap>
              <Checkbox checked={hasDebt} onChange={(e) => updateParams({ debt: e.target.checked ? '1' : null })}>
                Có công nợ
              </Checkbox>
              <Checkbox checked={overdue} onChange={(e) => updateParams({ overdue: e.target.checked ? '1' : null })}>
                Nợ quá hạn
              </Checkbox>
              <Checkbox checked={borrowingShell} onChange={(e) => updateParams({ shell: e.target.checked ? '1' : null })}>
                Đang mượn vỏ
              </Checkbox>
            </Space>
            {hasFilter ? (
              <Button size="small" icon={<ClearOutlined />} onClick={clearFilters}>
                Xóa bộ lọc
              </Button>
            ) : null}
          </div>
        </Space>
      </Card>

      <Card styles={{ body: { padding: loadStatus === 'error' && !data ? 24 : 0 } }}>
        {loadStatus === 'error' && !data ? (
          <Result
            status="error"
            title="Không tải được danh sách khách hàng"
            subTitle={error instanceof Error ? error.message : 'Vui lòng thử lại.'}
            extra={<Button icon={<ReloadOutlined />} onClick={reload}>Thử lại</Button>}
          />
        ) : (
          <>
            <div className="md:hidden">
              <Spin spinning={loadStatus === 'loading'}>
                {!data?.items || data.items.length === 0 ? (
                  <div className="py-8">
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={hasFilter ? 'Không có khách hàng nào khớp bộ lọc' : 'Chưa có khách hàng nào'}
                    >
                      {hasFilter ? <Button onClick={clearFilters}>Xóa bộ lọc</Button> : null}
                    </Empty>
                  </div>
                ) : (
                  <div className="divide-y divide-border/75">
                    {data.items.map((customer) => {
                      const groupMeta = GROUP_TAG[customer.group] ?? { label: customer.group, color: 'default' }
                      const due = dueDates.data?.get(customer.id)
                      return (
                        <div
                          key={customer.id}
                          onClick={() => openCustomer(customer.id, defaultTab)}
                          className="cursor-pointer space-y-2 p-3 active:bg-muted/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Typography.Text strong style={{ fontSize: 14 }}>
                                  {customer.name}
                                </Typography.Text>
                                <Tag color={groupMeta.color} style={{ marginInlineEnd: 0 }}>{groupMeta.label}</Tag>
                                {customer.status === 'NGUNG' ? <Tag color="default" style={{ marginInlineEnd: 0 }}>Ngừng GD</Tag> : null}
                              </div>
                              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                                {formatPhone(customer.phone)}
                              </Typography.Text>
                            </div>
                            <span onClick={(e) => e.stopPropagation()}>
                              <Dropdown menu={{ items: menuItemsFor(customer) }} trigger={['click']} placement="bottomRight">
                                <Button type="text" size="small" icon={<MoreOutlined />} aria-label={`Thao tác ${customer.name}`} />
                              </Dropdown>
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/45 px-2.5 py-1.5 text-xs tabular-nums">
                            <div>
                              <span className="block text-[11px] text-muted-foreground">Nợ hiện tại</span>
                              <Typography.Text strong={customer.totalDebt > 0} type={customer.totalDebt > 0 ? 'danger' : 'secondary'}>
                                {formatVnd(customer.totalDebt)}
                              </Typography.Text>
                            </div>
                            <div>
                              <span className="block text-[11px] text-muted-foreground">Vỏ mượn</span>
                              {customer.shellBorrowedCount > 0 ? (
                                <Typography.Text strong type="warning">{formatQuantity(customer.shellBorrowedCount)} vỏ</Typography.Text>
                              ) : (
                                <Typography.Text type="secondary">{customer.group === 'VANG_LAI' ? '—' : '0'}</Typography.Text>
                              )}
                            </div>
                            <div className="text-right">
                              <span className="block text-[11px] text-muted-foreground">Hạn gần nhất</span>
                              {due ? <DueDate value={due} /> : <Typography.Text type="secondary">—</Typography.Text>}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                {(data?.total ?? 0) > (data?.pageSize ?? pageSize) ? (
                  <div className="flex justify-center border-t border-border/75 py-3">
                    <Pagination
                      size="small"
                      current={data?.page ?? page}
                      pageSize={data?.pageSize ?? pageSize}
                      total={data?.total ?? 0}
                      showSizeChanger={false}
                      onChange={(nextPage, nextSize) =>
                        updateParams({
                          page: nextPage === 1 ? null : String(nextPage),
                          pageSize: nextSize === PAGE_SIZE ? null : String(nextSize),
                        })
                      }
                    />
                  </div>
                ) : null}
              </Spin>
            </div>

            <div className="hidden md:block">
              <Table<CustomerSummary>
                rowKey="id"
                loading={loadStatus === 'loading'}
                columns={columns}
                dataSource={data?.items ? [...data.items] : []}
                scroll={{ x: 760 }}
                pagination={{
                  current: data?.page ?? page,
                  pageSize: data?.pageSize ?? pageSize,
                  total: data?.total ?? 0,
                  showSizeChanger: true,
                  pageSizeOptions: PAGE_SIZE_OPTIONS.map(String),
                  showTotal: (t, range) => `${range[0]}–${range[1]} / ${t} khách hàng`,
                  onChange: (nextPage, nextSize) =>
                    updateParams({
                      page: nextPage === 1 ? null : String(nextPage),
                      pageSize: nextSize === PAGE_SIZE ? null : String(nextSize),
                    }),
                }}
                onRow={(customer) => ({
                  onClick: () => openCustomer(customer.id, defaultTab),
                  style: { cursor: 'pointer' },
                })}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={hasFilter ? 'Không có khách hàng nào khớp bộ lọc' : 'Chưa có khách hàng nào'}
                    >
                      {hasFilter ? <Button onClick={clearFilters}>Xóa bộ lọc</Button> : null}
                    </Empty>
                  ),
                }}
              />
            </div>
          </>
        )}
      </Card>

      {selectedId ? (
        <CustomerDrawer
          key={selectedId}
          customerId={selectedId}
          tab={tab ?? defaultTab}
          onTabChange={(next) => updateParams({ tab: next })}
          onClose={() => updateParams({ customer: null, tab: null })}
          onChanged={() => {
            reload()
            dueDates.reload()
          }}
          actor={actor}
          capabilities={capabilities}
          returnFocus={() => openerRef.current?.focus()}
        />
      ) : null}
    </Space>
  )
}
