const multer = require('multer')
const ExcelJS = require('exceljs')
const { admin } = require('../services/firebaseAdmin')
const { parseTemplateBuffer } = require('../excel/templateParser')
const {
  applyCompanyProfileToWorkbook,
  normalizeCompanyDoc,
} = require('../excel/companyProfile')
const { getSignedUrlForPath } = require('./storageController')

const ALLOWED_MIME = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/octet-stream',
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const nameOk =
      /\.xlsx$/i.test(file.originalname || '') || /\.xlsm$/i.test(file.originalname || '')
    const mimeOk = ALLOWED_MIME.has(file.mimetype || '')
    if (mimeOk || nameOk) return cb(null, true)
    const err = new Error('Only .xlsx / .xlsm spreadsheet uploads are allowed')
    err.status = 400
    return cb(err)
  },
})

function multerSingle(fieldName) {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          err.message = 'File exceeds 20 MB limit'
        }
        err.status = err.status || 400
        return next(err)
      }
      return next()
    })
  }
}

async function loadCompanyProfile(companyId) {
  if (!companyId) return normalizeCompanyDoc({})
  try {
    const snap = await admin.firestore().doc(`companies/${companyId}`).get()
    if (!snap.exists) return normalizeCompanyDoc({})
    return normalizeCompanyDoc(snap.data())
  } catch (e) {
    console.warn('loadCompanyProfile failed', e.message)
    return normalizeCompanyDoc({})
  }
}

async function postParseTemplate(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'file field required' })
  }
  try {
    const companyProfile = await loadCompanyProfile(req.user.companyId)
    const parsed = await parseTemplateBuffer(req.file.buffer, companyProfile)
    return res.json({
      ...parsed,
      companyProfileApplied: Object.keys(parsed.companyFieldMappings || {}),
    })
  } catch (e) {
    console.error('Template parse error:', e)
    const status = e.status || 400
    return res.status(status).json({
      error: e.message || 'Could not parse spreadsheet — use .xlsx with an Inspection tab',
    })
  }
}

async function postUploadTemplate(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'file field required' })
  }
  const companyId = req.user.companyId
  if (!companyId) {
    return res.status(400).json({ error: 'Company admin must belong to a tenant' })
  }

  const companyProfile = await loadCompanyProfile(companyId)
  const parsed = await parseTemplateBuffer(req.file.buffer, companyProfile)

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(req.file.buffer)
  const inspSheet =
    (parsed.inspectionSheetName && workbook.getWorksheet(parsed.inspectionSheetName)) ||
    workbook.worksheets[0]
  const stamp = await applyCompanyProfileToWorkbook(
    workbook,
    companyProfile,
    parsed.companyFieldMappings,
    inspSheet,
  )

  const outBuffer = Buffer.from(await workbook.xlsx.writeBuffer())
  const safeFilename = (req.file.originalname || 'template.xlsx').replace(/[^\w.\-]+/g, '_')
  const storagePath = `companies/${companyId}/templates/${Date.now()}_${safeFilename}`

  const bucket = admin.storage().bucket()
  const file = bucket.file(storagePath)
  await file.save(outBuffer, {
    resumable: false,
    metadata: {
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      cacheControl: 'public, max-age=3600',
    },
  })

  let storageUrl = ''
  try {
    storageUrl = await getSignedUrlForPath(storagePath)
  } catch (e) {
    console.warn('template upload: signed URL failed', e.message)
  }

  return res.json({
    storagePath,
    storageUrl,
    sheetName: parsed.sheetName,
    headerRow: parsed.headerRow,
    mappings: parsed.mappings,
    mappingSchema: parsed.mappingSchema,
    companyFieldMappings: stamp.mappings || parsed.companyFieldMappings || {},
    companyFieldsApplied: stamp.applied,
    preview: parsed.preview,
  })
}

module.exports = { multerSingle, postParseTemplate, postUploadTemplate }
