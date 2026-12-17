import { useBlocker } from 'react-router-dom'
import { useEffect } from 'react'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'

/**
 * Cảnh báo khi rời trang lúc còn thay đổi chưa lưu: điều hướng trong ứng dụng (hộp thoại) và
 * đóng/tải lại tab (hộp thoại của trình duyệt). `canLeave()` đọc trạng thái mới nhất tại thời điểm rời.
 */
export function UnsavedChangesDialog({ dirty, canLeave }: { dirty: boolean; canLeave: () => boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && !canLeave() && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!dirty) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  return (
    <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => { if (!open && blocker.state === 'blocked') blocker.reset() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rời trang mà chưa lưu?</DialogTitle>
          <DialogDescription>Các thay đổi trong biểu mẫu sẽ bị mất.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => blocker.state === 'blocked' && blocker.reset()}>Ở lại chỉnh sửa</Button>
          <Button type="button" variant="destructive" onClick={() => blocker.state === 'blocked' && blocker.proceed()}>Rời trang</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
