import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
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

/** UC-05 · Thêm khách hàng. Ghi nhận vỏ khách khai báo (BR-05) nhưng không tự nhập kho vỏ. */
export function CustomerCreatePage() {
  const capabilities = getCustomerCapabilities(useActor())
  const navigate = useNavigate()
  const notify = useToast()
  const loadProducts = useCallback(() => customerService.listProducts(), [])
  const products = useAsyncResource(loadProducts)

  if (!capabilities.canCreate) return <ForbiddenPage />

  const handleSubmit = async ({ profile, shell, agreedPrices }: CustomerFormSubmission) => {
    if (!shell) throw new Error('Thiếu thông tin vỏ khách khai báo.')
    const created = await customerService.create({ ...profile, shell, agreedPrices })
    notify({ title: 'Đã tạo khách hàng', description: `${created.name} (${created.code})`, variant: 'success' })
    navigate(ROUTE_PATHS.customerDetail(created.id))
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Thêm khách hàng" back={{ to: ROUTE_PATHS.customers, label: 'Danh sách khách hàng' }} description="Nhập thông tin khách, điều khoản công nợ và ghi nhận vỏ khách đang có." />
      <DemoDataNotice scope="Biểu mẫu khách hàng" />
      {products.status === 'error' && !products.data ? (
        <ErrorState error={products.error} onRetry={products.reload} />
      ) : !products.data ? (
        <LoadingBlock label="Đang chuẩn bị biểu mẫu…" />
      ) : (
        <CustomerForm mode="create" capabilities={capabilities} products={products.data} cancelTo={ROUTE_PATHS.customers} onSubmit={handleSubmit} />
      )}
    </div>
  )
}
