import { ClearOutlined, SearchOutlined } from '@ant-design/icons'
import { Button, Card, Col, Input, Row, Select } from 'antd'
import type { CatalogData, ProductListQuery } from '../types'

interface ProductFiltersProps {
  query: ProductListQuery
  catalog: CatalogData
  searchText: string
  onSearchText: (text: string) => void
  onChange: (patch: Partial<ProductListQuery>) => void
  onClear: () => void
  canClear: boolean
}

/** Bộ lọc sản phẩm chuẩn Ant Design Pro. */
export function ProductFilters({ query, catalog, searchText, onSearchText, onChange, onClear, canClear }: ProductFiltersProps) {
  return (
    <Card size="small">
      <Row gutter={[12, 12]} align="middle">
        <Col xs={24} md={8} xl={7}>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ opacity: 0.5 }} />}
            placeholder="Tìm theo mã hoặc tên sản phẩm..."
            value={searchText}
            onChange={(e) => onSearchText(e.target.value)}
          />
        </Col>
        <Col xs={12} sm={6} xl={4}>
          <Select
            allowClear
            style={{ width: '100%' }}
            placeholder="Tất cả loại hàng"
            value={query.categoryId || undefined}
            onChange={(v) => onChange({ categoryId: v ?? '', page: 1 })}
            options={catalog.categories.map((c) => ({ value: c.id, label: c.name }))}
          />
        </Col>
        <Col xs={12} sm={6} xl={4}>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ width: '100%' }}
            placeholder="Tất cả thương hiệu"
            value={query.brandId || undefined}
            onChange={(v) => onChange({ brandId: v ?? '', page: 1 })}
            options={catalog.brands.map((b) => ({ value: b.id, label: b.name }))}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <Select
            style={{ width: '100%' }}
            value={query.container}
            onChange={(v) => onChange({ container: v as ProductListQuery['container'], page: 1 })}
            options={[
              { value: 'ALL', label: 'Vỏ: Tất cả' },
              { value: 'YES', label: 'Có vỏ' },
              { value: 'NO', label: 'Không vỏ' },
            ]}
          />
        </Col>
        <Col xs={12} sm={6} xl={4}>
          <Select
            style={{ width: '100%' }}
            value={query.status}
            onChange={(v) => onChange({ status: v as ProductListQuery['status'], page: 1 })}
            options={[
              { value: 'ALL', label: 'Trạng thái: Tất cả' },
              { value: 'DANG_KINH_DOANH', label: 'Đang kinh doanh' },
              { value: 'NGUNG_KINH_DOANH', label: 'Ngừng kinh doanh' },
            ]}
          />
        </Col>
        <Col xs={24} xl={2} style={{ textAlign: 'right' }}>
          <Button block icon={<ClearOutlined />} disabled={!canClear} onClick={onClear}>
            Xóa lọc
          </Button>
        </Col>
      </Row>
    </Card>
  )
}
