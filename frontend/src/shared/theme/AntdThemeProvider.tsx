import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd'
import viVN from 'antd/locale/vi_VN'
import dayjs from 'dayjs'
import 'dayjs/locale/vi'
import type { ReactNode } from 'react'
import { useTheme } from './useTheme'

dayjs.locale('vi')

/**
 * Cấu hình theme Ant Design Pro v6 toàn cục:
 * - Tiếng Việt chuẩn (`viVN` + `dayjs/locale/vi`).
 * - Đồng bộ tự động Light / Dark theo ThemeProvider (`defaultAlgorithm` / `darkAlgorithm`).
 * - Màu chủ đạo xanh Ant Design Pro (`#1677ff`), font `Be Vietnam Pro`, khoảng cách & bo góc đồng nhất.
 */
export function AntdThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: '#1677ff',
          colorInfo: '#1677ff',
          colorSuccess: '#52c41a',
          colorWarning: '#faad14',
          colorError: '#ff4d4f',
          fontFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          borderRadius: 6,
          borderRadiusLG: 10,
          ...(isDark
            ? {
                colorBgLayout: '#0b1426',
                colorBgContainer: '#111c33',
                colorBgElevated: '#172542',
                colorBorderSecondary: '#1f2f4d',
              }
            : {
                colorBgLayout: '#f5f7fa',
                colorBgContainer: '#ffffff',
                colorBgElevated: '#ffffff',
                colorBorderSecondary: '#eef1f6',
              }),
        },
        components: {
          Layout: {
            headerBg: isDark ? '#111c33' : '#ffffff',
            siderBg: isDark ? '#0e172a' : '#ffffff',
            bodyBg: isDark ? '#0b1426' : '#f5f7fa',
            headerHeight: 56,
            headerPadding: '0 20px',
          },
          Menu: {
            itemBorderRadius: 8,
            itemMarginInline: 8,
            itemHeight: 40,
            activeBarBorderWidth: 0,
            darkItemBg: '#0e172a',
            darkSubMenuItemBg: '#0b1324',
          },
          Card: {
            borderRadiusLG: 10,
            paddingLG: 20,
          },
          Table: {
            headerBg: isDark ? '#16233d' : '#fafafa',
            headerBorderRadius: 8,
            cellPaddingBlock: 11,
            cellPaddingInline: 12,
          },
          Button: {
            fontWeight: 500,
          },
          DatePicker: {
            borderRadiusLG: 12,
            borderRadiusSM: 8,
            cellHeight: 30,
            cellWidth: 36,
          },
        },
      }}
    >
      <AntdApp>{children}</AntdApp>
    </ConfigProvider>
  )
}
