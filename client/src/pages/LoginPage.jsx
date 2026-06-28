import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { AuthBrandHeader } from '../components/AuthBrandHeader'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card } from '../components/ui/Card'

export function LoginPage() {
  const { login, isAuthenticated } = useAuth()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/dashboard'
  const noProfile = location.state?.reason === 'no_profile'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  if (isAuthenticated) return <Navigate to={from} replace />

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await login(email, password)
      toast.success('Welcome back')
    } catch (err) {
      toast.error(err?.message || 'Sign-in failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg flex-col items-center px-4 py-16">
      <AuthBrandHeader />
      <Card className="w-full" title="Sign in" subtitle="Access your ControlNest workspace">
        {noProfile && (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
            Your session had no Database profile. Sign in again after your admin has fixed the
            account, or complete registration.
          </p>
        )}
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Work email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex justify-end text-sm">
            <Link to="/forgot-password" className="text-cn-blue hover:underline dark:text-cn-accent">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Continue'}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          New organization?{' '}
          <Link to="/register" className="font-semibold text-cn-blue dark:text-cn-accent">
            Register company
          </Link>
        </p>
      </Card>
    </div>
  )
}
