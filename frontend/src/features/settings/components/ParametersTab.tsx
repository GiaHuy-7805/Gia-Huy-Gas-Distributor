import { ArrowRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { FieldErrors } from '../../../shared/api/types'
import { LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { FormField } from '../../../shared/components/FormField'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import { NumberInput } from '../../../shared/components/NumberInput'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { MAX_DEBT_CYCLE_DAYS } from '../constants'
import { useDraftForm } from '../hooks/useDraftForm'
import { useSaveAction } from '../hooks/useSaveAction'
import { settingsService } from '../services/settingsService'
import type { ShellBuybackCondition, ShellSize } from '../../orders/types'
import type { SystemParameters } from '../types'
import { buybackPriceKey, describeParameterChanges, hasErrors, salePriceKey, validateSystemParameters } from '../utils'
import { FormActionBar } from './FormActionBar'
import { SettingsSection } from './SettingsSection'
import { ShellPricingSection } from './ShellPricingSection'

export function ParametersTab({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const { state, reload } = useLoadState(() => settingsService.getSystemParameters())
  if (state.status === 'loading') return <LoadingBlock label="Đang tải thông số hệ thống…" />
  if (state.status === 'error') return <LoadErrorNotice error={state.error} onRetry={reload} />
  return <ParametersForm initial={state.data} onDirtyChange={onDirtyChange} />
}

function ParametersForm({ initial, onDirtyChange }: { initial: SystemParameters; onDirtyChange: (dirty: boolean) => void }) {
  const form = useDraftForm<SystemParameters>(initial)
  const { saving, status, run, clear } = useSaveAction()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [confirming, setConfirming] = useState(false)
  const { draft, baseline, dirty } = form

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const changes = useMemo(() => describeParameterChanges(baseline, draft), [baseline, draft])

  const edit = (changes: Partial<SystemParameters>, errorKey: string) => {
    form.patch(changes)
    setErrors((current) => {
      const next = { ...current }
      delete next[errorKey]
      return next
    })
  }

  const editMinStock = (categoryId: string, value: number | null) => {
    form.patch({ minStockByCategory: draft.minStockByCategory.map((rule) => (rule.categoryId === categoryId ? { ...rule, minQuantity: value } : rule)) })
    setErrors((current) => {
      const next = { ...current }
      delete next[`minStock:${categoryId}`]
      return next
    })
  }

  const clearError = (key: string) =>
    setErrors((current) => {
      const next = { ...current }
      delete next[key]
      return next
    })

  const editSalePrice = (size: ShellSize, value: number | null) => {
    form.patch({ shellPricing: { ...draft.shellPricing, salePrice: { ...draft.shellPricing.salePrice, [size]: value } } })
    clearError(salePriceKey(size))
  }

  const editBuybackPrice = (condition: ShellBuybackCondition, size: ShellSize, value: number | null) => {
    form.patch({
      shellPricing: {
        ...draft.shellPricing,
        buyback: { ...draft.shellPricing.buyback, [condition]: { ...draft.shellPricing.buyback[condition], [size]: value } },
      },
    })
    clearError(buybackPriceKey(condition, size))
  }

  const requestSave = () => {
    const found = validateSystemParameters(draft)
    setErrors(found)
    if (!hasErrors(found)) setConfirming(true)
  }

  const save = async () => {
    await run(() => settingsService.saveSystemParameters(draft), {
      onSuccess: (saved) => form.commit(saved),
      onFieldErrors: setErrors,
      successMessage: 'Đã lưu thông số hệ thống',
    })
    // Đóng hộp thoại dù thành công hay lỗi để thông báo kết quả ở thanh Lưu/Hủy không bị che.
    setConfirming(false)
  }

  const cancel = () => {
    form.reset()
    setErrors({})
    clear()
  }

  return (
    <div>
      <div className="space-y-6">
        <InlineNotice variant="info">
          Thay đổi thông số <strong>không làm đổi dữ liệu đã phát sinh</strong> (đơn, hóa đơn, nợ đã ghi); chỉ áp dụng cho giao dịch từ lúc lưu trở đi (BR-28).
          Hạn mức nợ và kỳ thu nợ riêng của từng khách chỉnh ở trang Khách hàng.
        </InlineNotice>

        <ShellPricingSection value={draft.shellPricing} errors={errors} onSaleChange={editSalePrice} onBuybackChange={editBuybackPrice} />

        <SettingsSection title="Công nợ" description="Giá trị mặc định cho khách mới; từng khách có thể được thiết lập riêng.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="param-debt-limit" label="Hạn mức nợ mặc định" required helper="Giá trị mặc định tham khảo cho khách mới. Tạo đơn nháp không bị chặn vì hạn mức nợ." error={errors.defaultDebtLimit} className="sm:col-span-2">
              {(control) => <NumberInput {...control} value={draft.defaultDebtLimit} suffix="đ" onChange={(value) => edit({ defaultDebtLimit: value }, 'defaultDebtLimit')} />}
            </FormField>
            <FormField id="param-debt-cycle" label="Kỳ thu nợ mặc định" required helper={`Tối đa ${MAX_DEBT_CYCLE_DAYS} ngày (áp dụng cho khách lẻ).`} error={errors.defaultDebtCycleDays}>
              {(control) => <NumberInput {...control} value={draft.defaultDebtCycleDays} suffix="ngày" maxDigits={3} onChange={(value) => edit({ defaultDebtCycleDays: value }, 'defaultDebtCycleDays')} />}
            </FormField>
            <FormField id="param-debt-reminder" label="Báo trước khi đến hạn" required helper="Số ngày báo nợ trước hạn trên chuông thông báo. Nhập 0 để chỉ báo khi đến hạn." error={errors.debtReminderDays}>
              {(control) => <NumberInput {...control} value={draft.debtReminderDays} suffix="ngày" maxDigits={3} onChange={(value) => edit({ debtReminderDays: value }, 'debtReminderDays')} />}
            </FormField>
          </div>
        </SettingsSection>

        <SettingsSection title="Kho" description="Mức tồn tối thiểu mặc định theo loại hàng. Mặt hàng dưới mức này được cảnh báo để gợi ý nhập hàng.">
          <div className="grid gap-4 sm:grid-cols-2">
            {draft.minStockByCategory.map((rule) => (
              <FormField key={rule.categoryId} id={`param-min-${rule.categoryId}`} label={`Tồn tối thiểu · ${rule.categoryName}`} required error={errors[`minStock:${rule.categoryId}`]}>
                {(control) => <NumberInput {...control} value={rule.minQuantity} maxDigits={6} onChange={(value) => editMinStock(rule.categoryId, value)} />}
              </FormField>
            ))}
          </div>
        </SettingsSection>
      </div>

      <FormActionBar dirty={dirty} saving={saving} status={status} onSave={requestSave} onCancel={cancel} onDismissStatus={clear} />

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Xác nhận lưu thông số hệ thống"
        description="Các giá trị dưới đây sẽ áp dụng cho giao dịch mới từ lúc lưu. Dữ liệu đã phát sinh không bị thay đổi."
        confirmLabel="Lưu thông số"
        loading={saving}
        onConfirm={save}
      >
        <ul className="space-y-2 rounded-md border bg-muted/50 p-3">
          {changes.map((line) => (
            <li key={line.label} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold">{line.label}:</span>
              <span className="text-muted-foreground line-through">{line.before}</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="font-semibold">{line.after}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">Mỗi thay đổi được máy chủ ghi nhật ký gồm giá trị cũ, giá trị mới và người đổi (BR-27).</p>
      </ConfirmDialog>
    </div>
  )
}