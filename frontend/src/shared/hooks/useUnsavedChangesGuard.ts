import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

/**
 * Chặn rời trang khi còn thay đổi chưa lưu:
 * - điều hướng trong ứng dụng → trả về `blocker` để hiện hộp thoại xác nhận;
 * - đóng tab/tải lại → hộp thoại gốc của trình duyệt.
 * Chỉ chặn khi đổi đường dẫn; đổi tab bằng query (`?tab=`) không bị chặn.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => isDirty && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!isDirty) return undefined
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  return blocker
}
