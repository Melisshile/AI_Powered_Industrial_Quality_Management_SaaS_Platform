import { useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { AlertTriangle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { db } from '../services/firebase'
import { parseTemplateExcel, uploadTemplateExcel, logActivity } from '../services/api'
import { resolveStorageUrl } from '../services/storageUrl'
import { COLLECTIONS, ROLES } from '../utils/constants'
import {
  buildMappingSchemaFromParsed,
  columnLetter,
  formatSaveSchemaSummary,
} from '../utils/reportHelpers'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Navigate } from 'react-router-dom'

function cellDisplay(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function previewRows(preview) {
  if (!Array.isArray(preview)) return []
  return preview.map((row) => {
    if (Array.isArray(row)) return row.map(cellDisplay)
    if (row && Array.isArray(row.cells)) return row.cells.map(cellDisplay)
    return []
  })
}

export function TemplateUploadPage() {
  const { role, companyId, user } = useAuth()
  const [file, setFile] = useState(null)
  const [name, setName] = useState('')
  const [parsed, setParsed] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saveConfirmed, setSaveConfirmed] = useState(false)

  if (role !== ROLES.COMPANY_ADMIN) {
    return <Navigate to="/dashboard" replace />
  }

  const schema = parsed ? buildMappingSchemaFromParsed(parsed) : []
  const rows = parsed ? previewRows(parsed.preview) : []
  const headerRow = parsed?.headerRow || 1

  async function handleParse() {
    if (!file) {
      toast.error('Choose an Excel file')
      return
    }
    setBusy(true)
    setSaveConfirmed(false)
    try {
      const data = await parseTemplateExcel(file)
      setParsed(data)
      const companyCount = Object.keys(data.companyFieldMappings || {}).length
      toast.success(
        companyCount
          ? `Parsed — ${companyCount} company field(s) detected · review schema before save`
          : 'Template structure parsed — review schema before save',
      )
    } catch (e) {
      const msg = e?.response?.data?.error || e?.message || 'Parse failed'
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  async function handleSave() {
    if (!file || !parsed || !companyId) return
    if (!saveConfirmed) {
      toast.error('Review the schema alert and confirm before saving')
      return
    }
    setBusy(true)
    try {
      const safeName = name || file.name.replace(/\.[^/.]+$/, '')
      const uploaded = await uploadTemplateExcel(file)
      const storageUrl =
        uploaded.storageUrl ||
        (await resolveStorageUrl(uploaded.storagePath).catch(() => ''))

      await addDoc(collection(db, COLLECTIONS.TEMPLATES), {
        companyId,
        name: safeName,
        storagePath: uploaded.storagePath,
        storageUrl: storageUrl || null,
        mappings: uploaded.mappings || parsed.mappings || {},
        mappingSchema: uploaded.mappingSchema || parsed.mappingSchema || schema,
        companyFieldMappings: uploaded.companyFieldMappings || parsed.companyFieldMappings || {},
        sheetName: uploaded.sheetName || parsed.sheetName || null,
        headerRow: uploaded.headerRow || parsed.headerRow || headerRow,
        preview: previewRows(uploaded.preview || parsed.preview).map((cells) => ({ cells })),
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      })
      await logActivity({
        action: 'template_upload',
        detail: safeName,
      })
      const applied = uploaded.companyFieldsApplied || []
      toast.success(
        applied.length
          ? `Template saved to Firestore + Storage — company info applied to ${applied.length} field(s)`
          : 'Template saved to Firestore + Storage',
      )
      setFile(null)
      setParsed(null)
      setName('')
      setSaveConfirmed(false)
    } catch (e) {
      const msg = e?.response?.data?.error || e?.message || 'Could not save template'
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-cn-navy dark:text-white">Template library</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Upload <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">.xlsx</code> inspection
          sheets. Parse first, review the cell schema, then save to Firestore + Storage.
        </p>
      </div>

      <Card title="Upload & parse">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Friendly name" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Excel file
            </span>
            <input
              type="file"
              accept=".xlsx,.xlsm"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null)
                setParsed(null)
                setSaveConfirmed(false)
              }}
              className="w-full rounded-xl border border-dashed border-slate-300 bg-white px-3 py-6 text-sm dark:border-slate-600 dark:bg-slate-950"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" onClick={handleParse} disabled={busy || !file}>
            Parse with server
          </Button>
        </div>
      </Card>

      {parsed && (
        <>
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30"
          >
            <div className="flex gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  Review schema before saving to Firestore + Storage
                </p>
                <p className="mt-1 text-sm text-amber-800 dark:text-amber-300/90">
                  Sheet <strong>{parsed.sheetName || 'n/a'}</strong> · header row{' '}
                  <strong>{headerRow}</strong> · {schema.length} voice mapping(s)
                </p>
                <pre className="mt-3 max-h-40 overflow-auto rounded-lg bg-amber-100/80 p-3 text-xs text-amber-950 dark:bg-amber-900/40 dark:text-amber-100">
                  {formatSaveSchemaSummary(parsed)}
                </pre>
                <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-amber-900 dark:text-amber-200">
                  <input
                    type="checkbox"
                    checked={saveConfirmed}
                    onChange={(e) => setSaveConfirmed(e.target.checked)}
                    className="rounded border-amber-400"
                  />
                  I confirm the row/column mappings above are correct
                </label>
                <div className="mt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleSave}
                    disabled={busy || !saveConfirmed}
                  >
                    Save to Firestore + Storage
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <Card title="Voice mapping schema" subtitle="Excel cell addresses for each measurement point">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="px-2 py-2 font-semibold">Point</th>
                    <th className="px-2 py-2 font-semibold">Sample</th>
                    <th className="px-2 py-2 font-semibold">Cell</th>
                    <th className="px-2 py-2 font-semibold">Row</th>
                    <th className="px-2 py-2 font-semibold">Column</th>
                    <th className="px-2 py-2 font-semibold">Voice key</th>
                  </tr>
                </thead>
                <tbody>
                  {schema.map((s) => (
                    <tr key={s.voiceKey} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="px-2 py-2">{s.point}</td>
                      <td className="px-2 py-2">{s.sample}</td>
                      <td className="px-2 py-2 font-mono font-medium text-cn-blue">{s.cellRef}</td>
                      <td className="px-2 py-2">{s.row ?? '—'}</td>
                      <td className="px-2 py-2">{s.columnLetter}</td>
                      <td className="px-2 py-2 font-mono text-slate-500">{s.voiceKey}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {parsed.companyFieldMappings && Object.keys(parsed.companyFieldMappings).length > 0 && (
            <Card title="Company field mappings" subtitle="Filled from Company settings on save">
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th className="px-2 py-2 font-semibold">Profile field</th>
                      <th className="px-2 py-2 font-semibold">Excel cell</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(parsed.companyFieldMappings).map(([field, ref]) => (
                      <tr key={field} className="border-b border-slate-100 dark:border-slate-800">
                        <td className="px-2 py-2 capitalize">{field.replace(/([A-Z])/g, ' $1')}</td>
                        <td className="px-2 py-2 font-mono text-emerald-600 dark:text-emerald-400">
                          {ref}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <Card
            title="Sheet preview"
            subtitle={`Rows with column letters (header row ${headerRow})`}
          >
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="px-2 py-2 font-semibold text-slate-400">#</th>
                    {(rows[0] || []).map((_, ci) => (
                      <th
                        key={ci}
                        className="px-2 py-2 font-semibold text-slate-600 dark:text-slate-300"
                      >
                        {columnLetter(ci + 1)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 8).map((row, ri) => (
                    <tr
                      key={ri}
                      className={`border-b border-slate-100 dark:border-slate-800 ${ri + 1 === headerRow ? 'bg-cn-blue/5 dark:bg-cn-accent/10' : ''}`}
                    >
                      <td className="px-2 py-2 font-mono text-slate-400">{ri + 1}</td>
                      {(rows[0] || []).map((_, ci) => (
                        <td key={ci} className="px-2 py-2 text-slate-700 dark:text-slate-300">
                          {row[ci] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
