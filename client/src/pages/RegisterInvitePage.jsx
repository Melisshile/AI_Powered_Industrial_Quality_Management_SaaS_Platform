import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { doc, getDoc } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { db } from '../services/firebase'
import { useAuth } from '../context/AuthContext'
import { COLLECTIONS } from '../utils/constants'
import { AuthBrandHeader } from '../components/AuthBrandHeader'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card } from '../components/ui/Card'
import { LoadingScreen } from '../components/ui/LoadingScreen'

export function RegisterInvitePage() {
  const { registerWithInvite, isAuthenticated } = useAuth()
  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
  const tokenFromUrl = params.get('token') || ''

  const [token, setToken] = useState(tokenFromUrl)
  const [invite, setInvite] = useState(null)
  const [loadingInvite, setLoadingInvite] = useState(true)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!token) {
        setLoadingInvite(false)
        return
      }
      const snap = await getDoc(doc(db, COLLECTIONS.INVITES, token))
      if (cancelled) return
      if (!snap.exists()) {
        setInvite(null)
        setLoadingInvite(false)
        return
      }
      const data = snap.data()
      const expired =
        data.expiresAt?.seconds && data.expiresAt.seconds * 1000 < Date.now()
      if (data.used || expired) {
        setInvite(null)
      } else {
        setInvite({ token, ...data })
        if (data.email) setEmail(data.email)
      }
      setLoadingInvite(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [token])

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  async function onSubmit(e) {
    e.preventDefault()
    if (!invite) {
      toast.error('Invalid or expired invite')
      return
    }
    setBusy(true)
    try {
      await registerWithInvite({
        email,
        password,
        fullName,
        invite: {
          token: invite.token,
          companyId: invite.companyId,
          role: invite.role,
          department: invite.department,
          invitedBy: invite.invitedBy,
        },
      })
      toast.success('Account created — welcome to ControlNest')
    } catch (err) {
      toast.error(err?.message || 'Could not complete registration')
    } finally {
      setBusy(false)
    }
  }

  if (loadingInvite) return <LoadingScreen message="Validating invite…" />

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg flex-col items-center px-4 py-16">
      <AuthBrandHeader />
      <Card
        className="w-full"
        title="Accept invitation"
        subtitle="Complete your profile to join an existing ControlNest company."
      >
        {!invite ? (
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
            <p>We could not find an active invite for that token.</p>
            <Input
              label="Invite token"
              value={token}
              onChange={(e) => setToken(e.target.value.trim())}
              placeholder="Paste token from your invite link"
            />
            <p>
              <Link to="/login" className="font-semibold text-cn-blue dark:text-cn-accent">
                Back to sign in
              </Link>
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <p className="rounded-xl bg-cn-blue/5 px-3 py-2 text-xs text-cn-navy dark:bg-cn-accent/10 dark:text-cn-accent">
              Joining company <span className="font-mono">{invite.companyId}</span> as{' '}
              <span className="font-semibold">{invite.role}</span>
            </p>
            <Input
              label="Full name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label="Email"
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
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Creating account…' : 'Join workspace'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  )
}
