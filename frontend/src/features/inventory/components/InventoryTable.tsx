import { ControlOutlined, HistoryOutlined, PlusSquareOutlined } from '@ant-design/icons'
import { Button, Card, Space, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useNavigate } from 'react-router-dom'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { formatQuantity } from '../../../shared/utils/format'
import { CATEGORY_LABELS, type InventoryItem } from '../types'
import { groupByCategory, shortfall, stockStatus } from '../utils/inventory'

interface InventoryTableProps {
  items: readonly InventoryItem[]
  canWrite: boolean
  onAdjust: (item: InventoryItem) => void
}

function restockHint(item: InventoryItem): string | null {
  const missing = shortfall(item)
  if (missing <= 0 && stockStatus(item) === 'OK') return null
  return missing > 0 ? `Cần nhập thêm ít nhất ${formatQuantity(missing)} ${item.unit}` : null
}

export function InventoryTable({ items, canWrite, onAdjust }: InventoryTableProps) {
  const navigate = useNavigate()
  const groups = groupByCategory(items)

  const columns: ColumnsType<InventoryItem> = [
    {
      title: 'STT',
      key: 'stt',
      width: 56,
      align: 'center',
      render: (_value, _row, index) => <Typography.Text type="secondary">{index + 1}</Typography.Text>,
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <Typography.Text strong>{name}</Typography.Text>,
    },
    {
      title: 'Thương hiệu',
      dataIndex: 'brand',
      key: 'brand',
      width: 140,
      ellipsis: true,
      render: (brand: string) => <Typography.Text type="secondary">{brand}</Typography.Text>,
    },
    {
      title: 'Bình đầy / Tồn',
      key: 'fullQuantity',
      width: 135,
      align: 'right',
      render: (_value, item) => {
        const st = stockStatus(item)
        return (
          <span>
            <Typography.Text strong type={st === 'OUT' ? 'danger' : st === 'LOW' ? 'warning' : undefined}>
              {formatQuantity(item.fullQuantity)}
            </Typography.Text>{' '}
            <Typography.Text type="secondary">{item.hasShell ? 'bình đầy' : item.unit}</Typography.Text>
          </span>
        )
      },
    },
    {
      title: 'Vỏ rỗng',
      key: 'emptyShells',
      width: 110,
      align: 'right',
      render: (_value, item) =>
        item.emptyShells === null ? (
          <Typography.Text type="secondary">—</Typography.Text>
        ) : (
          <span>
            <Typography.Text strong>{formatQuantity(item.emptyShells)}</Typography.Text>{' '}
            <Typography.Text type="secondary">vỏ</Typography.Text>
          </span>
        ),
    },
    {
      title: 'Tối thiểu',
      dataIndex: 'minStock',
      key: 'minStock',
      width: 90,
      align: 'right',
      render: (v: number) => <Typography.Text type="secondary">{formatQuantity(v)}</Typography.Text>,
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 220,
      render: (_value, item) => {
        const st = stockStatus(item)
        const hint = restockHint(item)
        return (
          <div>
            {st === 'OUT' ? (
              <Tag color="error">Hết hàng</Tag>
            ) : st === 'LOW' ? (
              <Tag color="warning">Dưới mức tối thiểu</Tag>
            ) : (
              <Tag color="success">Đủ tồn</Tag>
            )}
            {hint ? <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11, marginTop: 2 }}>{hint}</Typography.Text> : null}
          </div>
        )
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: canWrite ? 300 : 110,
      align: 'right',
      render: (_value, item) => {
        const st = stockStatus(item)
        return (
          <Space size={6} wrap={false}>
            {canWrite ? (
              <Button
                size="small"
                type={st === 'OK' ? 'default' : 'primary'}
                icon={<PlusSquareOutlined />}
                onClick={() => navigate(`${ROUTE_PATHS.inventoryReceive}?product=${encodeURIComponent(item.productId)}`)}
              >
                Nhập kho
              </Button>
            ) : null}
            {canWrite ? (
              <Button size="small" icon={<ControlOutlined />} onClick={() => onAdjust(item)}>
                Điều chỉnh
              </Button>
            ) : null}
            <Button
              size="small"
              type="text"
              icon={<HistoryOutlined />}
              onClick={() => navigate(`${ROUTE_PATHS.inventoryHistory}?product=${encodeURIComponent(item.productId)}`)}
            >
              Lịch sử
            </Button>
          </Space>
        )
      },
    },
  ]

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      {groups.map((group) => (
        <Card
          key={group.category}
          size="small"
          title={
            <Space size={8}>
              <span>{CATEGORY_LABELS[group.category]}</span>
              <Tag>{group.items.length} sản phẩm</Tag>
            </Space>
          }
          styles={{ body: { padding: 0 } }}
        >
          <div className="divide-y divide-border/75 md:hidden">
            {group.items.map((item) => {
              const st = stockStatus(item)
              return (
                <div key={item.productId} className="space-y-2.5 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Typography.Text strong style={{ display: 'block', lineHeight: 1.35 }}>
                        {item.name}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {item.brand}
                      </Typography.Text>
                    </div>
                    <div className="shrink-0">
                      {st === 'OUT' ? (
                        <Tag color="error" style={{ marginInlineEnd: 0 }}>Hết hàng</Tag>
                      ) : st === 'LOW' ? (
                        <Tag color="warning" style={{ marginInlineEnd: 0 }}>Dưới tối thiểu</Tag>
                      ) : (
                        <Tag color="success" style={{ marginInlineEnd: 0 }}>Đủ tồn</Tag>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/45 px-2.5 py-2 text-xs tabular-nums">
                    <div>
                      <span className="block text-[11px] text-muted-foreground">{item.hasShell ? 'Bình đầy' : 'Tồn kho'}</span>
                      <Typography.Text strong type={st === 'OUT' ? 'danger' : st === 'LOW' ? 'warning' : undefined}>
                        {formatQuantity(item.fullQuantity)} {item.hasShell ? 'bình' : item.unit}
                      </Typography.Text>
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted-foreground">Vỏ rỗng</span>
                      <Typography.Text strong={item.emptyShells !== null} type={item.emptyShells === null ? 'secondary' : undefined}>
                        {item.emptyShells === null ? '—' : `${formatQuantity(item.emptyShells)} vỏ`}
                      </Typography.Text>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-muted-foreground">Tối thiểu</span>
                      <Typography.Text type="secondary">{formatQuantity(item.minStock)}</Typography.Text>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {canWrite ? (
                      <Button
                        size="small"
                        type={st === 'OK' ? 'default' : 'primary'}
                        icon={<PlusSquareOutlined />}
                        style={{ flex: 1 }}
                        onClick={() => navigate(`${ROUTE_PATHS.inventoryReceive}?product=${encodeURIComponent(item.productId)}`)}
                      >
                        Nhập kho
                      </Button>
                    ) : null}
                    {canWrite ? (
                      <Button
                        size="small"
                        icon={<ControlOutlined />}
                        style={{ flex: 1 }}
                        onClick={() => onAdjust(item)}
                      >
                        Điều chỉnh
                      </Button>
                    ) : null}
                    <Button
                      size="small"
                      icon={<HistoryOutlined />}
                      onClick={() => navigate(`${ROUTE_PATHS.inventoryHistory}?product=${encodeURIComponent(item.productId)}`)}
                    >
                      Lịch sử
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="hidden md:block">
            <Table<InventoryItem>
              rowKey="productId"
              size="middle"
              columns={columns}
              dataSource={[...group.items]}
              pagination={false}
              scroll={{ x: canWrite ? 1160 : 960 }}
            />
          </div>
        </Card>
      ))}
    </Space>
  )
}
