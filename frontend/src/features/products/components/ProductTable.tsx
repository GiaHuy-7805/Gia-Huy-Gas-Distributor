import { EditOutlined, EyeOutlined, InboxOutlined } from '@ant-design/icons'
import { Button, Space, Table, Tag, Tooltip, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Link, useNavigate } from 'react-router-dom'
import { productDetailPath } from '../../../shared/config/paths'
import { formatDateKey, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { resolveProductImage } from '../lib/productImages'
import type { ProductListQuery, ProductSortKey, ProductSummary } from '../types'

interface ProductTableProps {
  items: readonly ProductSummary[]
  query: ProductListQuery
  total: number
  pageSizeOptions: readonly number[]
  canEdit: boolean
  busy: boolean
  onSort: (key: ProductSortKey) => void
  onPageChange: (page: number, pageSize: number) => void
}

/** Bảng danh sách sản phẩm chuẩn Ant Design Pro Table. */
export function ProductTable({
  items,
  query,
  total,
  pageSizeOptions,
  canEdit,
  busy,
  onSort,
  onPageChange,
}: ProductTableProps) {
  const navigate = useNavigate()

  const columns: ColumnsType<ProductSummary> = [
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
      title: 'Sản phẩm',
      key: 'name',
      sorter: true,
      sortOrder: query.sort === 'name' ? (query.dir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, product) => {
        const img = resolveProductImage(product)
        return (
          <Space size={12} align="center">
            {img ? (
              <img
                src={img}
                alt={product.name}
                loading="lazy"
                style={{
                  width: 48,
                  height: 40,
                  objectFit: 'contain',
                  borderRadius: 6,
                  background: '#fff',
                  border: '1px solid #eef1f6',
                  padding: 2,
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: 48,
                  height: 40,
                  borderRadius: 6,
                  background: 'rgba(148,163,184,0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <InboxOutlined style={{ opacity: 0.5 }} />
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <Link to={productDetailPath(product.id)} style={{ fontWeight: 600 }}>
                {product.name}
              </Link>
              <div style={{ fontSize: 12 }}>
                <Typography.Text code style={{ fontSize: 11 }}>{product.code}</Typography.Text>
                <Typography.Text type="secondary"> · {product.brandName}</Typography.Text>
              </div>
            </div>
          </Space>
        )
      },
    },
    {
      title: 'Loại & Quy cách',
      key: 'category',
      width: 190,
      sorter: true,
      sortOrder: query.sort === 'category' ? (query.dir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, product) => (
        <div>
          <Space size={6} wrap>
            <Typography.Text>{product.categoryName}</Typography.Text>
            {product.hasContainer ? <Tag color="orange">Có vỏ</Tag> : null}
          </Space>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
            Đơn vị: {product.unit}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Giá bán hiện tại',
      key: 'price',
      width: 170,
      align: 'right',
      sorter: true,
      sortOrder: query.sort === 'price' ? (query.dir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, product) => (
        <div>
          {product.currentPrice === null ? (
            <Tag color="warning">Chưa có giá</Tag>
          ) : (
            <Typography.Text strong>{formatVnd(product.currentPrice)}</Typography.Text>
          )}
          {product.nextPrice ? (
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11 }}>
              Từ {formatDateKey(product.nextPrice.validFrom)}: {formatVnd(product.nextPrice.price)}
            </Typography.Text>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Tồn tối thiểu',
      key: 'minStock',
      width: 125,
      align: 'right',
      sorter: true,
      sortOrder: query.sort === 'minStock' ? (query.dir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, product) => (
        <div>
          <Typography.Text>{product.effectiveMinStock === null ? '—' : formatQuantity(product.effectiveMinStock)}</Typography.Text>
          {product.minStock === null && product.effectiveMinStock !== null ? (
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11 }}>theo loại</Typography.Text>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 155,
      sorter: true,
      sortOrder: query.sort === 'status' ? (query.dir === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, product) =>
        product.status === 'DANG_KINH_DOANH' ? (
          <Tag color="success">Đang kinh doanh</Tag>
        ) : (
          <Tag color="default">Ngừng kinh doanh</Tag>
        ),
    },
    {
      title: '',
      key: 'actions',
      width: 52,
      align: 'right',
      render: (_value, product) => (
        <Tooltip title={canEdit ? 'Chỉnh sửa' : 'Xem chi tiết'}>
          <Button
            type="text"
            size="small"
            icon={canEdit ? <EditOutlined /> : <EyeOutlined />}
            onClick={(e) => {
              e.stopPropagation()
              navigate(productDetailPath(product.id))
            }}
          />
        </Tooltip>
      ),
    },
  ]

  return (
    <Table<ProductSummary>
      rowKey="id"
      loading={busy}
      columns={columns}
      dataSource={[...items]}
      scroll={{ x: 820 }}
      pagination={{
        current: query.page,
        pageSize: query.pageSize,
        total,
        showSizeChanger: true,
        pageSizeOptions: pageSizeOptions.map(String),
        showTotal: (t, range) => `${range[0]}–${range[1]} / ${t} sản phẩm`,
        onChange: onPageChange,
      }}
      onChange={(_pagination, _filters, sorter) => {
        if (!Array.isArray(sorter) && sorter.columnKey) {
          onSort(String(sorter.columnKey) as ProductSortKey)
        }
      }}
      onRow={(product) => ({
        onClick: (e) => {
          const target = e.target as HTMLElement
          if (!target.closest('a,button')) navigate(productDetailPath(product.id))
        },
        style: {
          cursor: 'pointer',
          opacity: product.status === 'NGUNG_KINH_DOANH' ? 0.7 : 1,
        },
      })}
    />
  )
}
