/** Platform roles — keep in sync with server middleware */
export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  COMPANY_ADMIN: 'company_admin',
  SUPERVISOR: 'supervisor',
  OPERATOR: 'operator',
}

export const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.COMPANY_ADMIN]: 'Company Admin',
  [ROLES.SUPERVISOR]: 'Supervisor',
  [ROLES.OPERATOR]: 'Operator',
}

export const COLLECTIONS = {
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

export const REPORT_STATUS = {
  DRAFT: 'draft',
  IN_PROGRESS: 'in_progress',
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  REJECTED: 'rejected',
}

export const REPORT_STATUS_LABELS = {
  [REPORT_STATUS.DRAFT]: 'Draft',
  [REPORT_STATUS.IN_PROGRESS]: 'In progress',
  [REPORT_STATUS.SUBMITTED]: 'Submitted',
  [REPORT_STATUS.APPROVED]: 'Approved',
  [REPORT_STATUS.REJECTED]: 'Rejected',
}

export const NOTIFICATION_TYPES = {
  VALIDATION_ALERT: 'validation_alert',
  REPORT_SUBMITTED: 'report_submitted',
  REPORT_APPROVED: 'report_approved',
  REPORT_REJECTED: 'report_rejected',
}
