import { Link, Navigate } from 'react-router-dom'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Mic, FileSpreadsheet, AlertTriangle, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { COLLECTIONS, ROLES } from '../utils/constants'
import { useCompanyCollection } from '../hooks/useCollection'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'

function buildTrend(reports) {
  const buckets = {}
  reports.forEach((r) => {
    const ts = r.createdAt?.seconds ? r.createdAt.seconds * 1000 : Date.now()
    const day = new Date(ts).toISOString().slice(0, 10)
    buckets[day] = (buckets[day] || 0) + 1
  })
  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, count]) => ({ date, count }))
}

export function DashboardPage() {
  const { role, companyId, user, profile } = useAuth()

  const operatorOnly = role === ROLES.OPERATOR
  const { data: reports } = useCompanyCollection(COLLECTIONS.REPORTS, companyId, {
    operatorId: operatorOnly ? user?.uid : null,
    max: 80,
    enabled: !!companyId && role !== ROLES.SUPER_ADMIN,
  })

  if (role === ROLES.SUPER_ADMIN) {
    return <Navigate to="/super-admin" replace />
  }

  const trend = buildTrend(reports || [])
  const failures = (reports || []).filter((r) => r.reportData?.validationWarnings?.length).length

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-cn-navy dark:text-white">
            Hello, {profile?.fullName?.split(' ')[0] || 'operator'}
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {role === ROLES.COMPANY_ADMIN &&
              'Monitor live quality performance across your organization.'}
            {role === ROLES.SUPERVISOR && 'Watch your team, approvals, and deviations in one place.'}
            {role === ROLES.OPERATOR && 'Capture inspections faster with voice-first workflows.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/voice">
            <Button>
              <Mic className="h-4 w-4" />
              Voice report
            </Button>
          </Link>
          <Link to="/reports">
            <Button variant="secondary">
              <FileSpreadsheet className="h-4 w-4" />
              Reports
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Active reports</p>
          <p className="mt-2 text-3xl font-bold text-cn-navy dark:text-white">
            {reports?.length ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Validation alerts</p>
          <p className="mt-2 flex items-center gap-2 text-3xl font-bold text-amber-600">
            <AlertTriangle className="h-7 w-7" />
            {failures}
          </p>
        </Card>
        {(role === ROLES.COMPANY_ADMIN || role === ROLES.SUPERVISOR) && (
          <Card>
            <p className="text-xs font-semibold uppercase text-slate-500">Team focus</p>
            <p className="mt-2 flex items-center gap-2 text-lg font-semibold text-cn-navy dark:text-white">
              <Users className="h-6 w-6 text-cn-blue dark:text-cn-accent" />
              {role === ROLES.COMPANY_ADMIN ? 'User & template governance' : 'Approvals queue'}
            </p>
            <Link to={role === ROLES.COMPANY_ADMIN ? '/users' : '/analytics'} className="mt-3 inline-block text-sm font-semibold text-cn-blue dark:text-cn-accent">
              Open details →
            </Link>
          </Card>
        )}
        <Card className="md:col-span-2 xl:col-span-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Shift tip</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Speak naturally: “Record 13.1 for PT1 sample 2”. AI resolves synonyms and ordinals.
          </p>
        </Card>
      </div>

      <Card title="Inspection throughput" subtitle="Reports created per day (last 7 active days)">
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend.length ? trend : [{ date: '—', count: 0 }]}>
              <defs>
                <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1e4d8c" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#1e4d8c" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
              <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke="#1e4d8c"
                fillOpacity={1}
                fill="url(#colorCount)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  )
}
