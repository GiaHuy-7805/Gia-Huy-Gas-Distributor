import { useEffect, useState } from 'react'
import { LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { FormField } from '../../../shared/components/FormField'
import type { FieldErrors } from '../../../shared/api/types'
import { Card, CardContent, CardHeader, CardTitle, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea } from '../../../shared/ui'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { PAPER_SIZE_OPTIONS } from '../constants'
import { useDraftForm } from '../hooks/useDraftForm'
import { useSaveAction } from '../hooks/useSaveAction'
import { settingsService } from '../services/settingsService'
import type { PaperSize, StoreProfile } from '../types'
import { hasErrors, validateStoreProfile } from '../utils'
import { FormActionBar } from './FormActionBar'
import { SettingsSection } from './SettingsSection'

interface TabProps {
  onDirtyChange: (dirty: boolean) => void
}

export function StoreTab({ onDirtyChange }: TabProps) {
  const { state, reload } = useLoadState(() => settingsService.getStoreProfile())
  if (state.status === 'loading') return <LoadingBlock label="Đang tải thông tin cửa hàng…" />
  if (state.status === 'error') return <LoadErrorNotice error={state.error} onRetry={reload} />
  return <StoreForm initial={state.data} onDirtyChange={onDirtyChange} />
}

function StoreForm({ initial, onDirtyChange }: { initial: StoreProfile; onDirtyChange: (dirty: boolean) => void }) {
  const form = useDraftForm<StoreProfile>(initial)
  const { saving, status, run, clear } = useSaveAction()
  const [errors, setErrors] = useState<FieldErrors>({})
  const { draft, dirty } = form

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const edit = (changes: Partial<StoreProfile>) => {
    form.patch(changes)
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(changes)) delete next[key]
      return next
    })
  }

  const save = async () => {
    const found = validateStoreProfile(draft)
    setErrors(found)
    if (hasErrors(found)) return
    await run(() => settingsService.saveStoreProfile({ ...draft, name: draft.name.trim(), address: draft.address.trim(), taxCode: draft.taxCode.trim() }), {
      onSuccess: (saved) => form.commit(saved),
      onFieldErrors: setErrors,
      successMessage: 'Đã lưu thông tin cửa hàng',
    })
  }

  const cancel = () => {
    form.reset()
    setErrors({})
    clear()
  }

  return (
    <div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-6">
          <SettingsSection title="Thông tin cửa hàng" description="Hiển thị trên hóa đơn và các màn hình in.">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="store-name" label="Tên cửa hàng" required error={errors.name} className="sm:col-span-2">
                {(control) => <Input {...control} value={draft.name} maxLength={120} onChange={(event) => edit({ name: event.target.value })} />}
              </FormField>
              <FormField id="store-address" label="Địa chỉ" required error={errors.address} className="sm:col-span-2">
                {(control) => <Input {...control} value={draft.address} maxLength={255} onChange={(event) => edit({ address: event.target.value })} />}
              </FormField>
              <FormField id="store-phone" label="Số điện thoại" required error={errors.phone}>
                {(control) => <Input {...control} type="tel" inputMode="tel" value={draft.phone} onChange={(event) => edit({ phone: event.target.value })} />}
              </FormField>
              <FormField id="store-tax" label="Mã số thuế" helper="Không bắt buộc. Để trống nếu cửa hàng chưa có." error={errors.taxCode}>
                {(control) => <Input {...control} inputMode="numeric" value={draft.taxCode} maxLength={14} onChange={(event) => edit({ taxCode: event.target.value })} />}
              </FormField>
            </div>
          </SettingsSection>

          <SettingsSection title="Mẫu hóa đơn" description="Lời cảm ơn và khổ giấy khi in hóa đơn.">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="store-footer"
                label="Lời cảm ơn cuối hóa đơn"
                helper={`${draft.invoiceFooter.length}/200 ký tự`}
                error={errors.invoiceFooter}
                className="sm:col-span-2"
              >
                {(control) => <Textarea {...control} rows={3} value={draft.invoiceFooter} onChange={(event) => edit({ invoiceFooter: event.target.value })} />}
              </FormField>
              <FormField id="store-paper" label="Khổ in" helper="Áp dụng cho hóa đơn in từ lúc lưu trở đi.">
                {(control) => (
                  <Select value={draft.paperSize} onValueChange={(value) => edit({ paperSize: value as PaperSize })}>
                    <SelectTrigger {...control}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PAPER_SIZE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
            </div>
          </SettingsSection>
        </div>

        <ReceiptPreview profile={draft} />
      </div>

      <FormActionBar dirty={dirty} saving={saving} status={status} onSave={save} onCancel={cancel} onDismissStatus={clear} />
    </div>
  )
}

/** Xem trước bố cục hóa đơn theo thông tin đang nhập. Chỉ để minh họa, không phải hóa đơn thật. */
function ReceiptPreview({ profile }: { profile: StoreProfile }) {
  const paper = PAPER_SIZE_OPTIONS.find((option) => option.value === profile.paperSize)
  const narrow = paper !== undefined && paper.widthMm <= 80
  return (
    <Card className="self-start xl:sticky xl:top-20">
      <CardHeader>
        <CardTitle>Xem trước hóa đơn</CardTitle>
        <p className="text-xs text-muted-foreground">Minh họa bố cục, không phải hóa đơn thật.</p>
      </CardHeader>
      <CardContent>
        <div
          className="mx-auto space-y-3 rounded-md border border-dashed bg-background p-4 text-center text-xs"
          style={{ maxWidth: narrow ? `${(paper?.widthMm ?? 80) * 3.6}px` : '100%' }}
          aria-label="Bản xem trước hóa đơn"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-bold">{profile.name.trim() || 'Tên cửa hàng'}</p>
            <p className="text-muted-foreground">{profile.address.trim() || 'Địa chỉ cửa hàng'}</p>
            <p className="text-muted-foreground">ĐT: {profile.phone.trim() || '—'}</p>
            {profile.taxCode.trim() ? <p className="text-muted-foreground">MST: {profile.taxCode.trim()}</p> : null}
          </div>
          <p className="border-y border-dashed py-3 text-muted-foreground">Nội dung đơn hàng</p>
          <p className="whitespace-pre-line text-muted-foreground">{profile.invoiceFooter.trim() || 'Lời cảm ơn cuối hóa đơn'}</p>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">Khổ giấy: {paper?.label ?? profile.paperSize}</p>
      </CardContent>
    </Card>
  )
}
