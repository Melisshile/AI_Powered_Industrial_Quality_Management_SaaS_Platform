import axios from 'axios'
import { auth } from './firebase'

/** Production: set VITE_API_BASE_URL to Cloud Run origin (e.g. https://controlnest-api-xxx.run.app). Dev: leave unset → Vite /api proxy. */
const apiOrigin = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')

const api = axios.create({
  baseURL: apiOrigin ? `${apiOrigin}/api` : '/api',
  timeout: 120000,
})

api.interceptors.request.use(async (config) => {
  const user = auth.currentUser
  if (user) {
    const token = await user.getIdToken()
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export async function parseVoiceTranscript(transcript) {
  const { data } = await api.post('/ai/parse-voice', { transcript })
  return data
}

export async function applyReportCell(reportId, payload) {
  const { data } = await api.post(`/reports/${reportId}/cell`, payload)
  return data
}

export async function exportReportExcel(reportId) {
  const res = await api.get(`/reports/${reportId}/export/excel`, {
    responseType: 'blob',
  })
  return res.data
}

export async function archiveReportExcel(reportId) {
  const { data } = await api.post(`/reports/${reportId}/archive-excel`)
  return data
}

export async function exportReportPdf(reportId) {
  const res = await api.get(`/reports/${reportId}/export/pdf`, {
    responseType: 'blob',
  })
  return res.data
}

function postTemplateFile(path, file) {
  const form = new FormData()
  form.append('file', file)
  return api.post(path, form)
}

export async function parseTemplateExcel(file) {
  const { data } = await postTemplateFile('/templates/parse', file)
  return data
}

export async function uploadTemplateExcel(file) {
  const { data } = await postTemplateFile('/templates/upload', file)
  return data
}

export async function fetchStorageDownloadUrl(storagePath) {
  const { data } = await api.get('/storage/url', { params: { path: storagePath } })
  return data?.url || ''
}

export async function getPlatformStats() {
  const { data } = await api.get('/admin/platform-stats')
  return data
}

export async function logActivity(entry) {
  try {
    await api.post('/activity', entry)
  } catch {
    /* non-blocking */
  }
}

export async function submitReport(reportId) {
  const { data } = await api.post(`/reports/${reportId}/submit`)
  return data
}

export async function reviewReport(reportId, decision, note = '') {
  const { data } = await api.post(`/reports/${reportId}/review`, { decision, note })
  return data
}

export async function reopenReport(reportId) {
  const { data } = await api.post(`/reports/${reportId}/reopen`)
  return data
}

export default api
