import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ProtectedRoute, RoleRoute } from './ProtectedRoute'

const mockUseAuth = vi.fn()

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}))

describe('ProtectedRoute', () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
  })

  it('shows loading screen while auth state is resolving', () => {
    mockUseAuth.mockReturnValue({ loading: true, isAuthenticated: false })
    render(
      <MemoryRouter>
        <ProtectedRoute>
          <div>Secret</div>
        </ProtectedRoute>
      </MemoryRouter>,
    )
    expect(screen.getByText('Loading…')).toBeTruthy()
  })

  it('redirects unauthenticated users to login with return state', () => {
    mockUseAuth.mockReturnValue({ loading: false, isAuthenticated: false })
    render(
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route
            path="/secret"
            element={
              <ProtectedRoute>
                <div>Secret</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login">Login</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByTestId('login')).toBeTruthy()
  })

  it('renders children when authenticated with profile', () => {
    mockUseAuth.mockReturnValue({
      loading: false,
      isAuthenticated: true,
      user: { uid: 'u1' },
      profile: { role: 'company_admin', companyId: 'c1' },
    })
    render(
      <MemoryRouter>
        <ProtectedRoute>
          <div>Secret</div>
        </ProtectedRoute>
      </MemoryRouter>,
    )
    expect(screen.getByText('Secret')).toBeTruthy()
  })

  it('shows recovery UI when Auth exists but Database profile is missing', () => {
    mockUseAuth.mockReturnValue({
      loading: false,
      isAuthenticated: true,
      user: { uid: 'u1' },
      profile: null,
    })
    render(
      <MemoryRouter>
        <ProtectedRoute>
          <div>Secret</div>
        </ProtectedRoute>
      </MemoryRouter>,
    )
    expect(screen.getByText(/Account not fully provisioned/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /sign out/i })).toBeTruthy()
  })
})

describe('RoleRoute', () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
  })

  it('redirects to dashboard when role is not allowed', () => {
    mockUseAuth.mockReturnValue({ loading: false, role: 'operator' })
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <RoleRoute allow={['super_admin']}>
                <div>Admin only</div>
              </RoleRoute>
            }
          />
          <Route path="/dashboard" element={<div data-testid="dash">Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByTestId('dash')).toBeTruthy()
  })

  it('renders children when role is allowed', () => {
    mockUseAuth.mockReturnValue({ loading: false, role: 'super_admin' })
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <RoleRoute allow={['super_admin']}>
                <div>Admin only</div>
              </RoleRoute>
            }
          />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Admin only')).toBeTruthy()
  })

  it('redirects when role is missing (e.g. profile not loaded)', () => {
    mockUseAuth.mockReturnValue({ loading: false, role: null })
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <RoleRoute allow={['company_admin']}>
                <div>CA</div>
              </RoleRoute>
            }
          />
          <Route path="/dashboard" element={<div data-testid="dash">Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByTestId('dash')).toBeTruthy()
  })
})
