require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { init } = require('./services/firebaseAdmin')
const {
  authenticate,
  requireRole,
  assertCompanyScope,
  assertReportTenantScope,
  ROLES,
} = require('./middlewares/auth')
const { asyncHandler } = require('./middlewares/asyncHandler')
const { postParseVoice } = require('./controllers/aiController')
const {
  multerSingle,
  postParseTemplate,
  postUploadTemplate,
} = require('./controllers/templateController')
const {
  postApplyCell,
  getExportExcel,
  getExportPdf,
  postArchiveReportExcel,
} = require('./controllers/reportController')
const { getPlatformStats } = require('./controllers/adminController')
const { postActivity } = require('./controllers/activityController')
const { getStorageDownloadUrl } = require('./controllers/storageController')
const {
  postSubmitReport,
  postReviewReport,
  postReopenReport,
} = require('./controllers/reportLifecycleController')

init()

const app = express()
const PORT = process.env.PORT || 8080

const defaultWebOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://voice-pen-19c5c.web.app',
  'https://voice-pen-19c5c.firebaseapp.com',
]
const corsOrigins = process.env.CLIENT_ORIGIN
  ? [...defaultWebOrigins, ...process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim())]
  : defaultWebOrigins

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true)
      if (corsOrigins.includes(origin)) return cb(null, true)
      return cb(null, false)
    },
    credentials: true,
  }),
)
app.use(express.json({ limit: '4mb' }))

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'controlnest-api' })
})

const api = express.Router()
api.use(authenticate)
api.use(assertCompanyScope)

api.post(
  '/ai/parse-voice',
  requireRole(ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.SUPERVISOR, ROLES.OPERATOR),
  asyncHandler(postParseVoice),
)

api.post(
  '/templates/parse',
  requireRole(ROLES.COMPANY_ADMIN),
  multerSingle('file'),
  asyncHandler(postParseTemplate),
)

api.post(
  '/templates/upload',
  requireRole(ROLES.COMPANY_ADMIN),
  multerSingle('file'),
  asyncHandler(postUploadTemplate),
)

api.get(
  '/storage/url',
  requireRole(
    ROLES.SUPER_ADMIN,
    ROLES.COMPANY_ADMIN,
    ROLES.SUPERVISOR,
    ROLES.OPERATOR,
  ),
  asyncHandler(getStorageDownloadUrl),
)

const reportRouter = express.Router({ mergeParams: true })
reportRouter.use(
  requireRole(ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.SUPERVISOR, ROLES.OPERATOR),
  assertReportTenantScope,
)
reportRouter.post('/cell', asyncHandler(postApplyCell))
reportRouter.post('/submit', asyncHandler(postSubmitReport))
reportRouter.post('/review', requireRole(ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.SUPERVISOR), asyncHandler(postReviewReport))
reportRouter.post('/reopen', asyncHandler(postReopenReport))
reportRouter.post('/archive-excel', asyncHandler(postArchiveReportExcel))
reportRouter.get('/export/excel', asyncHandler(getExportExcel))
reportRouter.get('/export/pdf', asyncHandler(getExportPdf))
api.use('/reports/:id', reportRouter)

api.get('/admin/platform-stats', requireRole(ROLES.SUPER_ADMIN), asyncHandler(getPlatformStats))
api.post('/activity', asyncHandler(postActivity))

app.use('/api', api)

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err)
  const status = Number(err.statusCode || err.status) || 500
  if (process.env.NODE_ENV === 'production' && status >= 500) {
    return res.status(500).json({ error: 'Internal server error' })
  }
  return res.status(status).json({ error: err.message || 'Internal server error' })
})

app.listen(PORT, () => {
  console.log(`ControlNest API listening on :${PORT}`)
})
