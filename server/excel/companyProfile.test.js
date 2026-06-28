const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const ExcelJS = require('exceljs')
const {
  detectCompanyFieldMappings,
  normalizeCompanyDoc,
  getFieldValue,
} = require('./companyProfile')
const { cellToText } = require('./cellText')

describe('cellToText', () => {
  it('reads rich text values', () => {
    const cell = { value: { richText: [{ text: 'Hello' }, { text: ' World' }] }, text: '' }
    assert.equal(cellToText(cell), 'Hello World')
  })

  it('does not read cell.text when value is null', () => {
    const cell = {
      value: null,
      get text() {
        throw new TypeError("Cannot read properties of null (reading 'toString')")
      },
    }
    assert.equal(cellToText(cell), '')
  })

  it('skips null richText runs', () => {
    const cell = { value: { richText: [null, { text: 'OK' }] } }
    assert.equal(cellToText(cell), 'OK')
  })
})

describe('company profile mappings', () => {
  it('detects label:value pairs', async () => {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Sheet1')
    ws.getCell('A1').value = 'Company Name'
    ws.getCell('B1').value = ''
    ws.getCell('A2').value = 'Phone'
    ws.getCell('B2').value = '011-555'

    const profile = normalizeCompanyDoc({
      companyName: 'Acme Ltd',
      phone: '011-555',
    })
    const mappings = detectCompanyFieldMappings(ws, profile)
    assert.equal(mappings.companyName.address, 'B1')
    assert.equal(mappings.phone.address, 'B2')
  })

  it('detects placeholder cells', async () => {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Sheet1')
    ws.getCell('D3').value = '{{companyName}}'

    const mappings = detectCompanyFieldMappings(ws, { companyName: 'Test Co' })
    assert.equal(mappings.companyName.address, 'D3')
  })

  it('getFieldValue returns logo url', () => {
    assert.equal(getFieldValue({ logoUrl: 'https://x.test/l.png' }, 'logo'), 'https://x.test/l.png')
  })
})
