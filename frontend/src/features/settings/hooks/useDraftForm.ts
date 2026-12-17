import { useCallback, useState } from 'react'
import { isDeepEqual } from '../../../shared/utils/isDeepEqual'

/**
 * Trạng thái form có "bản đã lưu" (baseline) và "bản đang sửa" (draft).
 * `dirty` = draft khác baseline; `reset` = Hủy thay đổi; `commit` = ghi nhận bản mới vừa được backend lưu.
 */
export function useDraftForm<T extends object>(initial: T) {
  const [baseline, setBaseline] = useState<T>(initial)
  const [draft, setDraft] = useState<T>(initial)

  const dirty = !isDeepEqual(draft, baseline)
  const patch = useCallback((changes: Partial<T>) => setDraft((current) => ({ ...current, ...changes })), [])
  const reset = useCallback(() => setDraft(baseline), [baseline])
  const commit = useCallback((saved: T) => {
    setBaseline(saved)
    setDraft(saved)
  }, [])

  return { draft, baseline, dirty, setDraft, patch, reset, commit }
}
