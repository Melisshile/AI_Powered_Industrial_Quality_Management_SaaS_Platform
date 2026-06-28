const { admin } = require('../services/firebaseAdmin')

const db = () => admin.firestore()

async function getPlatformStats(req, res) {
  try {
    const [companies, users, reports, aiLogs] = await Promise.all([
      db().collection('companies').get(),
      db().collection('users').get(),
      db().collection('reports').get(),
      db()
        .collection('analytics')
        .where('type', 'in', ['ai_parse', 'gemini_parse'])
        .limit(500)
        .get(),
    ])

    const bucket = admin.storage().bucket()
    let storageBytes = 0
    try {
      const [files] = await bucket.getFiles({ maxResults: 500 })
      storageBytes = files.reduce((sum, f) => sum + Number(f.metadata.size || 0), 0)
    } catch {
      storageBytes = 0
    }

    return res.json({
      totalCompanies: companies.size,
      totalUsers: users.size,
      totalReports: reports.size,
      aiCalls24h: aiLogs.size,
      storageMb: Math.round(storageBytes / (1024 * 1024)),
      revenueHint:
        'Wire MRR in rand (R) from your billing provider; `companies.subscriptionPlan` is ready for entitlements.',
    })
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Stats unavailable' })
  }
}

module.exports = { getPlatformStats }
