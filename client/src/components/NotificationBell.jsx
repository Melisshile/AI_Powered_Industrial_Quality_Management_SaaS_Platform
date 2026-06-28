import { useMemo, useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { doc, updateDoc } from 'firebase/firestore'
import { Bell } from 'lucide-react'
import { db } from '../services/firebase'
import { useCompanyCollection } from '../hooks/useCollection'
import { COLLECTIONS } from '../utils/constants'
import { formatTimestamp } from '../utils/reportHelpers'

export function NotificationBell({ companyId }) {
  const [open, setOpen] = useState(false)
  const panelRef = useRef(null)

  const { data: notifications } = useCompanyCollection(COLLECTIONS.NOTIFICATIONS, companyId, {
    max: 30,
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

  const unread = useMemo(() => sorted.filter((n) => !n.read).length, [sorted])

  useEffect(() => {
    function onDocClick(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  async function markRead(id) {
    try {
      await updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, id), { read: true })
    } catch {
      /* ignore */
    }
  }

  if (!companyId) return null

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <p className="text-sm font-semibold text-cn-navy dark:text-white">Notifications</p>
            <Link
              to="/notifications"
              className="text-xs text-cn-blue hover:underline"
              onClick={() => setOpen(false)}
            >
              View all
            </Link>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {!sorted.length && (
              <p className="px-4 py-6 text-center text-sm text-slate-500">No notifications yet.</p>
            )}
            {sorted.slice(0, 8).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  markRead(n.id)
                  setOpen(false)
                }}
                className={`block w-full border-b border-slate-50 px-4 py-3 text-left text-sm transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/80 ${n.read ? 'opacity-70' : ''}`}
              >
                <p className="font-medium text-slate-800 dark:text-slate-200">{n.message}</p>
                <p className="mt-1 text-xs text-slate-500">{formatTimestamp(n.createdAt)}</p>
                {n.reportId && (
                  <Link
                    to="/reports"
                    className="mt-1 inline-block text-xs text-cn-blue hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Open reports
                  </Link>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
