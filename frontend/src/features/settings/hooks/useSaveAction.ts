import { useCallback, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import type { FieldErrors } from '../../../shared/api/types'
import { formatDateTime } from '../../../shared/utils/format'

export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string }

/** Chạy một lệnh lưu và theo dõi `saving` / kết quả thành công hoặc thất bại để hiện cho người dùng. */
export function useSaveAction() {
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<SaveStatus>({ kind: 'idle' })

  const run = useCallback(
    async <R>(
      action: () => Promise<R>,
      options: { onSuccess: (result: R) => void; onFieldErrors?: (errors: FieldErrors) => void; successMessage?: string },
    ): Promise<boolean> => {
      setSaving(true)
      setStatus({ kind: 'idle' })
      try {
        const result = await action()
        options.onSuccess(result)
        setStatus({ kind: 'success', message: `${options.successMessage ?? 'Đã lưu thay đổi'} lúc ${formatDateTime(new Date())}.` })
        return true
      } catch (error) {
        const fieldErrors = getFieldErrors(error)
        if (Object.keys(fieldErrors).length > 0) options.onFieldErrors?.(fieldErrors)
        setStatus({ kind: 'error', message: `Chưa lưu được. ${getErrorMessage(error)}` })
        return false
      } finally {
        setSaving(false)
      }
    },
    [],
  )

  const clear = useCallback(() => setStatus({ kind: 'idle' }), [])

  return { saving, status, run, clear }
}
