import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import toast from 'react-hot-toast'
import { getPlatformStats } from '../services/api'
import { Card } from '../components/ui/Card'
import { LoadingScreen } from '../components/ui/LoadingScreen'

export function SuperAdminPage() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await getPlatformStats()
        if (!cancelled) setStats(data)
      } catch (e) {
        if (!cancelled) {
          toast.error(e?.response?.data?.error || 'Could not load platform stats')
          setStats({
            totalCompanies: 0,
            totalUsers: 0,
            totalReports: 0,
            storageMb: 0,
            aiCalls24h: 0,
            revenueHint: 'Configure billing integration',
          })
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) return <LoadingScreen message="Loading platform intelligence…" />

  const chartData = [
    { name: 'Companies', value: stats?.totalCompanies ?? 0 },
    { name: 'Users', value: stats?.totalUsers ?? 0 },
    { name: 'Reports', value: stats?.totalReports ?? 0 },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-cn-navy dark:text-white">Platform command</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Cross-tenant visibility for the ControlNest super administrator.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Companies</p>
          <p className="mt-2 text-3xl font-bold text-cn-navy dark:text-white">
            {stats?.totalCompanies ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Users</p>
          <p className="mt-2 text-3xl font-bold text-cn-navy dark:text-white">
            {stats?.totalUsers ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">AI calls (24h)</p>
          <p className="mt-2 text-3xl font-bold text-cn-navy dark:text-white">
            {stats?.aiCalls24h ?? stats?.geminiCalls24h ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Storage (MB)</p>
          <p className="mt-2 text-3xl font-bold text-cn-navy dark:text-white">
            {stats?.storageMb ?? 0}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Tenant footprint" subtitle="Live counts from Database (admin SDK)">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <Tooltip />
                <Bar dataKey="value" fill="#1e4d8c" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Commercial overview" subtitle="Hook your billing provider on the backend">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {stats?.revenueHint ||
              'Attach billing usage to `companies.subscriptionPlan` for live MRR in R.'}
          </p>
          <ul className="mt-4 list-inside list-disc space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <li>Enforce plan limits in middleware before AI / Storage operations.</li>
            <li>Stream audit events to `activityLogs` for SOC2-ready trails.</li>
            <li>Export platform KPIs via `/api/admin/platform-stats` for BI tools.</li>
          </ul>
        </Card>
      </div>
    </div>
  )
}
