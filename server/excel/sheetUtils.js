const colCache = require('exceljs/lib/utils/col-cache')

function sheetDisplayName(sheet) {
  if (!sheet) return 'Sheet1'
  const name = sheet.name
  if (name !== null && name !== undefined && String(name).trim()) {
    return String(name).trim()
  }
  if (sheet.id) return `Sheet${sheet.id}`
  return 'Sheet1'
}

/** Normalize company field mappings for JSON / Firestore (no null sheet names). */
function sanitizeCompanyFieldMappings(mappings = {}) {
  const out = {}
  Object.entries(mappings).forEach(([key, ref]) => {
    if (!ref) return
    if (typeof ref === 'string') {
      out[key] = ref
      return
    }
    const address = ref.address || ref.cell
    const sheet = ref.sheet
    if (!address) return
    out[key] = {
      sheet: sheet !== null && sheet !== undefined ? String(sheet) : 'Sheet1',
      address: String(address),
    }
  })
  return out
}

function parseCellCoordinates(cell, fallbackRow, fallbackCol) {
  if (!cell) return { row: fallbackRow, col: fallbackCol }
  let row = cell.row ?? fallbackRow
  let col = cell.col ?? fallbackCol
  if ((!row || !col) && cell.address) {
    try {
      const decoded = colCache.decodeAddress(cell.address)
      row = row || decoded.row
      col = col || decoded.col
    } catch {
      /* ignore */
    }
  }
  if ((!row || !col) && cell.master?.address) {
    try {
      const decoded = colCache.decodeAddress(cell.master.address)
      row = row || decoded.row
      col = col || decoded.col
    } catch {
      /* ignore */
    }
  }
  return { row, col }
}

module.exports = {
  sheetDisplayName,
  sanitizeCompanyFieldMappings,
  parseCellCoordinates,
}
