import { LeftOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons'
import {
  Badge as AntBadge,
  Button as AntButton,
  Calendar as AntCalendar,
  Card as AntCard,
  Col,
  Empty,
  Progress,
  Row,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { formatDate } from '../../../shared/utils/format'
import { currentMonthKey, formatMonthVi, shiftMonth } from '../lib/payrollHelpers'
import type { LeaveSlot, MonthlyPayrollResponse } from '../services/payrollService'

interface Props {
  data: MonthlyPayrollResponse
  month: string
  effectiveDay: string
  leavesByDate: Map<string, LeaveSlot[]>
  onChangeMonth: (next: string) => void
  onOpenDateModal: (date: string, leaveType?: 'PAID_LEAVE' | 'UNPAID_LEAVE', note?: string) => void
}

export function LeaveCalendarTab({
  data,
  month,
  effectiveDay,
  leavesByDate,
  onChangeMonth,
  onOpenDateModal,
}: Props) {
  return (
    <Row gutter={[16, 16]} align="stretch">
      <Col xs={24} xl={17}>
        <AntCard styles={{ body: { padding: '14px 16px' } }}>
          <AntCalendar
            value={dayjs(`${month}-01`)}
            onSelect={(date: Dayjs, info) => {
              if (info.source === 'date') {
                const picked = date.format('YYYY-MM-DD')
                const pickedMonth = picked.slice(0, 7)
                if (pickedMonth !== month) onChangeMonth(pickedMonth)
                onOpenDateModal(picked, 'PAID_LEAVE', '')
              }
            }}
            headerRender={() => (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingBottom: 14,
                  marginBottom: 8,
                  borderBottom: '1px solid hsl(var(--border))',
                }}
              >
                <Space size={8} wrap>
                  <Space.Compact size="small">
                    <AntButton
                      icon={<LeftOutlined />}
                      aria-label="Tháng trước"
                      onClick={() => onChangeMonth(shiftMonth(month, -1))}
                    />
                    <AntButton onClick={() => onChangeMonth(currentMonthKey())}>Hôm nay</AntButton>
                    <AntButton
                      icon={<RightOutlined />}
                      aria-label="Tháng sau"
                      onClick={() => onChangeMonth(shiftMonth(month, 1))}
                    />
                  </Space.Compact>
                  <Typography.Title level={5} style={{ margin: 0 }}>
                    Lịch nghỉ phép — {formatMonthVi(data.month)}
                  </Typography.Title>
                </Space>

                <Space size={12} wrap>
                  <AntBadge status="processing" text="Nghỉ có lương" />
                  <AntBadge status="default" text="Nghỉ không lương" />
                  <AntButton
                    type="primary"
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={() => onOpenDateModal(effectiveDay, 'PAID_LEAVE', '')}
                  >
                    Đăng ký nghỉ
                  </AntButton>
                </Space>
              </div>
            )}
            cellRender={(current, info) => {
              if (info.type !== 'date') return info.originNode
              const dateStr = current.format('YYYY-MM-DD')
              const dayLeaves = leavesByDate.get(dateStr) ?? []
              if (dayLeaves.length === 0) return null
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 2 }}>
                  {dayLeaves.map((slot) => (
                    <Tooltip
                      key={slot.id}
                      title={`${slot.fullName} · ${slot.status === 'PAID_LEAVE' ? 'Nghỉ có lương' : 'Nghỉ không lương'}${slot.note ? ` (${slot.note})` : ''}`}
                    >
                      <Tag
                        color={slot.status === 'PAID_LEAVE' ? 'blue' : 'default'}
                        style={{
                          marginInlineEnd: 0,
                          padding: '0 6px',
                          fontSize: 11,
                          lineHeight: '18px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '100%',
                        }}
                      >
                        {slot.fullName}
                      </Tag>
                    </Tooltip>
                  ))}
                </div>
              )
            }}
          />
        </AntCard>
      </Col>

      <Col xs={24} xl={7}>
        <Space orientation="vertical" size={16} style={{ width: '100%' }}>
          <AntCard
            size="small"
            title={`Quỹ phép có lương (${data.settings.maxPaidLeaveDays} ngày/tháng)`}
          >
            <Space orientation="vertical" size={10} style={{ width: '100%' }}>
              {data.rows.map((row) => {
                const maxDays = Math.max(1, data.settings.maxPaidLeaveDays)
                const pct = Math.min(100, Math.round((row.paidLeaveDays / maxDays) * 100))
                return (
                  <div key={row.deliveryPersonId}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 2 }}>
                      <Typography.Text strong ellipsis style={{ maxWidth: 165 }}>{row.fullName}</Typography.Text>
                      <Typography.Text type={row.paidLeaveDays >= maxDays ? 'warning' : 'secondary'}>
                        {row.paidLeaveDays}/{maxDays} ngày
                      </Typography.Text>
                    </div>
                    <Progress
                      percent={pct}
                      showInfo={false}
                      size="small"
                      status={row.paidLeaveDays >= maxDays ? 'exception' : 'active'}
                    />
                  </div>
                )
              })}
            </Space>
          </AntCard>

          <AntCard
            size="small"
            title={`Đã đăng ký tháng này (${data.leaveCalendar.length})`}
          >
            {data.leaveCalendar.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Nhấn vào bất kỳ ngày nào trên lịch để đăng ký nghỉ"
                style={{ marginBlock: 12 }}
              />
            ) : (
              <Space orientation="vertical" size={8} style={{ width: '100%' }}>
                {data.leaveCalendar.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() =>
                      onOpenDateModal(
                        slot.workDate,
                        slot.status === 'UNPAID_LEAVE' ? 'UNPAID_LEAVE' : 'PAID_LEAVE',
                        slot.note ?? '',
                      )
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-border px-2.5 py-2 text-left transition-colors hover:bg-muted/50"
                  >
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text strong ellipsis style={{ display: 'block', fontSize: 13 }}>
                        {slot.fullName}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11 }}>
                        {formatDate(slot.workDate)}{slot.note ? ` · ${slot.note}` : ''}
                      </Typography.Text>
                    </div>
                    <Tag color={slot.status === 'PAID_LEAVE' ? 'blue' : 'default'} style={{ marginInlineEnd: 0 }}>
                      {slot.status === 'PAID_LEAVE' ? 'Có lương' : 'Không lương'}
                    </Tag>
                  </button>
                ))}
              </Space>
            )}
          </AntCard>
        </Space>
      </Col>
    </Row>
  )
}
