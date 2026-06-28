import { useMemo } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { useCompanyCollection } from '../hooks/useCollection'
import { COLLECTIONS, ROLES } from '../utils/constants'
import { Card } from '../components/ui/Card'
import { Navigate } from 'react-router-dom'

function aggregateFailures(reports) {
  const map = {}
  reports.forEach((r) => {
    const warnings = r.reportData?.validationWarnings || []
    warnings.forEach((w) => {
      map[w.code || w.message || 'deviation'] = (map[w.code || w.message || 'deviation'] || 0) + 1
    })
  })
  return Object.entries(map).map(([name, value]) => ({ name, value }))
}

export function AnalyticsPage() {
  const { role, companyId } = useAuth()

  const allowed = role === ROLES.COMPANY_ADMIN || role === ROLES.SUPERVISOR
  const { data: reports } = useCompanyCollection(COLLECTIONS.REPORTS, companyId, {
    operatorId: null,
    max: 120,
    enabled: !!companyId && allowed,
  })

  const productivity = useMemo(() => {
    const byUser = {}
    ;(reports || []).forEach((r) => {
      byUser[r.operatorId] = (byUser[r.operatorId] || 0) + 1
    })
    return Object.entries(byUser).map(([operatorId, count]) => ({
      operator: operatorId?.slice(0, 6) || '—',
      count,
    }))
  }, [reports])

  const failures = useMemo(() => aggregateFailures(reports || []), [reports])

  if (!allowed) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-cn-navy dark:text-white">Analytics</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Productivity and deviation signals derived from live Database listeners.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Operator productivity" subtitle="Reports logged per operator ID">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={productivity.length ? productivity : [{ operator: 'n/a', count: 0 }]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="operator" stroke="#94a3b8" />
                <YAxis allowDecimals={false} stroke="#94a3b8" />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="count" stroke="#1e4d8c" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Deviation frequency" subtitle="Validation warnings aggregated">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={failures.length ? failures : [{ name: 'none', value: 0 }]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#94a3b8" />
                <YAxis allowDecimals={false} stroke="#94a3b8" />
                <Tooltip />
                <Line type="stepAfter" dataKey="value" stroke="#dc2626" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  )
}
