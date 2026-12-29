import { ArrowRightOutlined, QuestionCircleOutlined } from '@ant-design/icons'
import { Button, Popover, Steps, Tooltip, Typography } from 'antd'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTE_PATHS } from '../../../shared/config/paths'

const GUIDE_STEPS = [
  {
    title: 'Lập đơn hàng (Đơn nháp)',
    desc: 'Chọn khách, thêm gas / gạo / nước / bếp hoặc linh kiện. In hóa đơn tạm tính đưa người giao.',
    to: `${ROUTE_PATHS.orders}?create=1`,
    cta: 'Tạo đơn ngay',
  },
  {
    title: 'Xác nhận vỏ & tiền 1 bước',
    desc: 'Khi giao xong, bấm vào đơn nháp để chốt vỏ (đổi/mượn/thu mua) và tiền thu về.',
    to: `${ROUTE_PATHS.orders}?status=NHAP`,
    cta: 'Xem đơn nháp',
  },
  {
    title: 'Thu nợ & thu hồi vỏ mượn',
    desc: 'Mọi khoản khách nợ tiền và vỏ đang mượn đều tập trung tại trang Khách hàng.',
    to: `${ROUTE_PATHS.customers}?tab=debts`,
    cta: 'Mở công nợ',
  },
  {
    title: 'Chốt ca cuối ngày & Báo cáo',
    desc: 'Đối soát tiền nộp két, vỏ mang về theo từng người giao và xem hiệu suất thưởng cuối năm.',
    to: `${ROUTE_PATHS.reports}?tab=shippers`,
    cta: 'Chốt giao nhận',
  },
] as const

/** Hướng dẫn nhanh 4 bước vận hành dùng Ant Design Popover + Steps. */
export function QuickGuidePopover() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  const content = (
    <div style={{ width: 340, maxWidth: 'calc(100vw - 32px)' }}>
      <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
        Hướng dẫn nhanh — 4 bước vận hành
      </Typography.Text>
      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 14 }}>
        Quy trình chuẩn của Đại lý Gas Gia Huy
      </Typography.Text>
      <Steps
        orientation="vertical"
        size="small"
        current={-1}
        items={GUIDE_STEPS.map((step) => ({
          title: <Typography.Text strong style={{ fontSize: 13 }}>{step.title}</Typography.Text>,
          content: (
            <div style={{ paddingBottom: 6 }}>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                {step.desc}
              </Typography.Text>
              <Button
                type="link"
                size="small"
                style={{ paddingInline: 0, fontSize: 12 }}
                onClick={() => {
                  setOpen(false)
                  navigate(step.to)
                }}
              >
                {step.cta} <ArrowRightOutlined />
              </Button>
            </div>
          ),
        }))}
      />
    </div>
  )

  return (
    <Popover open={open} onOpenChange={setOpen} trigger="click" placement="bottomRight" content={content}>
      <Tooltip title="Hướng dẫn sử dụng nhanh">
        <Button type="text" aria-label="Hướng dẫn sử dụng nhanh" icon={<QuestionCircleOutlined />} />
      </Tooltip>
    </Popover>
  )
}
