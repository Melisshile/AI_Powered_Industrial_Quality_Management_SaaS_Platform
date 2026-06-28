/**
 * Normalizes ExcelJS cell values for parsing, matching, and JSON serialization.
 * Never reads cell.text directly — ExcelJS throws if internal _value is null.
 */
function cellToText(cell) {
  if (!cell) return ''
  try {
    const v = cell.value
    if (v === null || v === undefined || v === '') {
      return ''
    }
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      return String(v).trim()
    }
    if (v instanceof Date) return v.toISOString()
    if (typeof v === 'object') {
      if (Array.isArray(v.richText)) {
        return v.richText
          .map((t) => (t && t.text !== null && t.text !== undefined ? String(t.text) : ''))
          .join('')
          .trim()
      }
      if (v.error !== null && v.error !== undefined) return String(v.error).trim()
      if (v.text !== undefined && v.text !== null) return String(v.text).trim()
      if (v.result !== undefined && v.result !== null) {
        if (typeof v.result === 'object' && v.result !== null && v.result.error) {
          return String(v.result.error).trim()
        }
        return String(v.result).trim()
      }
      if (v.hyperlink) return String(v.text || v.hyperlink).trim()
      if (v.formula) {
        try {
          return String(cell.text || '').trim()
        } catch {
          return ''
        }
      }
      if (v.sharedFormula) {
        try {
          return String(cell.text || '').trim()
        } catch {
          return ''
        }
      }
    }
    return String(v).trim()
  } catch {
    return ''
  }
}

function safeCellAddress(cell, fallbackRow, fallbackCol) {
  if (!cell) return null
  try {
    if (cell.address) return cell.address
    if (cell.master?.address) return cell.master.address
  } catch {
    /* ignore */
  }
  const row = cell.row ?? fallbackRow
  const col = cell.col ?? fallbackCol
  if (row && col) {
    let label = ''
    let n = col
    while (n > 0) {
      const rem = (n - 1) % 26
      label = String.fromCharCode(65 + rem) + label
      n = Math.floor((n - 1) / 26)
    }
    return `${label}${row}`
  }
  return null
}

function rowToStrings(sheet, rowNumber, maxCols = 20) {
  if (!sheet || !rowNumber || rowNumber < 1) return []
  let row
  try {
    row = sheet.getRow(rowNumber)
  } catch {
    return []
  }
  if (!row) return []
  const values = []
  for (let c = 1; c <= maxCols; c += 1) {
    try {
      values[c - 1] = cellToText(row.getCell(c))
    } catch {
      values[c - 1] = ''
    }
  }
  return values
}

module.exports = { cellToText, rowToStrings, safeCellAddress }
