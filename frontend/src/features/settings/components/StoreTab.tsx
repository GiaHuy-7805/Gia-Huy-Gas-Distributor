import { useEffect, useState } from 'react'
import { LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { FormField } from '../../../shared/components/FormField'
import type { FieldErrors } from '../../../shared/api/types'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '../../../shared/ui'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import {
  buildDynamicVietQrUrl,
  DEFAULT_VIETQR_ACCOUNT,
  VIETQR_BANK_OPTIONS,
  VIETQR_TEMPLATE_OPTIONS,
  vietQrService,
  type VietQrSettings,
} from '../../orders/services/vietQrService'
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

interface StoreAndQrBundle {
  profile: StoreProfile
  vietQr: VietQrSettings
}

function validateVietQr(qr: VietQrSettings): FieldErrors {
  const found: FieldErrors = {}
  if (!qr.bankCode.trim()) found.bankCode = 'Chọn mã ngân hàng nhận chuyển khoản.'
  if (!qr.accountNumber.trim()) found.accountNumber = 'Nhập số tài khoản nhận chuyển khoản.'
  else if (!/^[A-Za-z0-9]{4,30}$/.test(qr.accountNumber.trim())) found.accountNumber = 'Số tài khoản chỉ gồm chữ/số, từ 4 đến 30 ký tự.'
  if (!qr.accountName.trim()) found.accountName = 'Nhập tên chủ tài khoản (không dấu).'
  return found
}

export function StoreTab({ onDirtyChange }: TabProps) {
  const { state, reload } = useLoadState<StoreAndQrBundle>(async () => {
    const [profile, vietQr] = await Promise.all([
      settingsService.getStoreProfile(),
      vietQrService.getSettings().catch(() => ({ ...DEFAULT_VIETQR_ACCOUNT })),
    ])
    return { profile, vietQr }
  })
  if (state.status === 'loading') return <LoadingBlock label="Đang tải thông tin cửa hàng…" />
  if (state.status === 'error') return <LoadErrorNotice error={state.error} onRetry={reload} />
  return <StoreForm initial={state.data} onDirtyChange={onDirtyChange} />
}

function StoreForm({ initial, onDirtyChange }: { initial: StoreAndQrBundle; onDirtyChange: (dirty: boolean) => void }) {
  const profileForm = useDraftForm<StoreProfile>(initial.profile)
  const qrForm = useDraftForm<VietQrSettings>(initial.vietQr)
  const { saving, status, run, clear } = useSaveAction()
  const [errors, setErrors] = useState<FieldErrors>({})
  const draft = profileForm.draft
  const qrDraft = qrForm.draft
  const dirty = profileForm.dirty || qrForm.dirty

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const editProfile = (changes: Partial<StoreProfile>) => {
    profileForm.patch(changes)
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(changes)) delete next[key]
      return next
    })
  }

  const editQr = (changes: Partial<VietQrSettings>) => {
    qrForm.patch(changes)
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(changes)) delete next[key]
      return next
    })
  }

  const selectBank = (bankCode: string) => {
    const matched = VIETQR_BANK_OPTIONS.find((item) => item.code === bankCode)
    editQr({ bankCode, bankName: matched?.name ?? bankCode })
  }

  const save = async () => {
    const found: FieldErrors = {
      ...validateStoreProfile(draft),
      ...validateVietQr(qrDraft),
    }
    setErrors(found)
    if (hasErrors(found)) return

    await run(
      async () => {
        const [savedProfile, savedQr] = await Promise.all([
          profileForm.dirty
            ? settingsService.saveStoreProfile({
                ...draft,
                name: draft.name.trim(),
                address: draft.address.trim(),
                taxCode: draft.taxCode.trim(),
              })
            : Promise.resolve(draft),
          qrForm.dirty
            ? vietQrService.updateSettings({
                ...qrDraft,
                bankCode: qrDraft.bankCode.trim().toUpperCase(),
                bankName: qrDraft.bankName.trim() || qrDraft.bankCode.trim().toUpperCase(),
                accountNumber: qrDraft.accountNumber.trim(),
                accountName: qrDraft.accountName.trim().toUpperCase(),
              })
            : Promise.resolve(qrDraft),
        ])
        return { profile: savedProfile, vietQr: savedQr }
      },
      {
        onSuccess: ({ profile, vietQr }) => {
          profileForm.commit(profile)
          qrForm.commit(vietQr)
        },
        onFieldErrors: setErrors,
        successMessage: 'Đã lưu thông tin cửa hàng và tài khoản VietQR',
      },
    )
  }

  const cancel = () => {
    profileForm.reset()
    qrForm.reset()
    setErrors({})
    clear()
  }

  const bankSelectOptions = VIETQR_BANK_OPTIONS.some((b) => b.code === qrDraft.bankCode)
    ? VIETQR_BANK_OPTIONS
    : [{ code: qrDraft.bankCode, name: qrDraft.bankName || qrDraft.bankCode }, ...VIETQR_BANK_OPTIONS]

  return (
    <div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <SettingsSection title="Thông tin cửa hàng">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="store-name" label="Tên cửa hàng" required error={errors.name} className="sm:col-span-2">
                {(control) => <Input {...control} value={draft.name} maxLength={120} onChange={(event) => editProfile({ name: event.target.value })} />}
              </FormField>
              <FormField id="store-address" label="Địa chỉ" required error={errors.address} className="sm:col-span-2">
                {(control) => <Input {...control} value={draft.address} maxLength={255} onChange={(event) => editProfile({ address: event.target.value })} />}
              </FormField>
              <FormField id="store-phone" label="Số điện thoại" required error={errors.phone}>
                {(control) => <Input {...control} type="tel" inputMode="tel" value={draft.phone} onChange={(event) => editProfile({ phone: event.target.value })} />}
              </FormField>
              <FormField id="store-tax" label="Mã số thuế" helper="Không bắt buộc. Để trống nếu cửa hàng chưa có." error={errors.taxCode}>
                {(control) => <Input {...control} inputMode="numeric" value={draft.taxCode} maxLength={14} onChange={(event) => editProfile({ taxCode: event.target.value })} />}
              </FormField>
            </div>
          </SettingsSection>

          <SettingsSection title="Mẫu hóa đơn">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="store-footer"
                label="Lời cảm ơn cuối hóa đơn"
                helper={`${draft.invoiceFooter.length}/200 ký tự`}
                error={errors.invoiceFooter}
                className="sm:col-span-2"
              >
                {(control) => <Textarea {...control} rows={3} value={draft.invoiceFooter} onChange={(event) => editProfile({ invoiceFooter: event.target.value })} />}
              </FormField>
              <FormField id="store-paper" label="Khổ in" helper="Áp dụng cho hóa đơn in từ lúc lưu trở đi.">
                {(control) => (
                  <Select value={draft.paperSize} onValueChange={(value) => editProfile({ paperSize: value as PaperSize })}>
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

          <SettingsSection title="Tài khoản nhận chuyển khoản VietQR">
            <p className="mb-4 -mt-1 text-xs text-muted-foreground">
              Thay đổi tài khoản tại đây sẽ cập nhật đồng bộ mã QR trên toàn bộ hóa đơn in và hộp thoại Thanh toán QR.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="vietqr-bank" label="Ngân hàng (chuẩn NAPAS)" required error={errors.bankCode} className="sm:col-span-2">
                {(control) => (
                  <Select value={qrDraft.bankCode} onValueChange={selectBank}>
                    <SelectTrigger {...control}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {bankSelectOptions.map((bank) => (
                        <SelectItem key={bank.code} value={bank.code}>{bank.code} · {bank.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <FormField id="vietqr-account" label="Số tài khoản" required error={errors.accountNumber}>
                {(control) => (
                  <Input
                    {...control}
                    inputMode="numeric"
                    maxLength={30}
                    value={qrDraft.accountNumber}
                    placeholder="VD: 070820057979"
                    onChange={(event) => editQr({ accountNumber: event.target.value })}
                  />
                )}
              </FormField>
              <FormField id="vietqr-owner" label="Tên chủ tài khoản" required helper="Nên viết in hoa không dấu." error={errors.accountName}>
                {(control) => (
                  <Input
                    {...control}
                    maxLength={120}
                    value={qrDraft.accountName}
                    placeholder="VD: NGUYEN DANG GIA HUY"
                    onChange={(event) => editQr({ accountName: event.target.value.toUpperCase() })}
                  />
                )}
              </FormField>
              <FormField id="vietqr-template" label="Kiểu hiển thị mã QR" className="sm:col-span-2">
                {(control) => (
                  <Select value={qrDraft.template} onValueChange={(value) => editQr({ template: value })}>
                    <SelectTrigger {...control}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {VIETQR_TEMPLATE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <label className="flex items-start gap-2.5 rounded-xl border border-border/75 bg-muted/30 p-3 text-sm sm:col-span-2">
                <Checkbox
                  id="vietqr-auto-confirm"
                  checked={qrDraft.autoConfirmEnabled}
                  onCheckedChange={(checked) => editQr({ autoConfirmEnabled: Boolean(checked) })}
                  className="mt-0.5"
                />
                <span>
                  <span className="block font-semibold text-foreground">Tự động xác nhận hoàn thành đơn khi nhận Webhook tiền vào</span>
                  <span className="block text-xs text-muted-foreground">
                    Khi khách quét QR chuyển đủ tiền và SePay gửi thông báo về hệ thống, đơn hàng sẽ tự chuyển Hoàn thành và trừ kho ngay.
                  </span>
                </span>
              </label>
            </div>
          </SettingsSection>
        </div>

        <ReceiptPreview profile={draft} vietQr={qrDraft} />
      </div>

      <FormActionBar dirty={dirty} saving={saving} status={status} onSave={save} onCancel={cancel} onDismissStatus={clear} />
    </div>
  )
}

/** Xem trước bố cục hóa đơn và mã VietQR động theo thông tin đang nhập. */
function ReceiptPreview({ profile, vietQr }: { profile: StoreProfile; vietQr: VietQrSettings }) {
  const paper = PAPER_SIZE_OPTIONS.find((option) => option.value === profile.paperSize)
  const narrow = paper !== undefined && paper.widthMm <= 80
  const canRenderQr = Boolean(vietQr.bankCode.trim() && vietQr.accountNumber.trim() && vietQr.accountName.trim())
  const previewQrUrl = canRenderQr
    ? buildDynamicVietQrUrl(620_000, 'DH-MAU-001', vietQr)
    : null

  return (
    <Card className="self-start xl:sticky xl:top-20">
      <CardHeader>
        <CardTitle>Xem trước hóa đơn</CardTitle>
        <p className="text-xs text-muted-foreground">Minh họa bố cục &amp; mã VietQR đang cấu hình.</p>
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
          <p className="border-y border-dashed py-3 text-muted-foreground">Nội dung đơn hàng (VD: 620.000đ)</p>
          {previewQrUrl ? (
            <div className="space-y-1.5 border-b border-dashed pb-3">
              <p className="text-[10px] font-bold uppercase text-foreground">Quét mã VietQR thanh toán</p>
              <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-lg bg-white p-1.5 shadow-xs">
                <img
                  src={previewQrUrl}
                  alt={`Xem trước mã VietQR ${vietQr.bankCode}`}
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="text-[10px] text-muted-foreground">
                {vietQr.bankCode} · <strong className="text-foreground">{vietQr.accountNumber}</strong>
              </p>
              <p className="text-[10px] font-medium text-muted-foreground">{vietQr.accountName}</p>
            </div>
          ) : null}
          <p className="whitespace-pre-line text-muted-foreground">{profile.invoiceFooter.trim() || 'Lời cảm ơn cuối hóa đơn'}</p>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">Khổ giấy: {paper?.label ?? profile.paperSize}</p>
      </CardContent>
    </Card>
  )
}
