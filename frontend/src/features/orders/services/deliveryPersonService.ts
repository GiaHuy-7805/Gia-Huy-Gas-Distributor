import { ApiError } from '../../../shared/api/ApiError'
import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { getOrderStore } from '../mocks/orderStore'
import type { DeliveryPerson, DeliveryPersonInput, DeliveryPersonStatus } from '../types'

export interface DeliveryPersonService {
  list(options?: { activeOnly?: boolean }): Promise<DeliveryPerson[]>
  create(input: DeliveryPersonInput): Promise<DeliveryPerson>
  update(id: string, input: DeliveryPersonInput): Promise<DeliveryPerson>
  setStatus(id: string, status: DeliveryPersonStatus): Promise<DeliveryPerson>
}

const LATENCY_MS = 120
const wait = () => new Promise<void>((resolve) => setTimeout(resolve, LATENCY_MS))
const copy = (person: DeliveryPerson): DeliveryPerson => ({ ...person })
const invalid = (message: string, fieldErrors?: Record<string, string>) =>
  new ApiError({ status: 400, code: 'VALIDATION_ERROR', message, ...(fieldErrors ? { fieldErrors } : {}) })

function cleanInput(input: DeliveryPersonInput): { fullName: string; phone?: string } {
  const fullName = input.fullName.trim()
  if (!fullName) throw invalid('Nhập tên người giao.', { fullName: 'Tên người giao không được để trống.' })
  const phone = input.phone?.trim()
  return { fullName, ...(phone ? { phone } : {}) }
}

function find(id: string): DeliveryPerson {
  const person = getOrderStore().deliveryPeople.find((item) => item.id === id)
  if (!person) throw new ApiError({ status: 404, code: 'DELIVERY_PERSON_NOT_FOUND', message: 'Không tìm thấy người giao.' })
  return person
}

export function createMockDeliveryPersonService(): DeliveryPersonService {
  return {
    async list(options) {
      await wait()
      const { deliveryPeople } = getOrderStore()
      return deliveryPeople.filter((person) => !options?.activeOnly || person.status === 'DANG_LAM').map(copy)
    },
    async create(input) {
      await wait()
      const store = getOrderStore()
      const clean = cleanInput(input)
      store.sequence += 1
      const person: DeliveryPerson = { id: `dp-${store.sequence}`, status: 'DANG_LAM', ...clean }
      store.deliveryPeople.push(person)
      return copy(person)
    },
    async update(id, input) {
      await wait()
      const person = find(id)
      const clean = cleanInput(input)
      person.fullName = clean.fullName
      if (clean.phone) person.phone = clean.phone
      else delete person.phone
      return copy(person)
    },
    async setStatus(id, status) {
      await wait()
      const person = find(id)
      person.status = status
      return copy(person)
    },
  }
}

const liveDeliveryPersonService: DeliveryPersonService = {
  list: (options) =>
    apiRequest<DeliveryPerson[]>('/api/v1/delivery-persons', { query: { activeOnly: options?.activeOnly } }),
  create: (input) => apiRequest<DeliveryPerson>('/api/v1/delivery-persons', { method: 'POST', body: input }),
  update: (id, input) => apiRequest<DeliveryPerson>(`/api/v1/delivery-persons/${id}`, { method: 'PUT', body: input }),
  setStatus: (id, status) =>
    apiRequest<DeliveryPerson>(`/api/v1/delivery-persons/${id}/status`, { method: 'PATCH', body: { status } }),
}

export const deliveryPersonService: DeliveryPersonService = selectAdapter<DeliveryPersonService>({
  mock: createMockDeliveryPersonService(),
  live: liveDeliveryPersonService,
})
