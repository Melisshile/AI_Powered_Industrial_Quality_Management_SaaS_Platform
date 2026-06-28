const { admin } = require('../services/firebaseAdmin')

const ROLES = {
  SUPER_ADMIN: 'super_admin',
  COMPANY_ADMIN: 'company_admin',
  SUPERVISOR: 'supervisor',
  OPERATOR: 'operator',
}

/**
 * Verifies Database Auth ID token (JWT) and loads the user profile from Database.
 */
async function authenticate(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) {
    return res.status(401).json({ error: 'Missing Authorization bearer token' })
  }
  try {
    const decoded = await admin.auth().verifyIdToken(token)
    const snap = await admin.firestore().doc(`users/${decoded.uid}`).get()
    if (!snap.exists) {
      return res.status(403).json({ error: 'User profile not provisioned' })
    }
    req.auth = decoded
    req.user = { uid: decoded.uid, ...snap.data() }
    return next()
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' })
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' })
    }
    return next()
  }
}

/**
 * When `req.params.companyId` is present, ensures the caller belongs to that tenant (unless super admin).
 */
function assertCompanyScope(req, res, next) {
  const companyId = req.params.companyId
  if (!companyId) return next()
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' })
  if (req.user.role === ROLES.SUPER_ADMIN) return next()
  if (req.user.companyId !== companyId) {
    return res.status(403).json({ error: 'Cross-tenant access denied' })
  }
  next()
}

/**
 * For `/reports/:id/*` — ensures tenant users match report.companyId before the handler runs.
 */
async function assertReportTenantScope(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' })
  if (req.user.role === ROLES.SUPER_ADMIN) return next()
  const reportId = req.params.id
  if (!reportId) return res.status(400).json({ error: 'Report id required' })
  try {
    const snap = await admin.firestore().doc(`reports/${reportId}`).get()
    if (!snap.exists) return res.status(404).json({ error: 'Report not found' })
    const companyId = snap.data().companyId
    if (!companyId || req.user.companyId !== companyId) {
      return res.status(403).json({ error: 'Cross-tenant access denied' })
    }
    next()
  } catch (e) {
    next(e)
  }
}

module.exports = {
  authenticate,
  requireRole,
  assertCompanyScope,
  assertReportTenantScope,
  ROLES,
}
