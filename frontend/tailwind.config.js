/**
 * Tailwind chỉ ánh xạ tên tiện ích sang CSS variables trong src/shared/styles/tokens.css.
 * Muốn đổi giao diện: sửa tokens.css, không sửa giá trị ở đây.
 */
const color = (name) => `hsl(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  corePlugins: {
    preflight: false,
  },
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: color('background'),
        foreground: color('foreground'),
        card: { DEFAULT: color('card'), foreground: color('card-foreground') },
        popover: { DEFAULT: color('popover'), foreground: color('popover-foreground') },
        primary: { DEFAULT: color('primary'), hover: color('primary-hover'), foreground: color('primary-foreground') },
        secondary: { DEFAULT: color('secondary'), foreground: color('secondary-foreground') },
        muted: { DEFAULT: color('muted'), foreground: color('muted-foreground') },
        accent: { DEFAULT: color('accent'), foreground: color('accent-foreground') },
        destructive: { DEFAULT: color('destructive'), foreground: color('destructive-foreground') },
        success: { DEFAULT: color('success'), foreground: color('success-foreground'), soft: color('success-soft') },
        warning: { DEFAULT: color('warning'), foreground: color('warning-foreground'), soft: color('warning-soft') },
        info: { DEFAULT: color('info'), foreground: color('info-foreground'), soft: color('info-soft') },
        border: color('border'),
        input: color('input'),
        ring: color('ring'),
        sidebar: {
          DEFAULT: color('sidebar'),
          foreground: color('sidebar-foreground'),
          muted: color('sidebar-muted'),
          border: color('sidebar-border'),
          active: color('sidebar-active'),
          'active-foreground': color('sidebar-active-foreground'),
          hover: color('sidebar-hover'),
        },
        status: {
          new: color('status-new'),
          completed: color('status-completed'),
          cancelled: color('status-cancelled'),
          paid: color('status-paid'),
          partial: color('status-partial'),
          credit: color('status-credit'),
        },
      },
      fontFamily: { sans: ['var(--font-sans)'], mono: ['var(--font-mono)'] },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
      },
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
      letterSpacing: { label: 'var(--tracking-label)' },
      transitionDuration: {
        fast: 'var(--duration-fast)',
        normal: 'var(--duration-normal)',
        slow: 'var(--duration-slow)',
      },
      zIndex: {
        dropdown: 'var(--z-dropdown)',
        overlay: 'var(--z-overlay)',
        modal: 'var(--z-modal)',
        popover: 'var(--z-popover)',
        toast: 'var(--z-toast)',
      },
    },
  },
  plugins: [],
}
