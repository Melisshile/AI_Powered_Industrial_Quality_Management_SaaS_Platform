const { admin } = require('../services/firebaseAdmin')

const db = () => admin.firestore()

async function postActivity(req, res) {
  try {
    const { action, detail } = req.body || {}
    if (!action) return res.status(400).json({ error: 'action required' })
    await db().collection('activityLogs').add({
      action,
      detail: detail || null,
      uid: req.user.uid,
      companyId: req.user.companyId || null,
      createdAt: new Date(),
    })
    return res.json({ ok: true })
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Log failed' })
  }
}

module.exports = { postActivity }
