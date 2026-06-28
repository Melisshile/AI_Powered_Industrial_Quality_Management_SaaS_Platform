const ExcelJS = require('exceljs')
const { cellToText, rowToStrings, safeCellAddress } = require('./cellText')
const { detectCompanyFieldMappingsAcrossSheets } = require('./companyProfile')
const { findInspectionSheet, getSheetRowLimit } = require('./sheetPicker')
const { sheetDisplayName, sanitizeCompanyFieldMappings } = require('./sheetUtils')
const { buildMappingSchema, columnLetter } = require('./schemaHelpers')

/**
 * Reads an uploaded workbook and builds preview + heuristic voice mappings.
 * Uses the Inspection tab (or the sheet with Point/Sample headers), not always sheet 1.
 */
async function parseTemplateBuffer(buffer, companyProfile = null) {
  if (!buffer || !buffer.length) {
    throw new Error('Uploaded file is empty')
  }

  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(buffer)
  } catch (e) {
    throw new Error(
      `Could not read Excel file (${e.message || 'invalid format'}). Save as .xlsx and try again.`,
    )
  }

  if (!workbook.worksheets.length) {
    throw new Error('Workbook has no worksheets')
  }

  const picked = findInspectionSheet(workbook)
  if (!picked?.sheet) {
    throw new Error('No worksheet found — add an Inspection sheet with Point / Sample columns')
  }
  const { sheet, headerRow: detectedHeaderRow } = picked

  let headerRow = detectedHeaderRow
  const preview = []
  const maxScan = Math.min(getSheetRowLimit(sheet, 200), 200)

  for (let r = 1; r <= maxScan; r += 1) {
    const values = rowToStrings(sheet, r, 24)
    preview.push(values)
    const joined = values.join(' ').toLowerCase()
    if (joined.includes('point') && joined.includes('sample')) {
      headerRow = r
      break
    }
  }

  const mappings = {}
  const dataEnd = Math.min(headerRow + 50, getSheetRowLimit(sheet, 500))
  for (let r = headerRow + 1; r <= dataEnd; r += 1) {
    const pt = cellToText(sheet.getCell(r, 1))
    const sample = cellToText(sheet.getCell(r, 2))
    const valueCell = sheet.getCell(r, 3)
    if (pt && sample) {
      const key = `${pt}_${sample}`.toLowerCase().replace(/\s+/g, '')
      const addr = safeCellAddress(valueCell, r, 3)
      if (addr) mappings[key] = addr
    }
  }

  if (!Object.keys(mappings).length) {
    mappings.pt1_sample1 = 'C2'
    mappings.pt1_sample2 = 'C3'
  }

  const rawCompanyMappings = companyProfile
    ? detectCompanyFieldMappingsAcrossSheets(workbook, companyProfile, sheet)
    : {}
  const companyFieldMappings = sanitizeCompanyFieldMappings(rawCompanyMappings)
  const displayName = sheetDisplayName(sheet)

  const mappingSchema = buildMappingSchema(mappings, headerRow)
  const previewRows = preview.slice(0, 8).map((row, idx) => {
    const rowNum = idx + 1
    return {
      rowNumber: rowNum,
      cells: row.map((c, colIdx) => {
        const val = c === null || c === undefined ? '' : String(c)
        return {
          column: columnLetter(colIdx + 1),
          columnIndex: colIdx + 1,
          value: val,
          address: `${columnLetter(colIdx + 1)}${rowNum}`,
        }
      }),
    }
  })

  return {
    sheetName: displayName,
    inspectionSheetName: displayName,
    headerRow,
    mappings,
    mappingSchema,
    companyFieldMappings,
    preview: preview.slice(0, 8).map((row) =>
      row.map((c) => {
        if (c === null || c === undefined) return ''
        return String(c)
      }),
    ),
    previewGrid: previewRows,
  }
}

module.exports = { parseTemplateBuffer }
