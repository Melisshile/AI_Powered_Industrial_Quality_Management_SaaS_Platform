import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { AuthBrandHeader } from '../components/AuthBrandHeader'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card } from '../components/ui/Card'

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await resetPassword(email)
      setSent(true)
      toast.success('Reset link sent if the account exists')
    } catch (err) {
      toast.error(err?.message || 'Could not send reset email')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg flex-col items-center px-4 py-16">
      <AuthBrandHeader />
      <Card title="Reset password" subtitle="We will email a secure link via Database Auth.">
        {sent ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Check your inbox for instructions.{' '}
            <Link to="/login" className="font-semibold text-cn-blue dark:text-cn-accent">
              Back to sign in
            </Link>
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Sending…' : 'Send reset email'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  )
}
