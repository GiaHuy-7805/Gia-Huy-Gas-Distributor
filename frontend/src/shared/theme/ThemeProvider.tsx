import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext, type Theme, type ThemeContextValue } from './themeContext'

const THEME_STORAGE_KEY = 'GiaHuyGas.theme'

function readInitialTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // localStorage bị chặn: dùng theo hệ thống.
  }
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

/**
 * Light/dark bằng class `.dark` trên <html> (token trong shared/styles/tokens.css).
 * Chỉ ghi lựa chọn vào localStorage khi người dùng chủ động đổi; chưa chọn thì theo cài đặt hệ thống.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readInitialTheme)

  // Layout effect: áp theme trước khi trình duyệt vẽ để không nhấp nháy.
  useLayoutEffect(() => {
    applyTheme(theme)
  }, [theme])

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Không lưu được: theme chỉ có hiệu lực tới khi tải lại trang.
    }
  }, [])

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [setTheme, theme])
  const syncDocument = useCallback(() => applyTheme(theme), [theme])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme, syncDocument }),
    [theme, setTheme, toggleTheme, syncDocument],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
