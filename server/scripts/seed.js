/**
 * ControlNest full database seed (Database Auth + Database + Storage).
 * Populates every collection the app uses, with realistic demo data and real .xlsx files in Storage
 * so Excel export works end-to-end.
 *
 * Prerequisites:
 *   - server/.env with one of:
 *       FIREBASE_SERVICE_ACCOUNT (full JSON on one line), or
 *       FIREBASE_SERVICE_ACCOUNT_PATH (path to service account .json), or
 *       GOOGLE_APPLICATION_CREDENTIALS (path, standard Google env)
 *   - FIREBASE_STORAGE_BUCKET (optional if omitted: derived as {project_id}.appspot.com from service account JSON)
 *   - Optional: SEED_SUPER_ADMIN_EMAIL, SEED_SUPER_ADMIN_PASSWORD, SEED_DEMO_PASSWORD
 *
 * Idempotent: fixed document IDs for tenant artifacts; safe to re-run.
 *
 * Run: npm run seed --prefix server
 */

const fs = require('fs')
const path = require('path')

require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

const ExcelJS = require('exceljs')
const { parseServiceAccountCredentials } = require('../services/serviceAccountEnv')
const { init, admin } = require('../services/firebaseAdmin')

const ROLES = {
  SUPER_ADMIN: 'super_admin',
  COMPANY_ADMIN: 'company_admin',
  SUPERVISOR: 'supervisor',
  OPERATOR: 'operator',
}

const COLLECTIONS = {
  COMPANIES: 'companies',
  USERS: 'users',
  TEMPLATES: 'templates',
  REPORTS: 'reports',
  VOICE_LOGS: 'voiceLogs',
  ANALYTICS: 'analytics',
  NOTIFICATIONS: 'notifications',
  ACTIVITY_LOGS: 'activityLogs',
  INVITES: 'invites',
}

const REPORT_STATUS = {
  DRAFT: 'draft',
  IN_PROGRESS: 'in_progress',
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  REJECTED: 'rejected',
}

const DEFAULT_SUPER_EMAIL = 'passwordAdmin@cn2026.com'
const DEFAULT_SUPER_PASSWORD = 'passwordAdmin@cn2026'
const DEFAULT_DEMO_PASSWORD = 'DemoSeed@ControlNest2026'

const SUPER_EMAIL = (process.env.SEED_SUPER_ADMIN_EMAIL || DEFAULT_SUPER_EMAIL).trim()
const SUPER_PASSWORD = process.env.SEED_SUPER_ADMIN_PASSWORD || DEFAULT_SUPER_PASSWORD
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || DEFAULT_DEMO_PASSWORD

const DEMO_COMPANY_ID = 'seed-tenant-demo-v1'
const ACME_COMPANY_ID = 'seed-tenant-acme-v1'

const TEMPLATE_DEMO_A = 'seed-template-v1'
const TEMPLATE_DEMO_B = 'seed-template-demo-v2'
const TEMPLATE_ACME_A = 'seed-template-acme-v1'

const REPORT_DEMO_MAIN = 'seed-report-v1'
const REPORT_DEMO_DRAFT = 'seed-report-demo-draft'
const REPORT_DEMO_SUBMITTED = 'seed-report-demo-submitted'
const REPORT_ACME_PROGRESS = 'seed-report-acme-progress'

const INVITE_OPEN_TOKEN = '11111111-1111-1111-1111-111111111111'
const INVITE_USED_TOKEN = '22222222-2222-2222-2222-222222222222'

/** Database does not allow nested arrays; store each row as { cells: string[] }. */
function firestorePreview(nestedRows) {
  if (!Array.isArray(nestedRows)) return []
  return nestedRows.map((row) => ({
    cells: Array.isArray(row) ? row.map((c) => (c ?? '').toString()) : [],
  }))
}

function deriveBucketIfNeeded() {
  if (process.env.FIREBASE_STORAGE_BUCKET) return
  try {
    const creds = parseServiceAccountCredentials()
    if (creds?.project_id) process.env.FIREBASE_STORAGE_BUCKET = `${creds.project_id}.appspot.com`
  } catch {
    /* ignore */
  }
}

async function buildInspectionWorkbook(rows) {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Sheet1')
  ws.getCell('A1').value = 'Point'
  ws.getCell('B1').value = 'Sample'
  ws.getCell('C1').value = 'Value'
  let r = 2
  rows.forEach(([point, sample]) => {
    ws.getCell(`A${r}`).value = point
    ws.getCell(`B${r}`).value = sample
    ws.getCell(`C${r}`).value = null
    r += 1
  })
  return wb.xlsx.writeBuffer()
}

async function uploadTemplateXlsx(storagePath, buffer) {
  const bucket = admin.storage().bucket()
  const file = bucket.file(storagePath)
  await file.save(Buffer.from(buffer), {
    resumable: false,
    metadata: {
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      cacheControl: 'public, max-age=3600',
    },
  })
}

async function ensureAuthUser(email, password, displayName) {
  try {
    return await admin.auth().getUserByEmail(email)
  } catch (e) {
    if (e.code !== 'auth/user-not-found') throw e
  }
  return admin.auth().createUser({
    email,
    password,
    displayName: displayName || email.split('@')[0],
    emailVerified: true,
  })
}

async function setUserProfile(uid, data) {
  await admin.firestore().doc(`${COLLECTIONS.USERS}/${uid}`).set(data, { merge: true })
}

const DEMO_USERS = [
  {
    email: 'company.admin@demo.controlnest.co.za',
    fullName: 'Seed Company Admin',
    role: ROLES.COMPANY_ADMIN,
    department: 'Administration',
  },
  {
    email: 'supervisor@demo.controlnest.co.za',
    fullName: 'Seed Supervisor',
    role: ROLES.SUPERVISOR,
    department: 'Quality',
  },
  {
    email: 'operator@demo.controlnest.co.za',
    fullName: 'Seed Operator',
    role: ROLES.OPERATOR,
    department: 'Production',
  },
]

const ACME_USERS = [
  {
    email: 'acme.admin@seed.controlnest.dev',
    fullName: 'Acme Company Admin',
    role: ROLES.COMPANY_ADMIN,
    department: 'Operations',
  },
  {
    email: 'acme.supervisor@seed.controlnest.dev',
    fullName: 'Acme Supervisor',
    role: ROLES.SUPERVISOR,
    department: 'QA',
  },
  {
    email: 'acme.operator@seed.controlnest.dev',
    fullName: 'Acme Operator',
    role: ROLES.OPERATOR,
    department: 'Line A',
  },
]

async function seedCompanyBundle({
  db,
  now,
  companyId,
  companyName,
  industry,
  usersSpec,
  templates,
  reports,
  voiceLogs,
  notifications,
  activityExtras,
}) {
  const profiles = []
  for (const u of usersSpec) {
    const rec = await ensureAuthUser(u.email, DEMO_PASSWORD, u.fullName)
    await setUserProfile(rec.uid, {
      uid: rec.uid,
      companyId,
      role: u.role,
      fullName: u.fullName,
      email: u.email,
      department: u.department,
      createdAt: now,
      seededAt: now,
    })
    profiles.push({ ...u, uid: rec.uid })
    console.log(`    ${u.role}: ${u.email}`)
  }

  const byRole = (r) => profiles.find((p) => p.role === r)
  const companyAdminUid = byRole(ROLES.COMPANY_ADMIN).uid
  const operatorUid = byRole(ROLES.OPERATOR).uid

  await db
    .collection(COLLECTIONS.COMPANIES)
    .doc(companyId)
    .set(
      {
        companyId,
        companyName,
        industry,
        subscriptionPlan: 'trial',
        createdAt: now,
        seededAt: now,
      },
      { merge: true },
    )

  for (const t of templates) {
    await db
      .collection(COLLECTIONS.TEMPLATES)
      .doc(t.id)
      .set(
        {
          companyId,
          name: t.name,
          storagePath: t.storagePath,
          storageUrl: '',
          mappings: t.mappings,
          sheetName: 'Sheet1',
          preview: firestorePreview(t.preview),
          validationRules: t.validationRules || {},
          createdAt: now,
          createdBy: companyAdminUid,
          seededAt: now,
        },
        { merge: true },
      )
    console.log(`  Template ${t.id}`)
  }

  for (const rep of reports) {
    await db
      .collection(COLLECTIONS.REPORTS)
      .doc(rep.id)
      .set(
        {
          companyId,
          operatorId: rep.operatorId || operatorUid,
          templateId: rep.templateId,
          reportId: rep.id,
          reportData: rep.reportData,
          status: rep.status,
          createdAt: rep.createdAt || now,
          updatedAt: rep.updatedAt || now,
          seededAt: now,
        },
        { merge: true },
      )
    console.log(`  Report ${rep.id} (${rep.status})`)
  }

  for (const v of voiceLogs) {
    await db
      .collection(COLLECTIONS.VOICE_LOGS)
      .doc(v.id)
      .set(
        {
          companyId,
          operatorId: v.operatorId || operatorUid,
          reportId: v.reportId,
          transcript: v.transcript,
          parsed: v.parsed,
          createdAt: v.createdAt || now,
        },
        { merge: true },
      )
  }

  for (const n of notifications) {
    await db
      .collection(COLLECTIONS.NOTIFICATIONS)
      .doc(n.id)
      .set(
        {
          companyId,
          type: n.type,
          severity: n.severity,
          message: n.message,
          reportId: n.reportId,
          operatorId: n.operatorId || operatorUid,
          createdAt: n.createdAt || now,
          read: n.read === true,
        },
        { merge: true },
      )
  }

  for (const a of activityExtras) {
    await db
      .collection(COLLECTIONS.ACTIVITY_LOGS)
      .doc(a.id)
      .set(
        {
          action: a.action,
          detail: a.detail,
          uid: a.uid || companyAdminUid,
          companyId,
          createdAt: a.createdAt || now,
        },
        { merge: true },
      )
  }

  return { profiles, companyAdminUid, operatorUid }
}

async function main() {
  const hasSa =
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT) ||
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_PATH) ||
    Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS)
  if (!hasSa) {
    console.error(
      'Missing credentials: set FIREBASE_SERVICE_ACCOUNT (JSON or path to .json), FIREBASE_SERVICE_ACCOUNT_PATH,',
    )
    console.error('or GOOGLE_APPLICATION_CREDENTIALS in server/.env')
    process.exit(1)
  }
  if (!parseServiceAccountCredentials()) {
    console.error(
      'Could not load service account: check FIREBASE_SERVICE_ACCOUNT / FIREBASE_SERVICE_ACCOUNT_PATH / GOOGLE_APPLICATION_CREDENTIALS points to a valid JSON key file.',
    )
    process.exit(1)
  }

  deriveBucketIfNeeded()
  if (!process.env.FIREBASE_STORAGE_BUCKET) {
    console.error(
      'Missing FIREBASE_STORAGE_BUCKET. Set it in server/.env (e.g. your-project-id.appspot.com).',
    )
    process.exit(1)
  }

  init()
  const db = admin.firestore()
  const now = admin.firestore.FieldValue.serverTimestamp()
  const ts = admin.firestore.Timestamp
  const daysAgo = (d) => ts.fromMillis(Date.now() - d * 86400000)

  console.log('ControlNest full seed (Auth + Database + Storage)…\n')
  console.log(`Storage bucket: ${process.env.FIREBASE_STORAGE_BUCKET}\n`)

  const bufDemoA = await buildInspectionWorkbook([
    ['pt1', 'sample1'],
    ['pt1', 'sample2'],
    ['pt2', 'sample1'],
  ])
  const pathDemoA = `companies/${DEMO_COMPANY_ID}/templates/seed-inspection.xlsx`
  await uploadTemplateXlsx(pathDemoA, bufDemoA)

  const bufDemoB = await buildInspectionWorkbook([
    ['dimA', 'sample1'],
    ['dimA', 'sample2'],
    ['dimB', 'sample1'],
  ])
  const pathDemoB = `companies/${DEMO_COMPANY_ID}/templates/seed-dimension-check.xlsx`
  await uploadTemplateXlsx(pathDemoB, bufDemoB)

  const bufAcme = await buildInspectionWorkbook([
    ['lineA_pt1', 'sample1'],
    ['lineA_pt1', 'sample2'],
  ])
  const pathAcme = `companies/${ACME_COMPANY_ID}/templates/seed-acme-line-a.xlsx`
  await uploadTemplateXlsx(pathAcme, bufAcme)

  const superRecord = await ensureAuthUser(SUPER_EMAIL, SUPER_PASSWORD, 'Platform Super Admin')
  await setUserProfile(superRecord.uid, {
    uid: superRecord.uid,
    companyId: null,
    role: ROLES.SUPER_ADMIN,
    fullName: 'Platform Super Admin',
    email: SUPER_EMAIL,
    department: 'Platform',
    createdAt: now,
    seededAt: now,
  })
  console.log(`Super admin: ${SUPER_EMAIL}`)

  const demoMappingsA = {
    pt1_sample1: 'C2',
    pt1_sample2: 'C3',
    pt2_sample1: 'C4',
  }
  const demoMappingsB = {
    dima_sample1: 'C2',
    dima_sample2: 'C3',
    dimb_sample1: 'C4',
  }
  const acmeMappings = {
    linea_pt1_sample1: 'C2',
    linea_pt1_sample2: 'C3',
  }

  console.log(`\nCompany: Demo Manufacturing (${DEMO_COMPANY_ID})`)
  const demoBundle = await seedCompanyBundle({
    db,
    now,
    companyId: DEMO_COMPANY_ID,
    companyName: 'Demo Manufacturing (Seed)',
    industry: 'Manufacturing',
    usersSpec: DEMO_USERS,
    templates: [
      {
        id: TEMPLATE_DEMO_A,
        name: 'Seed Inspection Template',
        storagePath: pathDemoA,
        mappings: demoMappingsA,
        preview: [
          ['Point', 'Sample', 'Value'],
          ['pt1', 'sample1', ''],
          ['pt1', 'sample2', ''],
        ],
        validationRules: {
          pt1_sample1: { min: 0, max: 100 },
          pt1_sample2: { min: 0, max: 100, target: 50, tolerance: 5 },
          pt2_sample1: { min: 0, max: 200 },
        },
      },
      {
        id: TEMPLATE_DEMO_B,
        name: 'Dimension check (seed)',
        storagePath: pathDemoB,
        mappings: demoMappingsB,
        preview: [
          ['Point', 'Sample', 'Value'],
          ['dimA', 'sample1', ''],
        ],
        validationRules: {
          dima_sample1: { min: 10, max: 90 },
          dima_sample2: { min: 10, max: 90 },
        },
      },
    ],
    reports: [
      {
        id: REPORT_DEMO_MAIN,
        templateId: TEMPLATE_DEMO_A,
        status: REPORT_STATUS.IN_PROGRESS,
        reportData: {
          cells: {
            C2: {
              value: 42.5,
              state: 'approved',
              measurementPoint: 'pt1',
              sample: 'sample1',
              updatedAt: new Date(Date.now() - 3600000).toISOString(),
              source: 'voice',
              rawTranscript: 'point one sample one forty two point five',
            },
            C3: {
              value: 88,
              state: 'invalid',
              measurementPoint: 'pt1',
              sample: 'sample2',
              updatedAt: new Date(Date.now() - 1800000).toISOString(),
              source: 'voice',
              rawTranscript: 'pt1 sample2 eighty eight',
            },
          },
          validationWarnings: [
            {
              code: 'OUT_OF_SPEC',
              message: 'Outside ±5 of target 50',
              cellRef: 'C3',
              at: new Date(Date.now() - 1800000).toISOString(),
            },
          ],
        },
        createdAt: daysAgo(3),
        updatedAt: daysAgo(0),
      },
      {
        id: REPORT_DEMO_DRAFT,
        templateId: TEMPLATE_DEMO_B,
        status: REPORT_STATUS.DRAFT,
        reportData: { cells: {}, validationWarnings: [] },
        createdAt: daysAgo(1),
        updatedAt: daysAgo(1),
      },
      {
        id: REPORT_DEMO_SUBMITTED,
        templateId: TEMPLATE_DEMO_A,
        status: REPORT_STATUS.SUBMITTED,
        reportData: {
          cells: {
            C2: {
              value: 12,
              state: 'approved',
              measurementPoint: 'pt1',
              sample: 'sample1',
              updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
              source: 'manual',
            },
            C3: {
              value: 49,
              state: 'approved',
              measurementPoint: 'pt1',
              sample: 'sample2',
              updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
              source: 'manual',
            },
            C4: {
              value: 100,
              state: 'approved',
              measurementPoint: 'pt2',
              sample: 'sample1',
              updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
              source: 'manual',
            },
          },
          validationWarnings: [],
        },
        createdAt: daysAgo(5),
        updatedAt: daysAgo(2),
      },
    ],
    voiceLogs: [
      {
        id: 'seed_voice_demo_1',
        reportId: REPORT_DEMO_MAIN,
        transcript: 'Point one sample one forty two point five',
        parsed: { measurementPoint: 'pt1', sample: 'sample1', value: 42.5 },
        createdAt: daysAgo(0),
      },
      {
        id: 'seed_voice_demo_2',
        reportId: REPORT_DEMO_MAIN,
        transcript: 'pt1 sample2 eighty eight',
        parsed: { measurementPoint: 'pt1', sample: 'sample2', value: 88 },
        createdAt: daysAgo(0),
      },
      {
        id: 'seed_voice_demo_3',
        reportId: REPORT_DEMO_SUBMITTED,
        transcript: 'Save all dimensions',
        parsed: { measurementPoint: 'pt1', sample: 'sample1', value: 12 },
        createdAt: daysAgo(4),
      },
    ],
    notifications: [
      {
        id: 'seed_notif_demo_1',
        type: 'validation_alert',
        severity: 'warning',
        message: 'Outside ±5 of target 50 @ C3',
        reportId: REPORT_DEMO_MAIN,
        read: false,
        createdAt: daysAgo(0),
      },
      {
        id: 'seed_notif_demo_2',
        type: 'validation_alert',
        severity: 'warning',
        message: 'Review deviation trend on line 2',
        reportId: REPORT_DEMO_MAIN,
        read: true,
        createdAt: daysAgo(1),
      },
    ],
    activityExtras: [
      {
        id: 'seed_activity_demo_login',
        action: 'login',
        detail: 'Seed operator session',
        createdAt: daysAgo(0),
      },
      {
        id: 'seed_activity_demo_report',
        action: 'report_opened',
        detail: `Opened ${REPORT_DEMO_MAIN}`,
        createdAt: daysAgo(0),
      },
    ],
  })

  const demoOperatorUid = demoBundle.profiles.find((p) => p.role === ROLES.OPERATOR).uid
  const demoSupervisorUid = demoBundle.profiles.find((p) => p.role === ROLES.SUPERVISOR).uid

  console.log(`\nCompany: Acme Precision Castings (${ACME_COMPANY_ID})`)
  await seedCompanyBundle({
    db,
    now,
    companyId: ACME_COMPANY_ID,
    companyName: 'Acme Precision Castings (Seed)',
    industry: 'Foundry',
    usersSpec: ACME_USERS,
    templates: [
      {
        id: TEMPLATE_ACME_A,
        name: 'Line A inspection',
        storagePath: pathAcme,
        mappings: acmeMappings,
        preview: [
          ['Point', 'Sample', 'Value'],
          ['lineA_pt1', 'sample1', ''],
        ],
        validationRules: {
          linea_pt1_sample1: { min: 0, max: 50 },
          linea_pt1_sample2: { min: 0, max: 50 },
        },
      },
    ],
    reports: [
      {
        id: REPORT_ACME_PROGRESS,
        templateId: TEMPLATE_ACME_A,
        status: REPORT_STATUS.IN_PROGRESS,
        reportData: {
          cells: {
            C2: {
              value: 25,
              state: 'approved',
              measurementPoint: 'lineA_pt1',
              sample: 'sample1',
              updatedAt: new Date().toISOString(),
              source: 'voice',
            },
          },
          validationWarnings: [],
        },
        createdAt: daysAgo(2),
        updatedAt: daysAgo(0),
      },
    ],
    voiceLogs: [
      {
        id: 'seed_voice_acme_1',
        reportId: REPORT_ACME_PROGRESS,
        transcript: 'line A point one sample one twenty five',
        parsed: { measurementPoint: 'lineA_pt1', sample: 'sample1', value: 25 },
        createdAt: daysAgo(1),
      },
    ],
    notifications: [],
    activityExtras: [
      {
        id: 'seed_activity_acme_shift',
        action: 'shift_start',
        detail: 'Morning shift kickoff',
        createdAt: daysAgo(1),
      },
    ],
  })

  const expiresOpen = ts.fromMillis(Date.now() + 7 * 86400000)
  const expiresSoon = ts.fromMillis(Date.now() + 86400000)

  await db
    .collection(COLLECTIONS.INVITES)
    .doc(INVITE_OPEN_TOKEN)
    .set(
      {
        token: INVITE_OPEN_TOKEN,
        companyId: DEMO_COMPANY_ID,
        email: 'pending.invite@demo.controlnest.co.za',
        role: ROLES.OPERATOR,
        department: 'Logistics',
        invitedBy: demoBundle.companyAdminUid,
        used: false,
        expiresAt: expiresOpen,
        createdAt: now,
      },
      { merge: true },
    )

  await db
    .collection(COLLECTIONS.INVITES)
    .doc(INVITE_USED_TOKEN)
    .set(
      {
        token: INVITE_USED_TOKEN,
        companyId: DEMO_COMPANY_ID,
        email: 'used.invite@demo.controlnest.co.za',
        role: ROLES.SUPERVISOR,
        department: 'Quality',
        invitedBy: demoBundle.companyAdminUid,
        used: true,
        usedAt: daysAgo(10),
        usedByUid: demoSupervisorUid,
        expiresAt: expiresSoon,
        createdAt: daysAgo(12),
      },
      { merge: true },
    )

  const analyticsWrites = []
  for (let i = 0; i < 20; i += 1) {
    analyticsWrites.push({
      id: `seed_analytics_ai_${i}`,
      data: {
        type: 'ai_parse',
        uid: demoOperatorUid,
        companyId: DEMO_COMPANY_ID,
        createdAt: daysAgo(Math.min(i % 7, 6)),
      },
    })
  }
  analyticsWrites.push({
    id: 'seed_analytics_ai_super',
    data: {
      type: 'ai_parse',
      uid: superRecord.uid,
      companyId: null,
      createdAt: daysAgo(1),
    },
  })
  for (const row of analyticsWrites) {
    await db.collection(COLLECTIONS.ANALYTICS).doc(row.id).set(row.data, { merge: true })
  }

  await db
    .collection(COLLECTIONS.ACTIVITY_LOGS)
    .doc('seed_activity_global_seed')
    .set(
      {
        action: 'database_seed',
        detail: `controlnest full seed (${new Date().toISOString()})`,
        uid: superRecord.uid,
        companyId: null,
        createdAt: new Date(),
      },
      { merge: true },
    )

  console.log('\n--- Invites (demo tenant) ---')
  console.log(`Open invite token (unused): ${INVITE_OPEN_TOKEN}`)
  console.log('  Link pattern: /register-invite?token=<token>')
  console.log(`Used invite token (for rules testing): ${INVITE_USED_TOKEN}`)

  console.log('\n--- Credentials (rotate in production) ---')
  console.log(`Super admin:  ${SUPER_EMAIL} / (SEED_SUPER_ADMIN_PASSWORD or default)`)
  console.log(`Demo password for all seeded tenant users: ${DEMO_PASSWORD}`)
  console.log('\nAdd to client/.env (comma-separated):')
  console.log(`VITE_SUPER_ADMIN_EMAILS=...,${SUPER_EMAIL}`)
  console.log('\nDone. Database should now list companies, users, templates, reports,')
  console.log('voiceLogs, notifications, activityLogs, analytics, invites, and Storage .xlsx files.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
