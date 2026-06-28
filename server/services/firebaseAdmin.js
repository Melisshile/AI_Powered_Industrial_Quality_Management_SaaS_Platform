const admin = require('firebase-admin')
const { parseServiceAccountCredentials } = require('./serviceAccountEnv')

function init() {
  if (admin.apps.length) return admin

  const credentials = parseServiceAccountCredentials()
  if (credentials) {
    admin.initializeApp({
      credential: admin.credential.cert(credentials),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    })
  } else {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    })
  }
  return admin
}

module.exports = { init, get admin() {
  return init()
} }
