import { Badge, Typography, theme as antdTheme } from 'antd'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { findRouteForPath, getNavGroups } from '../../navigation'
import type { SidebarBadges } from '../hooks/useSidebarBadges'

export interface SidebarContentProps {
  mode: 'desktop' | 'drawer'
  collapsed: boolean
  badges?: SidebarBadges
  onNavigate?: () => void
}

function badgeForPath(path: string, badges?: SidebarBadges): { count: number; color: string; title: string } | null {
  if (!badges) return null
  if (path === ROUTE_PATHS.orders && badges.orders > 0) {
    return { count: badges.orders, color: '#1677ff', title: `${badges.orders} đơn chờ xác nhận` }
  }
  if (path === ROUTE_PATHS.customers && badges.customers > 0) {
    return { count: badges.customers, color: '#ff4d4f', title: `${badges.customers} khoản nợ quá hạn` }
  }
  if (path === ROUTE_PATHS.inventory && badges.inventory > 0) {
    return { count: badges.inventory, color: '#faad14', title: `${badges.inventory} sản phẩm dưới mức tối thiểu` }
  }
  return null
}

/**
 * Thanh điều hướng Ant Design Pro thống nhất tuyệt đối giữa trạng thái thu gọn (64px) và mở rộng (236px):
 * - Cố định tọa độ X của logo & mọi icon (căn chính giữa 64px) và cố định chiều cao mọi hàng nhóm (24px) & mục menu (40px).
 * - Khi lia chuột mở rộng: không lệch 1 pixel theo cả chiều ngang lẫn chiều dọc, chỉ hiện mượt chữ và badge bên phải.
 */
export function SidebarContent({ mode, collapsed, badges, onNavigate }: SidebarContentProps) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { token } = antdTheme.useToken()

  const groups = getNavGroups(user, !env.enforceRouteGuard)
  const activePath = findRouteForPath(pathname)?.path ?? ROUTE_PATHS.dashboard
  const isCollapsed = mode === 'desktop' && collapsed

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', userSelect: 'none' }}>
      {/* Logo cố định tọa độ X=17px (17 + 30 + 17 = 64px) để không nhảy khi mở rộng */}
      <Link
        to={ROUTE_PATHS.dashboard}
        onClick={onNavigate}
        style={{
          height: 56,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          paddingInlineStart: 17,
          paddingInlineEnd: 12,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          flexShrink: 0,
          overflow: 'hidden',
          textDecoration: 'none',
        }}
      >
        <img
          src="/images/logo-giahuy.png"
          alt="Gia Huy Gas"
          style={{ width: 30, height: 30, objectFit: 'contain', flexShrink: 0 }}
        />
        <div
          style={{
            minWidth: 0,
            lineHeight: 1.2,
            opacity: isCollapsed ? 0 : 1,
            transition: 'opacity 0.16s ease',
            pointerEvents: isCollapsed ? 'none' : 'auto',
          }}
        >
          <Typography.Text strong style={{ display: 'block', fontSize: 15, whiteSpace: 'nowrap' }}>
            Gia Huy Gas
          </Typography.Text>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11, whiteSpace: 'nowrap' }}>
            Quản lý phân phối
          </Typography.Text>
        </div>
      </Link>

      {/* Danh sách nhóm & mục menu cố định chiều cao & tọa độ X — 100% thống nhất giữa thu và mở */}
      <nav
        aria-label="Menu chính"
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '8px 8px 12px',
        }}
      >
        {groups.map((group, groupIndex) => (
          <div key={group.label ?? 'home'} style={{ marginTop: groupIndex === 0 ? 0 : 6 }}>
            {group.label ? (
              <div
                style={{
                  height: 24,
                  display: 'flex',
                  alignItems: 'center',
                  paddingInlineStart: 12,
                  paddingInlineEnd: 8,
                  overflow: 'hidden',
                }}
              >
                {isCollapsed ? (
                  <div
                    aria-hidden="true"
                    style={{
                      width: 24,
                      height: 1,
                      background: token.colorBorderSecondary,
                    }}
                  />
                ) : (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: token.colorTextTertiary,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {group.label}
                  </span>
                )}
              </div>
            ) : null}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {group.items.map((item) => {
                const active = item.path === activePath
                const Icon = item.icon
                const badge = badgeForPath(item.path, badges)

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onNavigate}
                    title={isCollapsed ? (badge ? `${item.title} (${badge.title})` : item.title) : undefined}
                    className="transition-colors duration-fast hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    style={{
                      height: 40,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      paddingInlineStart: 15,
                      paddingInlineEnd: 10,
                      borderRadius: 8,
                      overflow: 'hidden',
                      textDecoration: 'none',
                      background: active ? token.colorPrimaryBg : undefined,
                      color: active ? token.colorPrimary : token.colorText,
                      fontWeight: active ? 600 : 500,
                      fontSize: 14,
                    }}
                  >
                    <span
                      style={{
                        position: 'relative',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 18,
                        height: 18,
                        flexShrink: 0,
                      }}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      {isCollapsed && badge ? (
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            top: -3,
                            right: -4,
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: badge.color,
                          }}
                        />
                      ) : null}
                    </span>

                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        opacity: isCollapsed ? 0 : 1,
                        transition: 'opacity 0.16s ease',
                        pointerEvents: isCollapsed ? 'none' : 'auto',
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.title}
                      </span>
                      {badge ? (
                        <Badge count={badge.count} overflowCount={99} size="small" color={badge.color} title={badge.title} />
                      ) : null}
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  )
}
