const ExcelJS = require('exceljs')
const { admin } = require('../services/firebaseAdmin')
const {
  applyCompanyProfileToWorkbook,
  normalizeCompanyDoc,
} = require('./companyProfile')
const { findInspectionSheet } = require('./sheetPicker')

const COLORS = {
  empty: 'FFFFFF00', // yellow
  filled: 'FFFFFFFF',
  invalid: 'FFFF9999',
  approved: 'FF92D050',
}

function styleCell(cell, state) {
  const fill = {
    empty: COLORS.empty,
    filled: COLORS.filled,
    invalid: COLORS.invalid,
    approved: COLORS.approved,
  }[state]
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: fill },
  }
  cell.font = { color: { argb: 'FF000000' } }
}

function normalizeMappingKey(measurementPoint, sample) {
  const mp = `${measurementPoint || ''}`.trim()
  const sm = `${sample || ''}`.trim()
  if (!sm) {
    return `${mp}_sample1`.toLowerCase().replace(/\s+/g, '')
  }
  const sampleNorm = sm.toLowerCase().startsWith('sample')
    ? sm.replace(/\s+/g, '')
    : `sample${sm.replace(/[^0-9]/gi, '') || '1'}`
  return `${mp}_${sampleNorm}`.toLowerCase().replace(/\s+/g, '')
}

function validateValue(value, rules) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return { ok: false, message: 'Invalid numeric value' }
  }
  const num = Number(value)
  if (!rules) return { ok: true, num }
  if (rules.min !== undefined && num < rules.min) {
    return { ok: false, message: `Below minimum ${rules.min}` }
  }
  if (rules.max !== undefined && num > rules.max) {
    return { ok: false, message: `Above maximum ${rules.max}` }
  }
  if (rules.target !== undefined && rules.tolerance !== undefined) {
    if (Math.abs(num - rules.target) > rules.tolerance) {
      return {
        ok: false,
        message: `Outside ±${rules.tolerance} of target ${rules.target}`,
      }
    }
  }
  return { ok: true, num }
}

async function loadWorkbookFromStorage(storagePath) {
  const bucket = admin.storage().bucket()
  const file = bucket.file(storagePath)
  const [buf] = await file.download()
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buf)
  return workbook
}

/**
 * Applies all cell values from reportData onto the template workbook and returns xlsx buffer.
 */
async function buildExcelExport(templateStoragePath, reportData = {}, templateMeta = {}) {
  const workbook = await loadWorkbookFromStorage(templateStoragePath)
  const sheet = workbook.worksheets[0]

  if (templateMeta.companyId) {
    const snap = await admin.firestore().doc(`companies/${templateMeta.companyId}`).get()
    if (snap.exists) {
      const { sheet: inspSheet } = findInspectionSheet(workbook)
      await applyCompanyProfileToWorkbook(
        workbook,
        normalizeCompanyDoc(snap.data()),
        templateMeta.companyFieldMappings || {},
        inspSheet,
      )
    }
  }

  const cells = reportData.cells || {}
  Object.entries(cells).forEach(([addr, meta]) => {
    const cell = sheet.getCell(addr)
    if (meta?.value !== undefined && meta?.value !== null) {
      cell.value = meta.value
    }
    styleCell(cell, meta?.state || 'filled')
  })
  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer)
}

module.exports = {
  normalizeMappingKey,
  validateValue,
  styleCell,
  buildExcelExport,
  loadWorkbookFromStorage,
}
