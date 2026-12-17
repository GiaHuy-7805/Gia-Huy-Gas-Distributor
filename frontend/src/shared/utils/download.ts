/** Tải một file văn bản về máy. `withBom` giúp Excel đọc đúng tiếng Việt UTF-8 khi mở file CSV. */
export function downloadTextFile(filename: string, content: string, mimeType: string, withBom = false): void {
  const blob = new Blob([withBom ? '﻿' : '', content], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Thu hồi sau khi trình duyệt đã bắt đầu tải.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
