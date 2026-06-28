import { useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { AuthBrandHeader } from '../components/AuthBrandHeader'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card } from '../components/ui/Card'
import { isEmailInSuperAdminList, parseSuperAdminEmailList } from '../utils/authHelpers'
import { ROLES } from '../utils/constants'

export function RegisterPage() {
  const { registerCompany, isAuthenticated } = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [industry, setIndustry] = useState('Manufacturing')
  const [busy, setBusy] = useState(false)

  const superAdminList = useMemo(
    () => parseSuperAdminEmailList(import.meta.env.VITE_SUPER_ADMIN_EMAILS),
    [],
  )
  const registeringAsSuperAdmin = isEmailInSuperAdminList(email, superAdminList)

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const result = await registerCompany({
        email,
        password,
        fullName,
        companyName,
        industry,
      })
      if (result?.role === ROLES.SUPER_ADMIN) {
        toast.success('Platform Super Admin account ready — no company tenant created.')
      } else {
        toast.success('Company workspace created. You are the Company Admin.')
      }
    } catch (err) {
      toast.error(err?.message || 'Registration failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg flex-col items-center px-4 py-16">
      <AuthBrandHeader />
      <Card
        className="w-full"
        title="Create your ControlNest tenant"
        subtitle="Registers your company and makes you the first Company Admin."
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Full name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            label="Work email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            label="Company name"
            required={!registeringAsSuperAdmin}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            disabled={registeringAsSuperAdmin}
          />
          {registeringAsSuperAdmin && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This email is listed as a platform Super Admin — company fields are skipped.
            </p>
          )}
          <Input
            label="Industry"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            disabled={registeringAsSuperAdmin}
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Provisioning…' : 'Create tenant'}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Invited user?{' '}
          <Link
            to="/register-invite"
            className="font-semibold text-cn-blue dark:text-cn-accent"
          >
            Complete invite
          </Link>
        </p>
      </Card>
    </div>
  )
}
