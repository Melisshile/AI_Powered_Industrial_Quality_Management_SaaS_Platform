const PDFDocument = require('pdfkit')
const { admin } = require('../services/firebaseAdmin')
const { ROLES } = require('../middlewares/auth')
const {
  normalizeMappingKey,
  validateValue,
  buildExcelExport,
} = require('../excel/excelAutomation')

const db = () => admin.firestore()

function canAccessReport(user, report) {
  if (!report) return false
  if (user.role === ROLES.SUPER_ADMIN) return true
  if (user.companyId !== report.companyId) return false
  if (user.role === ROLES.OPERATOR && report.operatorId !== user.uid) return false
  return true
}

async function postApplyCell(req, res) {
  try {
    const reportId = req.params.id
    const { measurementPoint, sample, value, rawTranscript } = req.body || {}
    const reportRef = db().doc(`reports/${reportId}`)
    const reportSnap = await reportRef.get()
    if (!reportSnap.exists) return res.status(404).json({ error: 'Report not found' })
    const report = reportSnap.data()
    if (!canAccessReport(req.user, report)) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    if (
      req.user.role === ROLES.OPERATOR &&
      ['submitted', 'approved'].includes(report.status)
    ) {
      return res.status(400).json({
        error: `Report is ${report.status} — reopen or wait for review before editing`,
      })
    }

    const templateSnap = await db().doc(`templates/${report.templateId}`).get()
    if (!templateSnap.exists) return res.status(400).json({ error: 'Template missing' })
    const template = templateSnap.data()
    if (req.user.role !== ROLES.SUPER_ADMIN && template.companyId !== report.companyId) {
      return res.status(400).json({ error: 'Template mismatch' })
    }

    const key = normalizeMappingKey(measurementPoint, sample)
    let cellRef = template.mappings?.[key]
    if (!cellRef) {
      const entries = Object.entries(template.mappings || {})
      const fuzzy = entries.find(([k]) => k.includes(key) || key.includes(k))
      if (fuzzy) [, cellRef] = fuzzy
    }
    if (!cellRef) {
      return res.status(400).json({ error: `No mapping for ${key}` })
    }

    const rules = template.validationRules?.[key] || template.validationRules?.[cellRef]
    const validation = validateValue(value, rules)
    const state = validation.ok ? 'approved' : 'invalid'

    const cells = { ...(report.reportData?.cells || {}) }
    cells[cellRef] = {
      value: validation.ok ? validation.num : Number(value),
      state,
      measurementPoint,
      sample,
      updatedAt: new Date().toISOString(),
      source: 'voice',
      rawTranscript: rawTranscript || null,
    }

    const warnings = [...(report.reportData?.validationWarnings || [])]
    if (!validation.ok) {
      warnings.push({
        code: 'OUT_OF_SPEC',
        message: validation.message,
        cellRef,
        at: new Date().toISOString(),
      })
      await db().collection('notifications').add({
        companyId: report.companyId,
        type: 'validation_alert',
        severity: 'warning',
        message: `${validation.message} @ ${cellRef}`,
        reportId,
        operatorId: report.operatorId,
        createdAt: new Date(),
        read: false,
      })
    }

    await reportRef.update({
      reportData: {
        ...report.reportData,
        cells,
        validationWarnings: warnings,
      },
      status: report.status === 'draft' ? 'in_progress' : report.status,
      updatedAt: new Date(),
    })

    return res.json({
      cellRef,
      key,
      validation,
      parsed: { measurementPoint, sample, value },
    })
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Failed to update cell' })
  }
}

async function getExportExcel(req, res) {
  try {
    const reportId = req.params.id
    const reportSnap = await db().doc(`reports/${reportId}`).get()
    if (!reportSnap.exists) return res.status(404).json({ error: 'Report not found' })
    const report = reportSnap.data()
    if (!canAccessReport(req.user, report)) return res.status(403).json({ error: 'Forbidden' })

    const templateSnap = await db().doc(`templates/${report.templateId}`).get()
    if (!templateSnap.exists) return res.status(400).json({ error: 'Template missing' })
    const template = templateSnap.data()
    if (req.user.role !== ROLES.SUPER_ADMIN && template.companyId !== report.companyId) {
      return res.status(400).json({ error: 'Template mismatch' })
    }

    const buffer = await buildExcelExport(template.storagePath, report.reportData || {}, {
      companyId: template.companyId,
      companyFieldMappings: template.companyFieldMappings || {},
    })
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    res.setHeader('Content-Disposition', `attachment; filename="controlnest-${reportId}.xlsx"`)
    return res.send(buffer)
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Excel export failed' })
  }
}

/**
 * Builds the filled workbook and uploads it to Cloud Storage, then stores the path on the report.
 * Lets tenants satisfy "reports in Database + filled Excel in Storage" without re-uploading from the browser.
 */
async function postArchiveReportExcel(req, res) {
  try {
    const reportId = req.params.id
    const reportSnap = await db().doc(`reports/${reportId}`).get()
    if (!reportSnap.exists) return res.status(404).json({ error: 'Report not found' })
    const report = reportSnap.data()
    if (!canAccessReport(req.user, report)) return res.status(403).json({ error: 'Forbidden' })

    const templateSnap = await db().doc(`templates/${report.templateId}`).get()
    if (!templateSnap.exists) return res.status(400).json({ error: 'Template missing' })
    const template = templateSnap.data()
    if (req.user.role !== ROLES.SUPER_ADMIN && template.companyId !== report.companyId) {
      return res.status(400).json({ error: 'Template mismatch' })
    }

    const buffer = await buildExcelExport(template.storagePath, report.reportData || {}, {
      companyId: template.companyId,
      companyFieldMappings: template.companyFieldMappings || {},
    })
    const storagePath = `companies/${report.companyId}/reports/${reportId}.xlsx`
    const bucket = admin.storage().bucket()
    const file = bucket.file(storagePath)
    await file.save(buffer, {
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      resumable: false,
      metadata: {
        metadata: {
          reportId,
          companyId: report.companyId || '',
          archivedBy: req.user.uid,
        },
      },
    })

    await db()
      .doc(`reports/${reportId}`)
      .update({
        exportStoragePath: storagePath,
        exportArchivedAt: new Date(),
        updatedAt: new Date(),
      })

    return res.json({ ok: true, exportStoragePath: storagePath })
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Archive failed' })
  }
}

async function getExportPdf(req, res) {
  try {
    const reportId = req.params.id
    const reportSnap = await db().doc(`reports/${reportId}`).get()
    if (!reportSnap.exists) return res.status(404).json({ error: 'Report not found' })
    const report = reportSnap.data()
    if (!canAccessReport(req.user, report)) return res.status(403).json({ error: 'Forbidden' })

    const doc = new PDFDocument({ margin: 40 })
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="controlnest-${reportId}.pdf"`)
    doc.pipe(res)
    doc.fontSize(20).text('ControlNest Inspection Summary', { underline: true })
    doc.moveDown()
    let companyName = report.companyId
    try {
      const companySnap = await db().doc(`companies/${report.companyId}`).get()
      if (companySnap.exists) companyName = companySnap.data().companyName || companyName
    } catch {
      /* ignore */
    }
    doc.fontSize(12).text(`Report ID: ${reportId}`)
    doc.text(`Company: ${companyName}`)
    doc.text(`Operator: ${report.operatorId}`)
    doc.text(`Status: ${report.status}`)
    doc.moveDown()
    doc.fontSize(14).text('Captured cells')
    doc.moveDown(0.5)
    const cells = report.reportData?.cells || {}
    Object.entries(cells).forEach(([addr, meta]) => {
      doc.fontSize(11).text(`${addr}: ${meta.value} (${meta.state})`)
    })
    doc.end()
  } catch (e) {
    return res.status(500).json({ error: e.message || 'PDF export failed' })
  }
}

module.exports = {
  postApplyCell,
  getExportExcel,
  getExportPdf,
  postArchiveReportExcel,
}
