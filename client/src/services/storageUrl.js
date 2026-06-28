import { ref, getDownloadURL } from 'firebase/storage'
import { storage } from './firebase'
import api from './api'

/**
 * Resolves a readable URL for a Storage object path.
 * Uses API signed URLs first (works for all tenant roles, including operators).
 */
export async function resolveStorageUrl(storagePath, existingUrl = '') {
  const path = (storagePath || '').trim()
  const cached = (existingUrl || '').trim()

  if (!path) {
    return cached
  }

  if (cached && !cached.includes('firebasestorage.googleapis.com')) {
    return cached
  }

  try {
    const { data } = await api.get('/storage/url', { params: { path } })
    if (data?.url) return data.url
  } catch {
    /* try client SDK below */
  }

  try {
    return await getDownloadURL(ref(storage, path))
  } catch {
    return cached
  }
}
