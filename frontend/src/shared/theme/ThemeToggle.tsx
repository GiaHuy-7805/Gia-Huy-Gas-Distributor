import { Moon, Sun } from 'lucide-react'
import { Button } from '../ui'
import { useTheme } from './useTheme'

/** Nút chuyển giao diện sáng/tối. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const label = dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'

  return (
    <Button type="button" variant="ghost" size="icon" onClick={toggleTheme} aria-label={label} title={label}>
      {dark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
    </Button>
  )
}
