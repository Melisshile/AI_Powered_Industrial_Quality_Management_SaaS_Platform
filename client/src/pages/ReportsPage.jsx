import { useMemo, useState } from 'react'
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore'
import toast from 'react-hot-toast'
import {
  Download,
  FilePlus2,
  CloudUpload,
  Send,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Mic,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { db } from '../services/firebase'
import {
  exportReportExcel,
  exportReportPdf,
  archiveReportExcel,
  logActivity,
  submitReport,
  reviewReport,
  reopenReport,
} from '../services/api'
import { useCompanyCollection } from '../hooks/useCollection'
import { COLLECTIONS, REPORT_STATUS, REPORT_STATUS_LABELS, ROLES } from '../utils/constants'
import {
  statusBadgeClass,
  formatTimestamp,
  reportCellStats,
} from '../utils/reportHelpers'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusBadgeClass(status)}`}
    >
      {REPORT_STATUS_LABELS[status] || status}
    </span>
  )
}

export function ReportsPage() {
  const { role, companyId, user } = useAuth()
  const [templateId, setTemplateId] = useState('')
  const [busy, setBusy] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [reviewNote, setReviewNote] = useState('')
  const [reviewTarget, setReviewTarget] = useState(null)

  const scopedCompany = role === ROLES.SUPER_ADMIN ? null : companyId
  const operatorOnly = role === ROLES.OPERATOR
  const canReview = role === ROLES.SUPERVISOR || role === ROLES.COMPANY_ADMIN

  const { data: reports, loading: reportsLoading } = useCompanyCollection(
    COLLECTIONS.REPORTS,
    scopedCompany,
    {
      operatorId: operatorOnly ? user?.uid : null,
      max: 100,
      enabled: role === ROLES.SUPER_ADMIN || !!companyId,
    },
  )

  const { data: templates } = useCompanyCollection(COLLECTIONS.TEMPLATES, companyId, {
    max: 50,
    enabled: !!companyId && role !== ROLES.SUPER_ADMIN,
  })

  const { data: users } = useCompanyCollection(COLLECTIONS.USERS, companyId, {
    max: 200,
    enabled: !!companyId && role !== ROLES.SUPER_ADMIN,
  })

  const templateMap = useMemo(() => {
    const m = {}
    ;(templates || []).forEach((t) => {
      m[t.id] = t.name || t.id
    })
    return m
  }, [templates])

  const userMap = useMemo(() => {
    const m = {}
    ;(users || []).forEach((u) => {
      m[u.uid || u.id] = u.fullName || u.email || u.uid
    })
    return m
  }, [users])

  const filteredReports = useMemo(() => {
    let rows = reports || []
    if (statusFilter !== 'all') {
      rows = rows.filter((r) => r.status === statusFilter)
    }
    return rows
  }, [reports, statusFilter])

  const statusCounts = useMemo(() => {
    const counts = { all: (reports || []).length }
    Object.values(REPORT_STATUS).forEach((s) => {
      counts[s] = (reports || []).filter((r) => r.status === s).length
    })
    return counts
  }, [reports])

  async function createReport() {
    if (!companyId || !templateId) {
      toast.error('Pick a template')
      return
    }
    setBusy(true)
    try {
      const ref = await addDoc(collection(db, COLLECTIONS.REPORTS), {
        companyId,
        operatorId: user.uid,
        templateId,
        reportData: { cells: {}, validationWarnings: [] },
        status: REPORT_STATUS.DRAFT,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      await updateDoc(doc(db, COLLECTIONS.REPORTS, ref.id), { reportId: ref.id })
      toast.success('Report created — open Voice reporting to capture measurements')
      setTemplateId('')
    } catch (e) {
      toast.error(e?.message || 'Could not create report')
    } finally {
      setBusy(false)
    }
  }

  async function downloadExcel(id) {
    setBusy(true)
    try {
      const blob = await exportReportExcel(id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `controlnest-${id}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      await logActivity({ action: 'report_export_excel', detail: id })
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Export failed')
    } finally {
      setBusy(false)
    }
  }

  async function saveReportToStorage(id) {
    setBusy(true)
    try {
      const { exportStoragePath } = await archiveReportExcel(id)
      await logActivity({ action: 'report_archive_excel', detail: id })
      toast.success(`Archived to Storage`)
      return exportStoragePath
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Could not save to Storage')
    } finally {
      setBusy(false)
    }
  }

  async function downloadPdf(id) {
    setBusy(true)
    try {
      const blob = await exportReportPdf(id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `controlnest-${id}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(e?.response?.data?.error || 'PDF export failed')
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(id) {
    setBusy(true)
    try {
      await submitReport(id)
      toast.success('Submitted for supervisor review')
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || 'Submit failed')
    } finally {
      setBusy(false)
    }
  }

  async function handleReview(decision, reportId = null, note = '') {
    const target = reportId || reviewTarget
    if (!target) return
    setBusy(true)
    try {
      await reviewReport(target, decision, note || reviewNote)
      toast.success(decision === 'approve' ? 'Report approved' : 'Report rejected')
      setReviewTarget(null)
      setReviewNote('')
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || 'Review failed')
    } finally {
      setBusy(false)
    }
  }

  async function handleReopen(id) {
    setBusy(true)
    try {
      await reopenReport(id)
      toast.success('Report reopened for editing')
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || 'Reopen failed')
    } finally {
      setBusy(false)
    }
  }

  const filterTabs = [
    { key: 'all', label: 'All' },
    { key: REPORT_STATUS.DRAFT, label: 'Draft' },
    { key: REPORT_STATUS.IN_PROGRESS, label: 'In progress' },
    { key: REPORT_STATUS.SUBMITTED, label: 'Submitted' },
    { key: REPORT_STATUS.APPROVED, label: 'Approved' },
    { key: REPORT_STATUS.REJECTED, label: 'Rejected' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-cn-navy dark:text-white">Reports</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Inspection records with lifecycle review, Excel merges, PDF summaries, and Storage archive.
        </p>
      </div>

      {role !== ROLES.SUPER_ADMIN && (
        <Card
          title="Start a new inspection"
          subtitle="Creates a draft report bound to a template for voice capture."
          actions={
            <Button onClick={createReport} disabled={busy || !templateId}>
              <FilePlus2 className="h-4 w-4" />
              Create
            </Button>
          }
        >
          <select
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
          >
            <option value="">Select template…</option>
            {(templates || []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {filterTabs.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              statusFilter === key
                ? 'bg-cn-blue text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {label}
            <span className="ml-1.5 opacity-70">({statusCounts[key] ?? 0})</span>
          </button>
        ))}
      </div>

      <Card title="Library" subtitle={reportsLoading ? 'Loading…' : `${filteredReports.length} report(s)`}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                <th className="px-3 py-2">Report</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Template</th>
                <th className="px-3 py-2">Operator</th>
                <th className="px-3 py-2">Cells</th>
                <th className="px-3 py-2">Updated</th>
                <th className="px-3 py-2">Storage</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredReports.map((r) => {
                const stats = reportCellStats(r)
                const canEdit =
                  operatorOnly &&
                  r.operatorId === user?.uid &&
                  [REPORT_STATUS.DRAFT, REPORT_STATUS.IN_PROGRESS, REPORT_STATUS.REJECTED].includes(
                    r.status,
                  )
                const canSubmit =
                  r.operatorId === user?.uid &&
                  [REPORT_STATUS.DRAFT, REPORT_STATUS.IN_PROGRESS].includes(r.status)
                const awaitingReview = r.status === REPORT_STATUS.SUBMITTED && canReview

                return (
                  <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-3">
                      <p className="font-mono text-xs font-medium">{r.reportId || r.id}</p>
                      {r.reviewNote && (
                        <p className="mt-1 text-xs text-slate-500" title={r.reviewNote}>
                          Note: {r.reviewNote.slice(0, 40)}
                          {r.reviewNote.length > 40 ? '…' : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {templateMap[r.templateId] || r.templateId?.slice(0, 10)}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {userMap[r.operatorId] || r.operatorId?.slice(0, 8)}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {stats.filled}
                      {stats.warnings > 0 && (
                        <span className="ml-1 text-amber-600">({stats.warnings} warn)</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500">
                      {formatTimestamp(r.updatedAt || r.createdAt)}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {r.exportStoragePath ? (
                        <span className="text-emerald-600 dark:text-emerald-400">Archived</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap justify-end gap-1">
                        {canEdit && (
                          <Link to="/voice">
                            <Button type="button" variant="ghost" className="!px-2 !py-1 text-xs" title="Voice capture">
                              <Mic className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        )}
                        {canSubmit && (
                          <Button
                            type="button"
                            variant="secondary"
                            className="!px-2 !py-1 text-xs"
                            disabled={busy}
                            onClick={() => handleSubmit(r.id)}
                            title="Submit for review"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Submit
                          </Button>
                        )}
                        {awaitingReview && (
                          <>
                            <Button
                              type="button"
                              className="!px-2 !py-1 text-xs !bg-emerald-600 hover:!bg-emerald-700"
                              disabled={busy}
                              onClick={() => handleReview('approve', r.id)}
                              title="Approve"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              className="!px-2 !py-1 text-xs text-red-600"
                              disabled={busy}
                              onClick={() => setReviewTarget(r.id)}
                              title="Reject with note"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {r.status === REPORT_STATUS.REJECTED &&
                          (r.operatorId === user?.uid || canReview) && (
                            <Button
                              type="button"
                              variant="ghost"
                              className="!px-2 !py-1 text-xs"
                              disabled={busy}
                              onClick={() => handleReopen(r.id)}
                              title="Reopen for editing"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        <Button
                          type="button"
                          variant="ghost"
                          className="!px-2 !py-1 text-xs"
                          disabled={busy}
                          onClick={() => saveReportToStorage(r.id)}
                          title="Archive Excel to Storage"
                        >
                          <CloudUpload className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="secondary"
                          className="!px-2 !py-1 text-xs"
                          disabled={busy}
                          onClick={() => downloadExcel(r.id)}
                          title="Download Excel"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          className="!px-2 !py-1 text-xs"
                          disabled={busy}
                          onClick={() => downloadPdf(r.id)}
                          title="Download PDF"
                        >
                          PDF
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!filteredReports.length && (
            <p className="py-8 text-center text-sm text-slate-500">
              {reportsLoading ? 'Loading reports…' : 'No reports match this filter.'}
            </p>
          )}
        </div>
      </Card>

      {reviewTarget && (
        <Card title="Reject inspection" subtitle={`Report ${reviewTarget.slice(0, 12)}…`}>
          <textarea
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            rows={3}
            placeholder="Reason for rejection (optional)"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
          />
          <div className="mt-4 flex gap-2">
            <Button
              type="button"
              disabled={busy}
              onClick={() => handleReview('reject', reviewTarget, reviewNote)}
              className="!bg-red-600 hover:!bg-red-700"
            >
              Confirm reject
            </Button>
            <Button type="button" variant="ghost" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
