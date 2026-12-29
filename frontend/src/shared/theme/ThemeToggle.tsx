import { MoonOutlined, SunOutlined } from '@ant-design/icons'
import { Button, Tooltip } from 'antd'
import { useTheme } from './useTheme'

/** Nút chuyển giao diện sáng/tối chuẩn Ant Design. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const label = dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'

  return (
    <Tooltip title={label}>
      <Button
        type="text"
        onClick={toggleTheme}
        aria-label={label}
        icon={dark ? <SunOutlined /> : <MoonOutlined />}
      />
    </Tooltip>
  )
}
