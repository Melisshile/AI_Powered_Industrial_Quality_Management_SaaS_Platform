import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { doc, updateDoc } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { Bell, CheckCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { db } from '../services/firebase'
import { useCompanyCollection } from '../hooks/useCollection'
import { COLLECTIONS, ROLES } from '../utils/constants'
import { formatTimestamp } from '../utils/reportHelpers'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Navigate } from 'react-router-dom'

function severityDot(severity) {
  switch (severity) {
    case 'success':
      return 'bg-emerald-500'
    case 'warning':
      return 'bg-amber-500'
    default:
      return 'bg-blue-500'
  }
}

export function NotificationsPage() {
  const { role, companyId } = useAuth()
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(false)

  const { data: notifications, loading } = useCompanyCollection(COLLECTIONS.NOTIFICATIONS, companyId, {
    max: 100,
    enabled: !!companyId,
  })

  const sorted = useMemo(
    () =>
      [...(notifications || [])].sort((a, b) => {
        const ta = a.createdAt?.seconds || 0
        const tb = b.createdAt?.seconds || 0
        return tb - ta
      }),
    [notifications],
  )

  const filtered = useMemo(() => {
    if (filter === 'unread') return sorted.filter((n) => !n.read)
    return sorted
  }, [sorted, filter])

  const unreadCount = useMemo(() => sorted.filter((n) => !n.read).length, [sorted])

  if (role === ROLES.SUPER_ADMIN) {
    return <Navigate to="/super-admin" replace />
  }
  if (!companyId) {
    return <Navigate to="/dashboard" replace />
  }

  async function markRead(id) {
    try {
      await updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, id), { read: true })
    } catch (e) {
      toast.error(e?.message || 'Could not mark as read')
    }
  }

  async function markAllRead() {
    const unread = sorted.filter((n) => !n.read)
    if (!unread.length) return
    setBusy(true)
    try {
      await Promise.all(
        unread.map((n) => updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, n.id), { read: true })),
      )
      toast.success('All notifications marked read')
    } catch (e) {
      toast.error(e?.message || 'Could not update notifications')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-cn-navy dark:text-white">Notifications</h1>
          <p className="text-slate-600 dark:text-slate-400">
            Validation alerts, submission updates, and review outcomes for your workspace.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button type="button" variant="secondary" onClick={markAllRead} disabled={busy}>
            <CheckCheck className="h-4 w-4" />
            Mark all read ({unreadCount})
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        {['all', 'unread'].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition ${
              filter === f
                ? 'bg-cn-blue text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <Card title="Inbox" subtitle={loading ? 'Loading…' : `${filtered.length} notification(s)`}>
        {!filtered.length && (
          <div className="flex flex-col items-center py-12 text-center">
            <Bell className="mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm text-slate-500">No notifications to show.</p>
          </div>
        )}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((n) => (
            <li
              key={n.id}
              className={`flex gap-3 px-1 py-4 ${n.read ? 'opacity-75' : ''}`}
            >
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${severityDot(n.severity)}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{n.message}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatTimestamp(n.createdAt)}
                  {n.type && (
                    <span className="ml-2 capitalize text-slate-400">
                      · {n.type.replace(/_/g, ' ')}
                    </span>
                  )}
                </p>
                {n.reportId && (
                  <Link
                    to="/reports"
                    className="mt-2 inline-block text-xs font-medium text-cn-blue hover:underline"
                  >
                    View report {n.reportId.slice(0, 8)}…
                  </Link>
                )}
              </div>
              {!n.read && (
                <Button
                  type="button"
                  variant="ghost"
                  className="!px-2 !py-1 text-xs shrink-0"
                  onClick={() => markRead(n.id)}
                >
                  Mark read
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
