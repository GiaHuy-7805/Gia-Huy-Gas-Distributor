import {
  AppstoreOutlined,
  ClearOutlined,
  FireOutlined,
  InboxOutlined,
  ReloadOutlined,
  SearchOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { Alert, App as AntdApp, Button, Card, Col, Empty, Input, Result, Row, Segmented, Skeleton, Space, Statistic, Switch, Typography } from 'antd'
import { useMemo, useState } from 'react'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { formatQuantity } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { AdjustStockDialog } from '../components/AdjustStockDialog'
import { InventoryTable } from '../components/InventoryTable'
import { InventoryTabs } from '../components/InventoryTabs'
import { canWriteInventory } from '../permissions'
import { inventoryService } from '../services/inventoryService'
import { CATEGORY_LABELS, CATEGORY_ORDER, type InventoryItem } from '../types'
import { EMPTY_INVENTORY_FILTERS, filterInventory, needsRestock, summarizeInventory, type InventoryFilters } from '../utils/inventory'

/** UC-08, UC-20 · Trang Kho hàng chuẩn Ant Design Pro. */
export function InventoryPage() {
  const { notification } = AntdApp.useApp()
  const { user } = useAuth()
  const canWrite = canWriteInventory(user)
  const { state, reload } = useLoadState((signal) => inventoryService.getOverview(signal), {
    errorMessage: 'Không tải được tồn kho. Vui lòng thử lại.',
  })
  const [filters, setFilters] = useState<InventoryFilters>(EMPTY_INVENTORY_FILTERS)
  const [adjusting, setAdjusting] = useState<InventoryItem | null>(null)

  const items = useMemo(() => (state.status === 'success' ? state.data.items : []), [state])
  const visible = useMemo(() => filterInventory(items, filters), [items, filters])
  const summary = useMemo(() => summarizeInventory(items), [items])
  const restockList = useMemo(() => items.filter(needsRestock), [items])
  const filterActive = filters.search.trim() !== '' || filters.category !== null || filters.restockOnly

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <div>
        <Typography.Title level={3} style={{ margin: 0 }}>Kho hàng</Typography.Title>
        <Typography.Text type="secondary">Theo dõi tồn kho bình đầy, vỏ rỗng và cảnh báo dưới mức tối thiểu.</Typography.Text>
      </div>

      <InventoryTabs canWrite={canWrite} />

      {state.status === 'error' ? (
        <Card>
          <Result
            status="error"
            title="Không tải được tồn kho"
            subTitle={state.message}
            extra={<Button icon={<ReloadOutlined />} onClick={reload}>Thử lại</Button>}
          />
        </Card>
      ) : state.status === 'loading' ? (
        <Card><Skeleton active paragraph={{ rows: 8 }} /></Card>
      ) : (
        <>
          <Row gutter={[16, 16]}>
            <Col xs={12} lg={6}>
              <Card size="small">
                <Statistic title="Sản phẩm theo dõi" value={summary.productCount} prefix={<AppstoreOutlined style={{ color: '#1677ff' }} />} />
              </Card>
            </Col>
            <Col xs={12} lg={6}>
              <Card size="small">
                <Statistic title="Bình gas đầy" value={summary.gasFullQuantity} prefix={<FireOutlined style={{ color: '#f97316' }} />} />
              </Card>
            </Col>
            <Col xs={12} lg={6}>
              <Card size="small">
                <Statistic title="Vỏ rỗng tại kho" value={summary.gasEmptyShells} prefix={<InboxOutlined style={{ color: '#1677ff' }} />} />
              </Card>
            </Col>
            <Col xs={12} lg={6}>
              <Card size="small">
                <Statistic
                  title="Cần nhập hàng"
                  value={summary.restockCount}
                  prefix={<WarningOutlined style={{ color: summary.restockCount > 0 ? '#faad14' : '#52c41a' }} />}
                  styles={{ content: { color: summary.restockCount > 0 ? '#faad14' : undefined } }}
                />
              </Card>
            </Col>
          </Row>

          {restockList.length > 0 ? (
            <Alert
              type="warning"
              showIcon
              title={`Gợi ý nhập hàng (${restockList.length} mặt hàng dưới mức tối thiểu)`}
              description={
                <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {restockList.slice(0, 6).map((item) => (
                    <li key={item.productId}>
                      <strong>{item.name}</strong> ({item.brand}): còn {formatQuantity(item.fullQuantity)} {item.hasShell ? 'bình đầy' : item.unit} / tối thiểu {formatQuantity(item.minStock)}
                    </li>
                  ))}
                  {restockList.length > 6 ? <li>… và {restockList.length - 6} mặt hàng khác.</li> : null}
                </ul>
              }
            />
          ) : null}

          <Card size="small">
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                <Input
                  allowClear
                  prefix={<SearchOutlined style={{ opacity: 0.5 }} />}
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  placeholder="Tìm sản phẩm hoặc thương hiệu..."
                  style={{ maxWidth: 340 }}
                />
                <Space size={8}>
                  <Switch
                    checked={filters.restockOnly}
                    onChange={(checked) => setFilters({ ...filters, restockOnly: checked })}
                  />
                  <Typography.Text>Chỉ hàng cần nhập</Typography.Text>
                </Space>
                {filterActive ? (
                  <Button size="small" icon={<ClearOutlined />} onClick={() => setFilters(EMPTY_INVENTORY_FILTERS)}>
                    Xóa bộ lọc
                  </Button>
                ) : null}
              </div>

              <div style={{ overflowX: 'auto' }}>
                <Segmented<string>
                  size="small"
                  value={filters.category ?? 'ALL'}
                  onChange={(val) => setFilters({ ...filters, category: val === 'ALL' ? null : (val as InventoryFilters['category']) })}
                  options={[
                    { label: 'Tất cả loại', value: 'ALL' },
                    ...CATEGORY_ORDER.map((c) => ({ label: CATEGORY_LABELS[c], value: c })),
                  ]}
                />
              </div>
            </Space>
          </Card>

          {visible.length === 0 ? (
            <Card>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={items.length === 0 ? 'Chưa có sản phẩm nào' : 'Không có sản phẩm khớp bộ lọc'}
              >
                {items.length > 0 ? <Button onClick={() => setFilters(EMPTY_INVENTORY_FILTERS)}>Xóa bộ lọc</Button> : null}
              </Empty>
            </Card>
          ) : (
            <InventoryTable items={visible} canWrite={canWrite} onAdjust={setAdjusting} />
          )}
        </>
      )}

      <AdjustStockDialog
        item={adjusting}
        onClose={() => setAdjusting(null)}
        onAdjusted={(summaryText) => {
          notification.success({ message: 'Đã ghi điều chỉnh kho', description: summaryText })
          reload()
        }}
      />
    </Space>
  )
}
