import { useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

interface UseSmartBackOptions {
  /** Đường dẫn mặc định khi mở trực tiếp trang con mà không có lịch sử điều hướng trước đó. */
  fallbackTo: string
  /** Callback tùy chỉnh (ví dụ đóng form nội tuyến thay vì đổi route). */
  onBack?: () => void
  /** Cho phép nhấn phím Esc để quay lại nhanh (mặc định true). */
  enableEscape?: boolean
  /** Tắt phím Esc khi form đang có dữ liệu chưa lưu. */
  disableEscape?: boolean
}

const OPEN_OVERLAY_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper]'

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * Điều hướng quay lại thông minh cho mọi trang con:
 * - Nếu người dùng đi từ trang nội bộ trước đó (vd: Trang chủ → Chi tiết đơn), quay đúng về trang trước (`navigate(-1)`).
 * - Nếu mở trực tiếp URL, chuyển về `fallbackTo`.
 * - Hỗ trợ nhấn phím `Esc` để thoát nhanh khi không có hộp thoại mở hay đang gõ trong ô nhập.
 */
export function useSmartBack({ fallbackTo, onBack, enableEscape = true, disableEscape = false }: UseSmartBackOptions) {
  const navigate = useNavigate()

  const goBack = useCallback(() => {
    if (onBack) {
      onBack()
      return
    }
    const historyState = window.history.state as { idx?: number } | null
    if (typeof historyState?.idx === 'number' && historyState.idx > 0) {
      navigate(-1)
      return
    }
    navigate(fallbackTo)
  }, [fallbackTo, navigate, onBack])

  useEffect(() => {
    if (!enableEscape || disableEscape) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      if (isEditableElement(event.target)) return
      if (document.querySelector(OPEN_OVERLAY_SELECTOR)) return
      event.preventDefault()
      goBack()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [disableEscape, enableEscape, goBack])

  return goBack
}
