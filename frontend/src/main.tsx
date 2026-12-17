import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './shared/styles/index.css'
import App from './app/App'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Không tìm thấy phần tử #root để khởi chạy ứng dụng.')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
