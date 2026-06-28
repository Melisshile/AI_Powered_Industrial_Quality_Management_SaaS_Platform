const { admin } = require('../services/firebaseAdmin')
const { ROLES } = require('../middlewares/auth')

const db = () => admin.firestore()

async function addNotification(payload) {
  await db().collection('notifications').add({
    read: false,
    createdAt: new Date(),
    ...payload,
  })
}

function canAccessReport(user, report) {
  if (!report) return false
  if (user.role === ROLES.SUPER_ADMIN) return true
  if (user.companyId !== report.companyId) return false
  if (user.role === ROLES.OPERATOR && report.operatorId !== user.uid) return false
  return true
}

async function postSubmitReport(req, res) {
  const reportId = req.params.id
  const reportRef = db().doc(`reports/${reportId}`)
  const snap = await reportRef.get()
  if (!snap.exists) return res.status(404).json({ error: 'Report not found' })

  const report = snap.data()
  if (!canAccessReport(req.user, report)) {
    return res.status(403).json({ error: 'Forbidden' })
  }
  if (req.user.role === ROLES.OPERATOR && report.operatorId !== req.user.uid) {
    return res.status(403).json({ error: 'Operators can only submit their own reports' })
  }
  if (!['draft', 'in_progress'].includes(report.status)) {
    return res.status(400).json({ error: `Cannot submit report in status "${report.status}"` })
  }

  const cellCount = Object.keys(report.reportData?.cells || {}).length
  if (cellCount === 0) {
    return res.status(400).json({ error: 'Add at least one measurement before submitting' })
  }

  await reportRef.update({
    status: 'submitted',
    submittedAt: new Date(),
    updatedAt: new Date(),
  })

  await addNotification({
    companyId: report.companyId,
    type: 'report_submitted',
    severity: 'info',
    message: `Inspection ${reportId.slice(0, 8)}… submitted for review (${cellCount} cells)`,
    reportId,
    operatorId: report.operatorId,
    targetRoles: ['supervisor', 'company_admin'],
  })

  return res.json({ ok: true, status: 'submitted' })
}

async function postReviewReport(req, res) {
  const reportId = req.params.id
  const { decision, note } = req.body || {}
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ error: 'decision must be approve or reject' })
  }

  if (req.user.role !== ROLES.SUPERVISOR && req.user.role !== ROLES.COMPANY_ADMIN && req.user.role !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({ error: 'Only supervisors or company admins may review' })
  }

  const reportRef = db().doc(`reports/${reportId}`)
  const snap = await reportRef.get()
  if (!snap.exists) return res.status(404).json({ error: 'Report not found' })

  const report = snap.data()
  if (!canAccessReport(req.user, report)) {
    return res.status(403).json({ error: 'Forbidden' })
  }
  if (report.status !== 'submitted') {
    return res.status(400).json({ error: `Report must be submitted to review (current: ${report.status})` })
  }

  const nextStatus = decision === 'approve' ? 'approved' : 'rejected'
  const reviewNote = (note || '').trim().slice(0, 500)

  await reportRef.update({
    status: nextStatus,
    reviewedAt: new Date(),
    reviewedBy: req.user.uid,
    reviewNote: reviewNote || null,
    updatedAt: new Date(),
  })

  await addNotification({
    companyId: report.companyId,
    type: decision === 'approve' ? 'report_approved' : 'report_rejected',
    severity: decision === 'approve' ? 'success' : 'warning',
    message:
      decision === 'approve'
        ? `Inspection ${reportId.slice(0, 8)}… approved${reviewNote ? `: ${reviewNote}` : ''}`
        : `Inspection ${reportId.slice(0, 8)}… rejected${reviewNote ? `: ${reviewNote}` : ''}`,
    reportId,
    operatorId: report.operatorId,
    targetUserId: report.operatorId,
  })

  return res.json({ ok: true, status: nextStatus })
}

async function postReopenReport(req, res) {
  const reportId = req.params.id
  const reportRef = db().doc(`reports/${reportId}`)
  const snap = await reportRef.get()
  if (!snap.exists) return res.status(404).json({ error: 'Report not found' })

  const report = snap.data()
  if (!canAccessReport(req.user, report)) {
    return res.status(403).json({ error: 'Forbidden' })
  }
  if (report.status !== 'rejected') {
    return res.status(400).json({ error: 'Only rejected reports can be reopened' })
  }

  const isOwner = report.operatorId === req.user.uid
  const isReviewer = [ROLES.SUPERVISOR, ROLES.COMPANY_ADMIN, ROLES.SUPER_ADMIN].includes(req.user.role)
  if (!isOwner && !isReviewer) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  await reportRef.update({
    status: 'in_progress',
    reopenedAt: new Date(),
    updatedAt: new Date(),
  })

  return res.json({ ok: true, status: 'in_progress' })
}

module.exports = {
  postSubmitReport,
  postReviewReport,
  postReopenReport,
}
