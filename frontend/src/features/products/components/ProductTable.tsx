import { EditOutlined, EyeOutlined, InboxOutlined } from '@ant-design/icons'
import { Button, Pagination, Space, Spin, Table, Tag, Tooltip, Typography } from 'antd'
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
    <>
      <div className="md:hidden">
        <Spin spinning={busy}>
          <div className="divide-y divide-border/75">
            {items.map((product) => {
              const img = resolveProductImage(product)
              return (
                <div
                  key={product.id}
                  onClick={() => navigate(productDetailPath(product.id))}
                  style={{ opacity: product.status === 'NGUNG_KINH_DOANH' ? 0.7 : 1 }}
                  className="flex cursor-pointer items-center gap-3 p-3 active:bg-muted/40"
                >
                  {img ? (
                    <img
                      src={img}
                      alt={product.name}
                      loading="lazy"
                      style={{
                        width: 48,
                        height: 44,
                        objectFit: 'contain',
                        borderRadius: 8,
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
                        height: 44,
                        borderRadius: 8,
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

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <Typography.Text strong ellipsis style={{ fontSize: 14 }}>
                        {product.name}
                      </Typography.Text>
                      <div className="shrink-0 text-right tabular-nums">
                        {product.currentPrice === null ? (
                          <Tag color="warning" style={{ marginInlineEnd: 0 }}>Chưa có giá</Tag>
                        ) : (
                          <Typography.Text strong style={{ fontSize: 14, color: 'hsl(var(--primary))' }}>
                            {formatVnd(product.currentPrice)}
                          </Typography.Text>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                      <Typography.Text type="secondary" ellipsis style={{ fontSize: 12 }}>
                        {product.brandName} · {product.unit}
                      </Typography.Text>
                      <Space size={4}>
                        {product.hasContainer ? <Tag color="orange" style={{ marginInlineEnd: 0 }}>Có vỏ</Tag> : null}
                        {product.status === 'DANG_KINH_DOANH' ? (
                          <Tag color="success" style={{ marginInlineEnd: 0 }}>Đang bán</Tag>
                        ) : (
                          <Tag color="default" style={{ marginInlineEnd: 0 }}>Ngừng bán</Tag>
                        )}
                      </Space>
                    </div>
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
      </div>
    </>
  )
}
