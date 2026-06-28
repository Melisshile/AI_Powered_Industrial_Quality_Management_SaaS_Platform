import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../services/firebase'
import { resolveStorageUrl } from '../services/storageUrl'
import { COLLECTIONS } from '../utils/constants'

/**
 * Realtime company profile for branding (logo, name, contact fields).
 */
export function useCompanyProfile(companyId) {
  const [profile, setProfile] = useState(null)
  const [logoUrl, setLogoUrl] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!companyId) {
      setProfile(null)
      setLogoUrl('')
      setLoading(false)
      return undefined
    }
    setLoading(true)
    const ref = doc(db, COLLECTIONS.COMPANIES, companyId)
    const unsub = onSnapshot(
      ref,
      async (snap) => {
        if (!snap.exists()) {
          setProfile(null)
          setLogoUrl('')
          setLoading(false)
          return
        }
        const data = snap.data()
        setProfile(data)
        if (data.logoStoragePath) {
          try {
            const url = await resolveStorageUrl(data.logoStoragePath, data.logoUrl || '')
            setLogoUrl(url)
          } catch {
            setLogoUrl(data.logoUrl || '')
          }
        } else {
          setLogoUrl(data.logoUrl || '')
        }
        setLoading(false)
      },
      () => {
        setProfile(null)
        setLoading(false)
      },
    )
    return unsub
  }, [companyId])

  return { profile, logoUrl, loading }
}
