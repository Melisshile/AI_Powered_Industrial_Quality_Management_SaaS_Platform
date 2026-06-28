const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const ExcelJS = require('exceljs')
const { parseTemplateBuffer } = require('./templateParser')

describe('parseTemplateBuffer', () => {
  it('uses Inspection sheet when cover sheet is first', async () => {
    const wb = new ExcelJS.Workbook()
    const cover = wb.addWorksheet('Company Info')
    cover.getCell('A1').value = 'Company Name'
    cover.getCell('B1').value = ''

    const insp = wb.addWorksheet('Inspection Sheet')
    insp.getCell('A5').value = 'Point'
    insp.getCell('B5').value = 'Sample'
    insp.getCell('C5').value = 'Value'
    insp.getCell('A6').value = 'PT-1'
    insp.getCell('B6').value = 'Sample 1'
    insp.getCell('C6').value = ''

    const buffer = await wb.xlsx.writeBuffer()
    const parsed = await parseTemplateBuffer(buffer, { companyName: 'Acme Ltd' })

    assert.equal(parsed.inspectionSheetName, 'Inspection Sheet')
    assert.ok(parsed.mappings['pt-1_sample1'] === 'C6' || Object.keys(parsed.mappings).length > 0)
    assert.ok(parsed.companyFieldMappings?.companyName)
  })

  it('handles null/empty cells on inspection sheet', async () => {
    const wb = new ExcelJS.Workbook()
    const insp = wb.addWorksheet('Inspection')
    insp.getCell('A1').value = 'Point'
    insp.getCell('B1').value = 'Sample'
    insp.getCell('C1').value = 'Value'
    insp.getCell('A2').value = null
    insp.getCell('B2').value = 'Sample 1'
    insp.getCell('C2').value = null
    insp.getCell('A3').value = 'PT-2'
    insp.getCell('B3').value = 'Sample 2'
    insp.getCell('C3').value = 12.5

    const buffer = await wb.xlsx.writeBuffer()
    const parsed = await parseTemplateBuffer(buffer, {})
    assert.equal(parsed.inspectionSheetName, 'Inspection')
    assert.ok(Object.keys(parsed.mappings).length > 0)
    parsed.preview.flat().forEach((cell) => {
      assert.notEqual(cell, null)
      assert.notEqual(cell, undefined)
    })
  })
})
