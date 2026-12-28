import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SubPageHeader } from './SubPageHeader'

afterEach(cleanup)

function LocationEcho() {
  const { pathname } = useLocation()
  return <div data-testid="path">{pathname}</div>
}

describe('SubPageHeader & useSmartBack', () => {
  it('hiển thị nút quay lại chuẩn cùng breadcrumb và thoát nhanh bằng phím Esc', () => {
    const onBack = vi.fn()
    render(
      <MemoryRouter initialEntries={['/orders/123']}>
        <SubPageHeader parentLabel="Đơn hàng" parentTo="/orders" title="DH-261227-004" onBack={onBack} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Quay lại Đơn hàng' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Đơn hàng' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'DH-261227-004' })).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('không rời trang khi bấm Esc trong lúc đang mở dialog hoặc gõ trong ô input', () => {
    const onBack = vi.fn()
    render(
      <MemoryRouter initialEntries={['/orders/123']}>
        <SubPageHeader parentLabel="Đơn hàng" parentTo="/orders" title="DH-261227-004" onBack={onBack} />
        <input aria-label="Ghi chú" />
      </MemoryRouter>,
    )

    const input = screen.getByLabelText('Ghi chú')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onBack).not.toHaveBeenCalled()

    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.appendChild(dialog)
    try {
      fireEvent.keyDown(window, { key: 'Escape' })
      expect(onBack).not.toHaveBeenCalled()
    } finally {
      dialog.remove()
    }
  })

  it('bấm thẳng vào chữ Breadcrumb cha để về trang danh sách', () => {
    render(
      <MemoryRouter initialEntries={['/orders/123']}>
        <Routes>
          <Route path="/orders" element={<LocationEcho />} />
          <Route path="/orders/:id" element={<SubPageHeader parentLabel="Đơn hàng" parentTo="/orders" title="DH-001" />} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('link', { name: 'Đơn hàng' }))
    expect(screen.getByTestId('path').textContent).toBe('/orders')
  })
})
