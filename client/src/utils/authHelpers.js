/**
 * Parses comma-separated super-admin emails from env (Vite injects string).
 */
export function parseSuperAdminEmailList(raw) {
  const s = raw || ''
  return s
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)
}

export function isEmailInSuperAdminList(email, list) {
  if (!email || !list?.length) return false
  return list.includes(String(email).trim().toLowerCase())
}
