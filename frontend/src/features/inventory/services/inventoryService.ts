import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { mockInventoryService } from '../mocks/inventoryMock'
import type {
  AdjustStockInput,
  InventoryOverview,
  MovementPage,
  MovementQuery,
  MovementType,
  ReceiveStockInput,
  StockMovement,
} from '../types'

export interface InventoryService {
  getOverview(signal?: AbortSignal): Promise<InventoryOverview>
  listMovements(query: MovementQuery, signal?: AbortSignal): Promise<MovementPage>
  receiveStock(input: ReceiveStockInput): Promise<readonly StockMovement[]>
  adjustStock(input: AdjustStockInput): Promise<StockMovement>
}

interface BackendMovementRow {
  id: string
  occurredAt: string
  movementType: string
  stockType: 'FULL_PRODUCT' | 'EMPTY_SHELL'
  productId: string | null
  itemName: string
  unit: string
  quantityDelta: number
  actorName: string
  note: string | null
}

const liveInventoryService: InventoryService = {
  getOverview: (signal) => apiRequest<InventoryOverview>('/api/v1/inventory', { signal }),
  async listMovements(query, signal) {
    const page = await apiRequest<{ items: BackendMovementRow[]; total: number; page: number; pageSize: number }>(
      '/api/v1/inventory/movements',
      {
        query: {
          productId: query.productId,
          type: query.type,
          page: query.page,
          pageSize: query.pageSize,
        },
        signal,
      },
    )
    return {
      ...page,
      items: page.items.map((row) => ({
        id: row.id,
        occurredAt: row.occurredAt,
        type: (row.movementType as MovementType) || 'DIEU_CHINH',
        productId: row.productId ?? '',
        productName: row.itemName,
        unit: row.unit,
        hasShell: row.stockType === 'EMPTY_SHELL',
        fullDelta: row.stockType === 'FULL_PRODUCT' ? row.quantityDelta : 0,
        emptyDelta: row.stockType === 'EMPTY_SHELL' ? row.quantityDelta : 0,
        actorName: row.actorName,
        orderCode: null,
        reference: null,
        documentDate: null,
        note: row.note,
      })),
    }
  },
  receiveStock: (input) =>
    apiRequest<StockMovement[]>('/api/v1/inventory/receive', {
      method: 'POST',
      body: { lines: input.lines, reference: input.reference, note: input.note },
    }),
  adjustStock: (input) =>
    apiRequest<StockMovement>('/api/v1/inventory/adjust', {
      method: 'POST',
      body: { productId: input.productId, bucket: input.bucket, delta: input.delta, reason: input.reason },
    }),
}

export const inventoryService: InventoryService = selectAdapter<InventoryService>({
  mock: mockInventoryService,
  live: liveInventoryService,
})
