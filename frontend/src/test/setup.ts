import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// File này được nạp qua `test.setupFiles` trong vite.config.ts.
// Test có `// @vitest-environment node` không có `window`/`document`, nên
// phần dọn dẹp DOM chỉ chạy khi môi trường là jsdom.
afterEach(() => {
  if (typeof window === 'undefined') return
  cleanup()
  window.localStorage.clear()
})