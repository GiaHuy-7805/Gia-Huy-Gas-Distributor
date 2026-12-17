import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { FieldErrors } from '../../../shared/api/types'
import { LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { FormField } from '../../../shared/components/FormField'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Badge, Button, Input, StatusBadge, Switch, Textarea } from '../../../shared/ui'
import { useDraftForm } from '../hooks/useDraftForm'
import { useSaveAction } from '../hooks/useSaveAction'
import { settingsService } from '../services/settingsService'
import type { CatalogsPayload, EditableCatalogs } from '../types'
import { hasErrors, validateCatalogs } from '../utils'
import { FormActionBar } from './FormActionBar'
import { SettingsSection } from './SettingsSection'

export function CatalogsTab({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const { state, reload } = useLoadState(() => settingsService.getCatalogs())
  if (state.status === 'loading') return <LoadingBlock label="Đang tải danh mục…" />
  if (state.status === 'error') return <LoadErrorNotice error={state.error} onRetry={reload} />
  return <CatalogsForm payload={state.data} onDirtyChange={onDirtyChange} />
}

function CatalogsForm({ payload, onDirtyChange }: { payload: CatalogsPayload; onDirtyChange: (dirty: boolean) => void }) {
  const form = useDraftForm<EditableCatalogs>(payload.editable)
  const { saving, status, run, clear } = useSaveAction()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [readonly, setReadonly] = useState(payload.readonly)
  const newRowCounter = useRef(0)
  const [focusId, setFocusId] = useState<string | null>(null)
  const { draft, dirty } = form

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    if (focusId) document.getElementById(`payment-name-${focusId}`)?.focus()
  }, [focusId])

  const clearError = (key: string) =>
    setErrors((current) => {
      const next = { ...current }
      delete next[key]
      delete next.paymentMethods
      return next
    })

  const updateMethod = (id: string, changes: Partial<EditableCatalogs['paymentMethods'][number]>) => {
    form.patch({ paymentMethods: draft.paymentMethods.map((method) => (method.id === id ? { ...method, ...changes } : method)) })
    clearError(`payment:${id}`)
  }

  const addMethod = () => {
    newRowCounter.current += 1
    const id = `new-${newRowCounter.current}`
    form.patch({ paymentMethods: [...draft.paymentMethods, { id, name: '', active: true }] })
    setFocusId(id)
  }

  const removeNewMethod = (id: string) => {
    form.patch({ paymentMethods: draft.paymentMethods.filter((method) => method.id !== id) })
    clearError(`payment:${id}`)
  }

  const updateGroup = (code: string, description: string) => {
    form.patch({ customerGroups: draft.customerGroups.map((group) => (group.code === code ? { ...group, description } : group)) })
    clearError(`group:${code}`)
  }

  const save = async () => {
    const found = validateCatalogs(draft)
    setErrors(found)
    if (hasErrors(found)) return
    await run(() => settingsService.saveCatalogs(draft), {
      onSuccess: (saved) => {
        form.commit(saved.editable)
        setReadonly(saved.readonly)
      },
      onFieldErrors: setErrors,
      successMessage: 'Đã lưu danh mục',
    })
  }

  const cancel = () => {
    form.reset()
    setErrors({})
    clear()
  }

  return (
    <div>
      <div className="space-y-6">
        <SettingsSection title="Hình thức thanh toán" description="Hiện trong màn tạo đơn và thu nợ. Hình thức đã dùng không xóa được; hãy tắt “Đang dùng” để giữ lịch sử.">
          {errors.paymentMethods ? <InlineNotice variant="error" className="mb-4">{errors.paymentMethods}</InlineNotice> : null}
          <ul className="space-y-3">
            {draft.paymentMethods.map((method) => {
              const isNew = method.id.startsWith('new-')
              return (
                <li key={method.id} className="flex flex-wrap items-start gap-3 rounded-lg border p-3 sm:flex-nowrap">
                  <FormField id={`payment-name-${method.id}`} label="Tên hình thức" error={errors[`payment:${method.id}`]} className="min-w-0 flex-1">
                    {(control) => <Input {...control} value={method.name} maxLength={50} placeholder="Ví dụ: Tiền mặt" onChange={(event) => updateMethod(method.id, { name: event.target.value })} />}
                  </FormField>
                  <div className="flex items-center gap-2 pt-7">
                    <Switch id={`payment-active-${method.id}`} checked={method.active} onCheckedChange={(checked) => updateMethod(method.id, { active: checked })} aria-label={`Đang dùng: ${method.name || 'hình thức mới'}`} />
                    <span className="w-20 text-sm text-muted-foreground">{method.active ? 'Đang dùng' : 'Ngừng dùng'}</span>
                    {isNew ? (
                      <Button variant="ghost" size="icon" aria-label="Xóa dòng mới này" onClick={() => removeNewMethod(method.id)}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
          <Button variant="outline" size="sm" className="mt-3" onClick={addMethod}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Thêm hình thức thanh toán
          </Button>
        </SettingsSection>

        <SettingsSection title="Nhóm khách" description="Hai nhóm cố định vì quy tắc giá và thu nợ phụ thuộc vào mã nhóm; chỉ chỉnh được phần mô tả.">
          <div className="space-y-4">
            {draft.customerGroups.map((group) => (
              <div key={group.code} className="space-y-2">
                <StatusBadge status={group.code} showDescription />
                <FormField id={`group-${group.code}`} label={`Mô tả nhóm ${group.code}`} helper={`${group.description.length}/200 ký tự`} error={errors[`group:${group.code}`]}>
                  {(control) => <Textarea {...control} rows={2} value={group.description} onChange={(event) => updateGroup(group.code, event.target.value)} />}
                </FormField>
              </div>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection title="Danh mục do trang khác quản lý" description="Chỉ xem ở đây để đối chiếu, không chỉnh trong Cài đặt.">
          <div className="space-y-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">Loại hàng</p>
                <Button asChild variant="link" size="sm" className="h-auto p-0">
                  <Link to={ROUTE_PATHS.catalog}>Quản lý ở Thương hiệu, loại hàng <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></Link>
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {readonly.productCategories.map((name) => <Badge key={name} variant="secondary">{name}</Badge>)}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Mức tồn tối thiểu theo loại hàng đặt ở tab Thông số hệ thống.</p>
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">Trạng thái vỏ</p>
                <Button asChild variant="link" size="sm" className="h-auto p-0">
                  <Link to={ROUTE_PATHS.containers}>Quản lý ở trang Vỏ bình <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></Link>
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {readonly.containerStatuses.map((item) => <StatusBadge key={item.code} status={item.code} />)}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Việc thêm trạng thái vỏ nằm ở trang Vỏ bình (UC-15, WF-11); chỉ ADMIN được sửa, MANAGER và STAFF chỉ xem.
              </p>
            </div>
          </div>
        </SettingsSection>
      </div>

      <FormActionBar dirty={dirty} saving={saving} status={status} onSave={save} onCancel={cancel} onDismissStatus={clear} />
    </div>
  )
}
