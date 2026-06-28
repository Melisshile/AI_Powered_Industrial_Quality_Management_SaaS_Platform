const { parseVoiceMeasurement } = require('../ai/aiService')
const { admin } = require('../services/firebaseAdmin')

async function postParseVoice(req, res) {
  try {
    const { transcript } = req.body || {}
    if (!transcript || typeof transcript !== 'string') {
      return res.status(400).json({ error: 'transcript is required' })
    }
    const parsed = await parseVoiceMeasurement(transcript)
    await admin.firestore().collection('analytics').add({
      type: 'ai_parse',
      uid: req.user.uid,
      companyId: req.user.companyId || null,
      createdAt: new Date(),
    })
    return res.json(parsed)
  } catch (e) {
    return res.status(500).json({ error: e.message || 'AI parsing failed' })
  }
}

module.exports = { postParseVoice }
