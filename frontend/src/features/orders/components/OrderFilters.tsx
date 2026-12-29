import { ClearOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons'
import { Badge, Button, Col, DatePicker, Input, Row, Segmented, Select, Space } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { STATUS_LABELS } from '../../../shared/ui'
import { addDaysIso } from '../../../shared/utils/date'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { SHELL_STATUS_LABELS } from '../lib/labels'
import { ORDER_SHELL_STATUSES, ORDER_STATUSES, type OrderFilterOptions, type OrderListQuery } from '../types'

interface OrderFiltersProps {
  query: OrderListQuery
  options: OrderFilterOptions | null
  showShipperFilter: boolean
  onChange: (patch: Partial<OrderListQuery>) => void
  onClear: () => void
  showCancelled: boolean
  activeCount: number
}

/** Thanh lọc đơn hàng chuẩn Ant Design Pro (Input, DatePicker.RangePicker, Select, Segmented). */
export function OrderFilters({ query, options, showShipperFilter, onChange, onClear, showCancelled, activeCount }: OrderFiltersProps) {
  const [searchText, setSearchText] = useState(query.q)
  const extraActiveCount = (query.status ? 1 : 0) + (query.shellStatus ? 1 : 0) + (query.shipperId ? 1 : 0)
  const [showAdvanced, setShowAdvanced] = useState(() => extraActiveCount > 0)

  useEffect(() => setSearchText(query.q), [query.q])
  useEffect(() => {
    if (searchText.trim() === query.q) return
    const timer = setTimeout(() => onChange({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText, query.q, onChange])

  const today = getVietnamDateKey()
  const last7From = addDaysIso(today, -6)
  const monthStart = `${today.slice(0, 8)}01`

  const datePreset =
    query.dateFrom === today && query.dateTo === today
      ? 'today'
      : query.dateFrom === last7From && query.dateTo === today
        ? '7d'
        : query.dateFrom === monthStart && query.dateTo === today
          ? 'month'
          : 'custom'

  const rangeValue: [dayjs.Dayjs | null, dayjs.Dayjs | null] = [
    query.dateFrom ? dayjs(query.dateFrom) : null,
    query.dateTo ? dayjs(query.dateTo) : null,
  ]

  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Row gutter={[12, 12]} align="middle">
        <Col xs={24} md={9}>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ opacity: 0.5 }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm theo mã đơn, tên khách hoặc SĐT..."
            aria-label="Tìm kiếm đơn hàng"
          />
        </Col>
        <Col xs={24} sm={14} md={8}>
          <DatePicker.RangePicker
            style={{ width: '100%' }}
            format="DD/MM/YYYY"
            value={rangeValue}
            placeholder={['Từ ngày', 'Đến ngày']}
            onChange={(dates) => {
              onChange({
                dateFrom: dates?.[0] ? dates[0].format('YYYY-MM-DD') : '',
                dateTo: dates?.[1] ? dates[1].format('YYYY-MM-DD') : '',
              })
            }}
          />
        </Col>
        <Col xs={24} sm={10} md={7}>
          <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Badge count={extraActiveCount} size="small">
              <Button
                icon={<FilterOutlined />}
                type={showAdvanced ? 'primary' : 'default'}
                ghost={showAdvanced}
                onClick={() => setShowAdvanced((v) => !v)}
              >
                Bộ lọc nâng cao
              </Button>
            </Badge>
            {activeCount > 0 ? (
              <Button icon={<ClearOutlined />} onClick={onClear}>
                Xóa lọc
              </Button>
            ) : null}
          </Space>
        </Col>
      </Row>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <Segmented
          size="small"
          value={datePreset}
          onChange={(val) => {
            if (val === 'today') onChange({ dateFrom: today, dateTo: today })
            else if (val === '7d') onChange({ dateFrom: last7From, dateTo: today })
            else if (val === 'month') onChange({ dateFrom: monthStart, dateTo: today })
          }}
          options={[
            { label: 'Hôm nay', value: 'today' },
            { label: '7 ngày qua', value: '7d' },
            { label: 'Tháng này', value: 'month' },
          ]}
        />
        <Segmented
          size="small"
          value={query.status || 'ALL'}
          onChange={(val) => onChange({ status: val === 'ALL' ? '' : (val as OrderListQuery['status']) })}
          options={[
            { label: 'Tất cả trạng thái', value: 'ALL' },
            { label: 'Chờ xác nhận', value: 'NHAP' },
            { label: 'Hoàn thành', value: 'HOAN_THANH' },
            ...(showCancelled ? [{ label: 'Đã hủy', value: 'HUY' }] : []),
          ]}
        />
      </div>

      {showAdvanced ? (
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={8}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Trạng thái đơn"
              value={query.status || undefined}
              onChange={(v) => onChange({ status: (v ?? '') as OrderListQuery['status'] })}
              options={ORDER_STATUSES.filter((s) => showCancelled || s !== 'HUY').map((s) => ({
                value: s,
                label: STATUS_LABELS[s],
              }))}
            />
          </Col>
          <Col xs={24} sm={8}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Tình trạng vỏ"
              value={query.shellStatus || undefined}
              onChange={(v) => onChange({ shellStatus: (v ?? '') as OrderListQuery['shellStatus'] })}
              options={ORDER_SHELL_STATUSES.map((s) => ({ value: s, label: SHELL_STATUS_LABELS[s] }))}
            />
          </Col>
          {showShipperFilter ? (
            <Col xs={24} sm={8}>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: '100%' }}
                placeholder="Người giao hàng"
                value={query.shipperId || undefined}
                onChange={(v) => onChange({ shipperId: v ?? '' })}
                options={(options?.shippers ?? []).map((p) => ({
                  value: p.id,
                  label: p.status === 'DA_NGHI' ? `${p.fullName} (đã nghỉ)` : p.fullName,
                }))}
              />
            </Col>
          ) : null}
        </Row>
      ) : null}
    </Space>
  )
}
