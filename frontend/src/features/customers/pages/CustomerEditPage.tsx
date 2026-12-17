import { useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { PageHeader } from '../../../shared/components/PageHeader'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { useToast } from '../../../shared/hooks/useToast'
import { useActor } from '../../auth/useActor'
import { CustomerForm, type CustomerFormSubmission } from '../components/CustomerForm'
import { getCustomerCapabilities } from '../permissions'
import { customerService } from '../services/customerService'

/** UC-05 · Sửa khách hàng. Không đổi nhóm, không sửa vỏ ghi nhận ban đầu, không đụng giá snapshot trên đơn cũ. */
export function CustomerEditPage() {
  const { customerId = '' } = useParams()
  const capabilities = getCustomerCapabilities(useActor())
  const navigate = useNavigate()
  const notify = useToast()
  const load = useCallback(() => customerService.get(customerId), [customerId])
  const { status, data: customer, error, reload } = useAsyncResource(load)

  if (!capabilities.canEdit) return <ForbiddenPage />

  const detailPath = ROUTE_PATHS.customerDetail(customerId)

  const handleSubmit = async ({ profile }: CustomerFormSubmission) => {
    const updated = await customerService.update(customerId, profile)
    notify({ title: 'Đã lưu thay đổi', description: `${updated.name} (${updated.code})`, variant: 'success' })
    navigate(detailPath)
  }

  return (
    <div className="space-y-4">
      <PageHeader title={customer ? `Sửa: ${customer.name}` : 'Sửa khách hàng'} back={{ to: detailPath, label: 'Chi tiết khách hàng' }} description={customer ? <span className="font-mono">{customer.code}</span> : undefined} />
      <DemoDataNotice scope="Biểu mẫu khách hàng" />
      {!customer ? (
        status === 'error' ? <ErrorState error={error} onRetry={reload} /> : <LoadingBlock label="Đang tải thông tin khách…" />
      ) : (
        <CustomerForm mode="edit" initial={customer} capabilities={capabilities} products={[]} cancelTo={detailPath} onSubmit={handleSubmit} />
      )}
    </div>
  )
}
