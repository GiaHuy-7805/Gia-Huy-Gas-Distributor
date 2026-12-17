import { createContext } from 'react'

export type Theme = 'light' | 'dark'

export interface ThemeContextValue {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  /** Áp lại theme hiện tại lên <html>. Dùng khi một trang khác (Design System) vừa tự đổi class `.dark`. */
  syncDocument: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
