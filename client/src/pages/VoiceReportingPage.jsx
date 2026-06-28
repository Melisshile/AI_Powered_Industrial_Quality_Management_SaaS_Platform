import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import toast from 'react-hot-toast'
import { AlertCircle, Mic, Square, FilePlus2, Send } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { db } from '../services/firebase'
import { applyReportCell, parseVoiceTranscript, submitReport } from '../services/api'
import { useCompanyCollection } from '../hooks/useCollection'
import { useVoiceRecognition } from '../hooks/useVoiceRecognition'
import { COLLECTIONS, REPORT_STATUS, ROLES } from '../utils/constants'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Navigate } from 'react-router-dom'

const ERROR_LABELS = {
  'not-allowed': 'Microphone permission denied. Allow access in browser settings.',
  'service-not-allowed': 'Speech service not allowed. Check browser permissions.',
  'language-not-supported': 'Language not supported by this browser.',
  'no-speech': 'No speech detected — try speaking closer to the microphone.',
  'audio-capture': 'No microphone found. Check your audio input device.',
  network: 'Network error — speech recognition requires an internet connection.',
  aborted: 'Recognition was interrupted. Press Start to resume.',
}

export function VoiceReportingPage() {
  const { role, companyId, user } = useAuth()
  const [reportId, setReportId] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [lastParsed, setLastParsed] = useState(null)
  const [busy, setBusy] = useState(false)

  const operatorOnly = role === ROLES.OPERATOR
  const {
    data: reports,
    loading: reportsLoading,
    error: reportsError,
  } = useCompanyCollection(COLLECTIONS.REPORTS, companyId, {
    operatorId: operatorOnly ? user?.uid : null,
    max: 50,
    enabled: !!companyId,
  })

  const { data: templates } = useCompanyCollection(COLLECTIONS.TEMPLATES, companyId, {
    max: 50,
    enabled: !!companyId && operatorOnly,
  })

  const activeReports = useMemo(
    () => (reports || []).filter((r) => r.status !== REPORT_STATUS.APPROVED),
    [reports],
  )

  const templateOptions = useMemo(() => templates || [], [templates])

  const {
    supported,
    listening,
    liveText,
    transcript,
    error: speechError,
    start,
    stop,
    clearTranscript,
  } = useVoiceRecognition()

  if (!companyId && role !== ROLES.SUPER_ADMIN) {
    return <Navigate to="/dashboard" replace />
  }

  async function createReport() {
    if (!companyId || !templateId) {
      toast.error('Select a template first')
      return
    }
    setBusy(true)
    try {
      const ref = await addDoc(collection(db, COLLECTIONS.REPORTS), {
        companyId,
        operatorId: user.uid,
        templateId,
        reportData: {
          cells: {},
          validationWarnings: [],
        },
        status: REPORT_STATUS.DRAFT,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      await updateDoc(doc(db, COLLECTIONS.REPORTS, ref.id), { reportId: ref.id })
      setReportId(ref.id)
      setTemplateId('')
      toast.success('Report ready for voice capture')
    } catch (e) {
      toast.error(e?.message || 'Could not create report')
    } finally {
      setBusy(false)
    }
  }

  const activeReport = useMemo(
    () => (reports || []).find((r) => r.id === reportId),
    [reports, reportId],
  )

  const canSubmit =
    activeReport &&
    activeReport.operatorId === user?.uid &&
    [REPORT_STATUS.DRAFT, REPORT_STATUS.IN_PROGRESS].includes(activeReport.status)

  async function handleSubmitReport() {
    if (!reportId) return
    setBusy(true)
    try {
      await submitReport(reportId)
      toast.success('Submitted for supervisor review')
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || 'Submit failed')
    } finally {
      setBusy(false)
    }
  }

  async function handleParseChunk(text) {
    const chunk = (text || '').trim()
    if (!chunk) {
      toast.error('No speech captured yet')
      return
    }
    if (!reportId) {
      toast.error('Select a report first')
      return
    }
    setBusy(true)
    try {
      const parsed = await parseVoiceTranscript(chunk)
      setLastParsed(parsed)
      const applyPayload = {
        measurementPoint: parsed.measurementPoint,
        sample: parsed.sample,
        value: parsed.value,
        rawTranscript: chunk,
      }
      const result = await applyReportCell(reportId, applyPayload)
      toast.success(`Updated ${result.cellRef || 'cell'}`)
      clearTranscript()
      await addDoc(collection(db, COLLECTIONS.VOICE_LOGS), {
        companyId,
        operatorId: user.uid,
        reportId,
        transcript: chunk,
        parsed,
        createdAt: serverTimestamp(),
      })
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || 'Voice pipeline failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-cn-navy dark:text-white">Voice reporting</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Dictate measurements — AI extracts structure, the API writes Excel-safe values with QA
          styling.
        </p>
      </div>

      {operatorOnly && !reportsLoading && activeReports.length === 0 && (
        <Card
          title="Start an inspection"
          subtitle="Create a report linked to your account, then select it below."
        >
          <select
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
          >
            <option value="">Select template…</option>
            {templateOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" onClick={createReport} disabled={busy || !templateId}>
              <FilePlus2 className="h-4 w-4" />
              Create my report
            </Button>
            <Link to="/reports">
              <Button type="button" variant="secondary">
                Open Reports
              </Button>
            </Link>
          </div>
          {!templateOptions.length && (
            <p className="mt-3 text-sm text-amber-600">
              No templates yet — ask your company admin to upload an inspection sheet.
            </p>
          )}
        </Card>
      )}

      <Card title="Session">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Active report
        </label>
        <select
          className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          value={reportId}
          onChange={(e) => setReportId(e.target.value)}
          disabled={reportsLoading}
        >
          <option value="">
            {reportsLoading ? 'Loading reports…' : 'Select report…'}
          </option>
          {activeReports.map((r) => (
            <option key={r.id} value={r.id}>
              {r.reportId || r.id} · {r.status}
            </option>
          ))}
        </select>

        {reportsError && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            Could not load reports: {reportsError.message}. Try creating a new report below or on{' '}
            <Link to="/reports" className="underline">
              Reports
            </Link>
            .
          </p>
        )}

        {!reportsLoading && !reportsError && activeReports.length === 0 && !operatorOnly && (
          <p className="mt-3 text-sm text-slate-500">
            No active reports.{' '}
            <Link to="/reports" className="text-cn-blue underline">
              Create one on Reports
            </Link>
            .
          </p>
        )}

        {!supported && (
          <p className="mt-3 text-sm text-amber-600">
            Web Speech API not supported in this browser. Use the latest Chrome or Edge for live
            dictation.
          </p>
        )}
        {speechError && (
          <p className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {ERROR_LABELS[speechError] || `Speech error: ${speechError}`}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" onClick={start} disabled={!supported || listening || !reportId}>
            <Mic className={`h-4 w-4 ${listening ? 'animate-pulse text-red-300' : ''}`} />
            {listening ? 'Listening…' : 'Start listening'}
          </Button>
          <Button type="button" variant="secondary" onClick={stop} disabled={!listening}>
            <Square className="h-4 w-4" />
            Stop
          </Button>
          <Button type="button" variant="ghost" onClick={clearTranscript}>
            Clear transcript
          </Button>
          <Button
            type="button"
            onClick={() => handleParseChunk(transcript || liveText)}
            disabled={busy || !liveText || !reportId || activeReport?.status === REPORT_STATUS.SUBMITTED || activeReport?.status === REPORT_STATUS.APPROVED}
          >
            {busy ? 'Processing…' : 'Send to AI'}
          </Button>
          {canSubmit && (
            <Button type="button" variant="secondary" onClick={handleSubmitReport} disabled={busy}>
              <Send className="h-4 w-4" />
              Submit for review
            </Button>
          )}
          {listening && (
            <span className="ml-2 flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Recording
            </span>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Live transcript" subtitle="Final + interim results">
          <div
            className={`min-h-[160px] rounded-xl border p-4 text-sm leading-relaxed ${listening ? 'border-red-300 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900'} text-slate-800 dark:text-slate-100`}
          >
            {liveText || <span className="text-slate-400">Waiting for microphone input…</span>}
          </div>
        </Card>
        <Card title="AI extraction" subtitle="Structured measurement payload">
          <pre className="max-h-64 overflow-auto rounded-xl bg-cn-navy p-4 text-xs text-emerald-200">
            {lastParsed ? JSON.stringify(lastParsed, null, 2) : '// Run parsing to view JSON'}
          </pre>
        </Card>
      </div>
    </div>
  )
}
