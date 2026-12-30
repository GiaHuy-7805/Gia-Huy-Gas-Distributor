import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Backend cho phép CORS từ http://localhost:5173 nên giữ nguyên cổng này.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  test: {
    // Quy ước: mặc định chạy trong jsdom vì phần lớn test là component React.
    // Test thuần Node (không cần DOM) có thể ghi ở dòng đầu file:
    //   // @vitest-environment node
    environment: 'jsdom',
    testTimeout: 15000,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'qa/**/*.test.{ts,tsx}'],
  },
})