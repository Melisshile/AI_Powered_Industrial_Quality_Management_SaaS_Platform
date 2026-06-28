/** Build structured mapping schema for API responses and save confirmations. */
function columnLetter(col) {
  let n = col
  let s = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    s = String.fromCharCode(65 + rem) + s
    n = Math.floor((n - 1) / 26)
  }
  return s || 'A'
}

function parseCellRef(ref) {
  if (!ref || typeof ref !== 'string') return { row: null, col: null, columnLetter: '' }
  const m = ref.match(/^([A-Z]+)(\d+)$/i)
  if (!m) return { row: null, col: null, columnLetter: '' }
  const letters = m[1].toUpperCase()
  let col = 0
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64)
  }
  return { row: Number(m[2]), col, columnLetter: letters }
}

function buildMappingSchema(mappings, headerRow = 1) {
  return Object.entries(mappings || {}).map(([key, cellRef]) => {
    const { row, col, columnLetter: colLetter } = parseCellRef(cellRef)
    const parts = key.split('_')
    return {
      voiceKey: key,
      cellRef,
      row,
      column: col,
      columnLetter: colLetter,
      headerRow,
      point: parts[0] || key,
      sample: parts.slice(1).join('_') || '',
      label: `${colLetter || '?'}${row ?? '?'} (${key})`,
    }
  })
}

module.exports = { columnLetter, parseCellRef, buildMappingSchema }
