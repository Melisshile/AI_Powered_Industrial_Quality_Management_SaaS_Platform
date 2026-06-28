import { REPORT_STATUS } from './constants'

export function columnLetter(col) {
  let n = col
  let s = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    s = String.fromCharCode(65 + rem) + s
    n = Math.floor((n - 1) / 26)
  }
  return s || 'A'
}

export function buildMappingSchemaFromParsed(parsed) {
  if (parsed?.mappingSchema?.length) return parsed.mappingSchema
  const headerRow = parsed?.headerRow || 1
  return Object.entries(parsed?.mappings || {}).map(([key, cellRef]) => {
    const m = String(cellRef).match(/^([A-Z]+)(\d+)$/i)
    const colLetter = m ? m[1].toUpperCase() : '?'
    const row = m ? Number(m[2]) : null
    const parts = key.split('_')
    return {
      voiceKey: key,
      cellRef,
      row,
      columnLetter: colLetter,
      headerRow,
      point: parts[0] || key,
      sample: parts.slice(1).join('_') || '',
      label: `${colLetter}${row ?? '?'} (${key})`,
    }
  })
}

export function formatSaveSchemaSummary(parsed) {
  const schema = buildMappingSchemaFromParsed(parsed)
  const sheet = parsed?.sheetName || 'Sheet1'
  const headerRow = parsed?.headerRow || 1
  const lines = [
    `Sheet: ${sheet} · Header row: ${headerRow}`,
    `${schema.length} voice mapping(s):`,
    ...schema.slice(0, 12).map((s) => `  • ${s.point} / ${s.sample} → cell ${s.cellRef} (row ${s.row}, col ${s.columnLetter})`),
  ]
  if (schema.length > 12) lines.push(`  … and ${schema.length - 12} more`)
  const companyFields = Object.entries(parsed?.companyFieldMappings || {})
  if (companyFields.length) {
    lines.push(`${companyFields.length} company field(s):`)
    companyFields.slice(0, 8).forEach(([field, ref]) => {
      lines.push(`  • ${field} → ${ref}`)
    })
  }
  return lines.join('\n')
}

export function statusBadgeClass(status) {
  switch (status) {
    case REPORT_STATUS.APPROVED:
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
    case REPORT_STATUS.SUBMITTED:
      return 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
    case REPORT_STATUS.REJECTED:
      return 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300'
    case REPORT_STATUS.IN_PROGRESS:
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
    default:
      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  }
}

export function formatTimestamp(ts) {
  if (!ts) return '—'
  if (typeof ts === 'object' && typeof ts.seconds === 'number') {
    return new Date(ts.seconds * 1000).toLocaleString()
  }
  if (ts instanceof Date) return ts.toLocaleString()
  return String(ts)
}

export function reportCellStats(report) {
  const cells = report?.reportData?.cells || {}
  const warnings = report?.reportData?.validationWarnings || []
  return {
    filled: Object.keys(cells).length,
    warnings: warnings.length,
  }
}
