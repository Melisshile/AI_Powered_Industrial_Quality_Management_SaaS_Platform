import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useCompanyProfile } from '../hooks/useCompanyProfile'
import { ROLE_LABELS, ROLES } from '../utils/constants'
import { getNavItems } from '../utils/navigation'
import { Button } from '../components/ui/Button'
import { CompanyBranding } from '../components/CompanyBranding'
import { NotificationBell } from '../components/NotificationBell'
import toast from 'react-hot-toast'

export function DashboardLayout() {
  const { profile, logout, role, companyId } = useAuth()
  const { profile: companyProfile, logoUrl: companyLogoUrl } = useCompanyProfile(
    role === ROLES.SUPER_ADMIN ? null : companyId,
  )
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const items = getNavItems(role)

  async function handleLogout() {
    try {
      await logout()
      toast.success('Signed out')
      navigate('/login')
    } catch {
      toast.error('Could not sign out')
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-cn-surface)] dark:bg-slate-950">
      {/* Mobile sidebar */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-72 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <Link to="/dashboard" className="flex items-center gap-2">
            {role === ROLES.SUPER_ADMIN ? (
              <CompanyBranding profile={{ companyName: 'ControlNest' }} logoUrl="" showName />
            ) : (
              <CompanyBranding
                profile={companyProfile}
                logoUrl={companyLogoUrl}
                showName
              />
            )}
            <div className="hidden sm:block">
              <p className="text-xs text-slate-500">{ROLE_LABELS[role] || 'User'}</p>
            </div>
          </Link>
          <button
            type="button"
            className="rounded-lg p-2 text-slate-500 lg:hidden"
            onClick={() => setOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-cn-blue/10 text-cn-blue dark:bg-cn-accent/15 dark:text-cn-accent' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'}`
              }
            >
              <Icon className="h-5 w-5 shrink-0 opacity-80" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-100 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p className="truncate font-medium text-slate-800 dark:text-slate-200">
            {profile?.fullName}
          </p>
          <p className="truncate">{profile?.email}</p>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-700 dark:text-slate-300"
              onClick={() => setOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Workspace</p>
              <p className="text-sm font-semibold text-cn-navy dark:text-white">
                {role === ROLES.SUPER_ADMIN
                  ? 'Platform overview'
                  : 'Quality command center'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {role !== ROLES.SUPER_ADMIN && companyId && (
              <NotificationBell companyId={companyId} />
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <Button variant="secondary" className="!py-2" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </header>
        <div className="animate-fade-in p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
