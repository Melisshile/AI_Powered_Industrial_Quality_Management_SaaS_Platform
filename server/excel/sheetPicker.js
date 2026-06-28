const { rowToStrings } = require('./cellText')

function getSheetRowLimit(sheet, cap = 200) {
  const bottom = sheet.dimensions?.bottom
  if (bottom && bottom > 0) return Math.min(bottom, cap)
  const count = sheet.actualRowCount || sheet.rowCount
  if (count && count > 0) return Math.min(count, cap)
  return cap
}

function sheetHasMeasurementHeader(sheet, scanCap = 120) {
  const maxRow = Math.min(getSheetRowLimit(sheet, scanCap), scanCap)
  for (let r = 1; r <= maxRow; r += 1) {
    const values = rowToStrings(sheet, r, 30)
    const joined = values.join(' ').toLowerCase()
    if (joined.includes('point') && joined.includes('sample')) return { found: true, headerRow: r }
  }
  return { found: false, headerRow: 1 }
}

/**
 * Picks the worksheet that holds measurement rows (Point / Sample / Value).
 * Prefers a tab named like "Inspection", then any sheet with those headers.
 */
function findInspectionSheet(workbook) {
  if (!workbook?.worksheets?.length) {
    return { sheet: null, headerRow: 1 }
  }

  const byName = workbook.worksheets.find((ws) => /inspect/i.test(ws.name || ''))
  if (byName) {
    const probe = sheetHasMeasurementHeader(byName)
    if (probe.found) return { sheet: byName, headerRow: probe.headerRow }
    return { sheet: byName, headerRow: 1 }
  }

  for (const ws of workbook.worksheets) {
    const probe = sheetHasMeasurementHeader(ws)
    if (probe.found) return { sheet: ws, headerRow: probe.headerRow }
  }

  return { sheet: workbook.worksheets[0], headerRow: 1 }
}

/**
 * Sheets that typically hold company header blocks (all except the inspection data tab).
 */
function findCompanyProfileSheets(workbook, inspectionSheet) {
  if (!workbook?.worksheets?.length) return []
  const others = workbook.worksheets.filter((ws) => ws !== inspectionSheet)
  return others.length ? others : [workbook.worksheets[0]]
}

module.exports = {
  getSheetRowLimit,
  sheetHasMeasurementHeader,
  findInspectionSheet,
  findCompanyProfileSheets,
}
