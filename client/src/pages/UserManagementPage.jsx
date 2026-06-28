import { useMemo, useState } from 'react'
import { doc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { Copy } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { db } from '../services/firebase'
import { useCompanyCollection } from '../hooks/useCollection'
import { COLLECTIONS, ROLES, ROLE_LABELS } from '../utils/constants'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Navigate } from 'react-router-dom'

export function UserManagementPage() {
  const { role, companyId, user } = useAuth()
  const [email, setEmail] = useState('')
  const [inviteRole, setInviteRole] = useState(ROLES.OPERATOR)
  const [department, setDepartment] = useState('Operations')
  const [busy, setBusy] = useState(false)
  const [lastLink, setLastLink] = useState('')

  const { data: users, loading } = useCompanyCollection(COLLECTIONS.USERS, companyId, {
    orderByField: 'createdAt',
    max: 200,
    enabled: !!companyId,
  })

  const rows = useMemo(() => users || [], [users])

  if (role !== ROLES.COMPANY_ADMIN) {
    return <Navigate to="/dashboard" replace />
  }

  async function createInvite() {
    if (!companyId || !email) {
      toast.error('Email required')
      return
    }
    setBusy(true)
    try {
      const token =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : Math.random().toString(36).slice(2)
      await setDoc(doc(db, COLLECTIONS.INVITES, token), {
        token,
        companyId,
        email,
        role: inviteRole,
        department,
        invitedBy: user.uid,
        used: false,
        expiresAt: Timestamp.fromMillis(Date.now() + 7 * 86400000),
        createdAt: serverTimestamp(),
      })
      const link = `${window.location.origin}/register-invite?token=${token}`
      setLastLink(link)
      toast.success('Invite created')
    } catch (e) {
      toast.error(e?.message || 'Could not create invite')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-cn-navy dark:text-white">User management</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Invite supervisors and operators with expiring tokens tied to your tenant.
        </p>
      </div>

      <Card
        title="Send invitation"
        actions={
          <Button onClick={createInvite} disabled={busy}>
            Generate link
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Role
            <select
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
            >
              <option value={ROLES.OPERATOR}>{ROLE_LABELS[ROLES.OPERATOR]}</option>
              <option value={ROLES.SUPERVISOR}>{ROLE_LABELS[ROLES.SUPERVISOR]}</option>
            </select>
          </label>
          <Input
            label="Department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          />
        </div>
        {lastLink && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900">
            <code className="flex-1 break-all">{lastLink}</code>
            <Button
              type="button"
              variant="secondary"
              className="!px-2 !py-1"
              onClick={() => {
                navigator.clipboard.writeText(lastLink)
                toast.success('Copied')
              }}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </Card>

      <Card title="Directory" subtitle={loading ? 'Loading…' : `${rows.length} accounts`}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Department</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.uid || u.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="px-3 py-3">{u.fullName}</td>
                  <td className="px-3 py-3">{u.email}</td>
                  <td className="px-3 py-3 capitalize">{u.role?.replace('_', ' ')}</td>
                  <td className="px-3 py-3">{u.department}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
