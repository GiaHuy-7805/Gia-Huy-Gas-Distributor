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

/** Tồn kho theo từng loại hàng dùng Ant Design Pro Card + Table cố định độ rộng cột thẳng hàng tuyệt đối. */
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
          <Table<InventoryItem>
            rowKey="productId"
            size="middle"
            columns={columns}
            dataSource={[...group.items]}
            pagination={false}
            scroll={{ x: canWrite ? 1160 : 960 }}
          />
        </Card>
      ))}
    </Space>
  )
}
