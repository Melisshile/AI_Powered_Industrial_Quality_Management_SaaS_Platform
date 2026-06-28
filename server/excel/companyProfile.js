const https = require('https')
const http = require('http')
const ExcelJS = require('exceljs')
const { admin } = require('../services/firebaseAdmin')
const { cellToText, safeCellAddress } = require('./cellText')
const { findCompanyProfileSheets, getSheetRowLimit } = require('./sheetPicker')
const { sheetDisplayName, parseCellCoordinates } = require('./sheetUtils')

function mappingRef(sheet, cell, row, col) {
  const coords = parseCellCoordinates(cell, row, col)
  const address = safeCellAddress(cell, coords.row, coords.col)
  if (!address || !coords.row || !coords.col) return null
  return { sheet: sheetDisplayName(sheet), address }
}

/** @param {string|{sheet?:string,address?:string,cell?:string}} ref */
function resolveMappingRef(workbook, ref) {
  if (!ref) return null
  if (typeof ref === 'string') {
    const bang = ref.indexOf('!')
    if (bang > 0) {
      const sheetName = ref.slice(0, bang)
      const address = ref.slice(bang + 1)
      const sheet = workbook.getWorksheet(sheetName) || workbook.worksheets[0]
      return { sheet, address }
    }
    return { sheet: workbook.worksheets[0], address: ref }
  }
  const sheetName = ref.sheet
  const address = ref.address || ref.cell
  if (!address) return null
  const sheet = (sheetName && workbook.getWorksheet(sheetName)) || workbook.worksheets[0]
  return { sheet, address }
}

const COMPANY_FIELDS = [
  { key: 'companyName', labels: ['company name', 'company', 'organisation', 'organization', 'tenant name'] },
  { key: 'industry', labels: ['industry', 'sector'] },
  { key: 'subscriptionPlan', labels: ['subscription plan', 'plan', 'subscription'] },
  { key: 'address', labels: ['address', 'physical address', 'street address'] },
  { key: 'phone', labels: ['phone', 'telephone', 'tel', 'contact number', 'mobile'] },
  { key: 'email', labels: ['email', 'e-mail', 'contact email'] },
  { key: 'website', labels: ['website', 'web site', 'url', 'web'] },
  { key: 'registrationNumber', labels: ['registration number', 'reg no', 'reg. no', 'company reg'] },
  { key: 'taxId', labels: ['tax id', 'vat number', 'vat no', 'tax number'] },
  { key: 'contactPerson', labels: ['contact person', 'contact name', 'representative'] },
  { key: 'logo', labels: ['company logo', 'logo'] },
]

const PLACEHOLDER_KEYS = new Set(COMPANY_FIELDS.map((f) => f.key))

function normalizeCompanyDoc(company = {}) {
  const str = (v) => (v === null || v === undefined ? '' : String(v))
  return {
    companyName: str(company.companyName),
    industry: str(company.industry),
    subscriptionPlan: str(company.subscriptionPlan),
    address: str(company.address),
    phone: str(company.phone),
    email: str(company.email),
    website: str(company.website),
    registrationNumber: str(company.registrationNumber),
    taxId: str(company.taxId),
    contactPerson: str(company.contactPerson),
    logoUrl: str(company.logoUrl),
    logoStoragePath: str(company.logoStoragePath),
  }
}

function getFieldValue(profile, key) {
  const p = normalizeCompanyDoc(profile)
  if (key === 'logo') return p.logoUrl || ''
  return p[key] || ''
}

function parsePlaceholder(text) {
  const t = `${text || ''}`.trim()
  const brace = t.match(/^\{\{\s*([a-zA-Z0-9_]+)\s*\}\}$/i)
  if (brace && PLACEHOLDER_KEYS.has(brace[1])) return brace[1]
  const bracket = t.match(/^\[\s*([^\]]+)\s*\]$/i)
  if (bracket) {
    const inner = bracket[1].trim().toLowerCase()
    const hit = COMPANY_FIELDS.find((f) =>
      f.labels.some((l) => inner === l || inner.replace(/\s+/g, '') === l.replace(/\s+/g, '')),
    )
    if (hit) return hit.key
  }
  return null
}

function matchLabel(text) {
  const lower = `${text || ''}`.trim().toLowerCase().replace(/:$/, '')
  if (!lower) return null
  for (const field of COMPANY_FIELDS) {
    for (const label of field.labels) {
      if (label.length <= 3) {
        if (lower === label || lower.startsWith(`${label}:`)) return field.key
      } else if (lower === label || lower.startsWith(`${label}:`)) {
        return field.key
      }
    }
  }
  return null
}

/**
 * Scans worksheet for cells that should receive company profile values.
 */
function detectCompanyFieldMappings(sheet, companyProfile) {
  const mappings = {}
  const profile = normalizeCompanyDoc(companyProfile)
  const valueByKey = {}
  COMPANY_FIELDS.forEach((f) => {
    const val = getFieldValue(profile, f.key)
    if (val) valueByKey[f.key] = `${val}`.trim().toLowerCase()
  })

  const maxRow = Math.min(getSheetRowLimit(sheet, 80), 80)
  const maxCol = 24

  for (let r = 1; r <= maxRow; r += 1) {
    for (let c = 1; c <= maxCol; c += 1) {
      const cell = sheet.getCell(r, c)
      const text = cellToText(cell)
      if (!text) continue

      const placeholderKey = parsePlaceholder(text)
      if (placeholderKey && !mappings[placeholderKey]) {
        const ref = mappingRef(sheet, cell, r, c)
        if (ref) mappings[placeholderKey] = ref
        continue
      }

      const labelKey = matchLabel(text)
      if (labelKey && !mappings[labelKey]) {
        const rightText = cellToText(sheet.getCell(r, c + 1))
        const belowText = cellToText(sheet.getCell(r + 1, c))
        let targetRow = r
        let targetCol = c + 1
        if (!rightText || valueByKey[labelKey] === rightText.toLowerCase()) {
          targetCol = c + 1
        } else if (!belowText || valueByKey[labelKey] === belowText.toLowerCase()) {
          targetRow = r + 1
          targetCol = c
        }
        const ref = mappingRef(sheet, sheet.getCell(targetRow, targetCol), targetRow, targetCol)
        if (ref) mappings[labelKey] = ref
        continue
      }

      const lower = text.toLowerCase()
      Object.entries(valueByKey).forEach(([key, val]) => {
        if (val && lower === val && !mappings[key]) {
          const ref = mappingRef(sheet, cell, r, c)
          if (ref) mappings[key] = ref
        }
      })
    }
  }

  return mappings
}

function detectCompanyFieldMappingsAcrossSheets(workbook, companyProfile, inspectionSheet) {
  const sheets = findCompanyProfileSheets(workbook, inspectionSheet)
  const merged = {}
  for (const ws of sheets) {
    const part = detectCompanyFieldMappings(ws, companyProfile)
    Object.assign(merged, part)
  }
  return merged
}

function fetchUrlBuffer(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http
    lib
      .get(url, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          fetchUrlBuffer(res.headers.location).then(resolve).catch(reject)
          return
        }
        if (res.statusCode !== 200) {
          reject(new Error(`Failed to fetch image (${res.statusCode})`))
          return
        }
        const chunks = []
        res.on('data', (d) => chunks.push(d))
        res.on('end', () => resolve(Buffer.concat(chunks)))
      })
      .on('error', reject)
  })
}

async function loadLogoBuffer(companyProfile) {
  const profile = normalizeCompanyDoc(companyProfile)
  if (profile.logoStoragePath) {
    const bucket = admin.storage().bucket()
    const [buf] = await bucket.file(profile.logoStoragePath).download()
    return buf
  }
  if (profile.logoUrl && /^https?:\/\//i.test(profile.logoUrl)) {
    return fetchUrlBuffer(profile.logoUrl)
  }
  return null
}

async function applyLogoToSheet(workbook, sheet, anchorAddress, companyProfile) {
  try {
    const buf = await loadLogoBuffer(companyProfile)
    if (!buf || !buf.length) return false
    const imageId = workbook.addImage({
      buffer: buf,
      extension: 'png',
    })
    const cell = sheet.getCell(anchorAddress)
    const { row, col } = parseCellCoordinates(cell)
    if (!row || !col) return false
    sheet.addImage(imageId, {
      tl: { col: col - 1, row: row - 1 },
      ext: { width: 120, height: 48 },
    })
    cell.value = ''
    return true
  } catch {
    const url = getFieldValue(companyProfile, 'logo')
    if (url) sheet.getCell(anchorAddress).value = url
    return false
  }
}

async function applyCompanyProfileToWorkbook(
  workbook,
  companyProfile,
  companyFieldMappings = {},
  inspectionSheet = null,
) {
  if (!workbook?.worksheets?.length) return { applied: [], skipped: [], mappings: {} }

  const insp =
    inspectionSheet ||
    workbook.worksheets.find((ws) => /inspect/i.test(ws.name || '')) ||
    workbook.worksheets[0]

  const applied = []
  const skipped = []
  const mappings =
    Object.keys(companyFieldMappings).length > 0
      ? companyFieldMappings
      : detectCompanyFieldMappingsAcrossSheets(workbook, companyProfile, insp)

  for (const [key, ref] of Object.entries(mappings)) {
    const resolved = resolveMappingRef(workbook, ref)
    if (!resolved) continue
    const { sheet, address } = resolved

    if (key === 'logo') {
      const ok = await applyLogoToSheet(workbook, sheet, address, companyProfile)
      if (ok) applied.push(key)
      else skipped.push(key)
      continue
    }
    const value = getFieldValue(companyProfile, key)
    if (value) {
      sheet.getCell(address).value = value
      applied.push(key)
    } else {
      skipped.push(key)
    }
  }

  return { applied, skipped, mappings }
}

module.exports = {
  COMPANY_FIELDS,
  normalizeCompanyDoc,
  getFieldValue,
  detectCompanyFieldMappings,
  detectCompanyFieldMappingsAcrossSheets,
  applyCompanyProfileToWorkbook,
  resolveMappingRef,
  loadLogoBuffer,
}
