import { useCallback, useState } from 'react'
import { isDeepEqual } from '../../../shared/utils/isDeepEqual'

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
