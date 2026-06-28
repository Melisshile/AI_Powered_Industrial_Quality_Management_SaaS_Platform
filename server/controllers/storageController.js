const { admin } = require('../services/firebaseAdmin')
const { ROLES } = require('../middlewares/auth')

function canAccessStoragePath(user, storagePath) {
  if (!storagePath || typeof storagePath !== 'string') return false
  const normalized = storagePath.replace(/^\/+/, '')
  if (!normalized.startsWith('companies/')) return false

  const parts = normalized.split('/')
  const companyId = parts[1]
  if (!companyId) return false

  if (user.role === ROLES.SUPER_ADMIN) return true
  return user.companyId === companyId
}

async function getSignedUrlForPath(storagePath) {
  const bucket = admin.storage().bucket()
  const file = bucket.file(storagePath.replace(/^\/+/, ''))
  const [url] = await file.getSignedUrl({
    action: 'read',
    expires: Date.now() + 1000 * 60 * 60 * 24 * 7,
  })
  return url
}

async function getStorageDownloadUrl(req, res) {
  try {
    const storagePath = (req.query.path || '').trim()
    if (!storagePath) {
      return res.status(400).json({ error: 'path query parameter required' })
    }
    if (!canAccessStoragePath(req.user, storagePath)) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    const url = await getSignedUrlForPath(storagePath)
    return res.json({ url, storagePath })
  } catch (e) {
    console.error('getStorageDownloadUrl', e)
    return res.status(500).json({ error: e.message || 'Could not create download URL' })
  }
}

module.exports = { getStorageDownloadUrl, canAccessStoragePath, getSignedUrlForPath }
