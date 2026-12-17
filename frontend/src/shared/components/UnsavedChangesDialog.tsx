import type { Blocker } from 'react-router-dom'
import { ConfirmDialog } from './ConfirmDialog'

/** Hộp thoại khi người dùng rời trang lúc còn thay đổi chưa lưu. Gắn với `useUnsavedChangesGuard`. */
export function UnsavedChangesDialog({ blocker }: { blocker: Blocker }) {
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => {
        if (!open && blocker.state === 'blocked') blocker.reset()
      }}
      title="Rời trang mà chưa lưu?"
      description="Bạn có thay đổi chưa lưu. Nếu rời đi bây giờ, các thay đổi này sẽ bị mất."
      confirmLabel="Rời đi, bỏ thay đổi"
      cancelLabel="Ở lại chỉnh sửa"
      destructive
      onConfirm={() => {
        if (blocker.state === 'blocked') blocker.proceed()
      }}
    />
  )
}
