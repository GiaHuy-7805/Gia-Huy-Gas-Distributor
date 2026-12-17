/** Lỗi nhập liệu hiện ngay dưới ô nhập (quy ước giao diện WF). Gắn `aria-describedby` với `id`. */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null
  return <p id={id} role="alert" className="text-sm text-destructive">{message}</p>
}
