import { ArrowLeftOutlined } from '@ant-design/icons'
import { Breadcrumb, Button, Space, Tooltip, Typography } from 'antd'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSmartBack } from '../hooks/useSmartBack'

export interface SubPageHeaderProps {
  parentLabel: string
  parentTo: string
  title: ReactNode
  titleClassName?: string
  meta?: ReactNode
  actions?: ReactNode
  onBack?: () => void
  enableEscape?: boolean
  disableEscape?: boolean
  className?: string
}

/** Thanh đầu trang con chuẩn Ant Design Pro (nút Back + Breadcrumb + Tiêu đề + Actions, hỗ trợ Esc). */
export function SubPageHeader({
  parentLabel,
  parentTo,
  title,
  titleClassName,
  meta,
  actions,
  onBack,
  enableEscape = true,
  disableEscape = false,
  className,
}: SubPageHeaderProps) {
  const goBack = useSmartBack({ fallbackTo: parentTo, onBack, enableEscape, disableEscape })

  return (
    <header
      className={className}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 4,
      }}
    >
      <Space size={10} align="center" wrap>
        <Tooltip title={`Quay lại ${parentLabel} (Esc)`}>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={goBack}
            aria-label={`Quay lại ${parentLabel}`}
          />
        </Tooltip>
        <Breadcrumb
          items={[
            {
              title: onBack ? (
                <a
                  href={parentTo}
                  onClick={(e) => {
                    e.preventDefault()
                    onBack()
                  }}
                >
                  {parentLabel}
                </a>
              ) : (
                <Link to={parentTo}>{parentLabel}</Link>
              ),
            },
            {
              title: (
                <Space size={8} align="center" wrap>
                  <Typography.Title level={4} className={titleClassName} style={{ margin: 0, fontSize: 18 }}>
                    {title}
                  </Typography.Title>
                  {meta}
                </Space>
              ),
            },
          ]}
        />
      </Space>

      {actions ? <Space wrap>{actions}</Space> : null}
    </header>
  )
}
