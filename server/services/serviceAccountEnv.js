const fs = require('fs')
const path = require('path')

/**
 * Resolve Google service account credentials for the Database project from env.
 * Supports: inline JSON (FIREBASE_SERVICE_ACCOUNT), file path in FIREBASE_SERVICE_ACCOUNT,
 * FIREBASE_SERVICE_ACCOUNT_PATH, or GOOGLE_APPLICATION_CREDENTIALS.
 */
function parseServiceAccountCredentials() {
  const tryReadJsonFile = (filePath) => {
    if (!filePath) return null
    const unquoted = String(filePath).trim().replace(/^["']|["']$/g, '')
    const candidates = []
    if (path.isAbsolute(unquoted)) {
      candidates.push(unquoted)
    } else {
      candidates.push(path.resolve(process.cwd(), unquoted))
      candidates.push(path.join(__dirname, '..', unquoted))
    }
    for (const p of candidates) {
      if (p && fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8'))
      }
    }
    return null
  }

  const pathEnv = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
  if (pathEnv) {
    const creds = tryReadJsonFile(pathEnv)
    if (creds) return creds
  }

  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim()
  if (raw.startsWith('{')) {
    return JSON.parse(raw)
  }
  if (raw) {
    const creds = tryReadJsonFile(raw)
    if (creds) return creds
  }

  const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS
  if (gac) {
    const creds = tryReadJsonFile(gac)
    if (creds) return creds
  }

  return null
}

module.exports = { parseServiceAccountCredentials }
