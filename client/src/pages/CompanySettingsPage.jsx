import { useEffect, useRef, useState } from 'react'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { ref, uploadBytes } from 'firebase/storage'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { db, storage } from '../services/firebase'
import { fetchStorageDownloadUrl } from '../services/api'
import { resolveStorageUrl } from '../services/storageUrl'
import { COLLECTIONS, ROLES } from '../utils/constants'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { BrandingReportPreview } from '../components/CompanyBranding'
import { Navigate } from 'react-router-dom'

const AUTO_FILL_HINTS = [
  'Company Name / {{companyName}}',
  'Address / {{address}}',
  'Phone / {{phone}}',
  'Email / {{email}}',
  'Website / {{website}}',
  'Registration No / {{registrationNumber}}',
  'Tax ID / {{taxId}}',
  'Contact Person / {{contactPerson}}',
]

const LOGO_MAX_BYTES = 2 * 1024 * 1024

function isValidHttpUrl(value) {
  try {
    const u = new URL(value)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

export function CompanySettingsPage() {
  const { role, companyId } = useAuth()
  const fileRef = useRef(null)
  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [plan, setPlan] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [taxId, setTaxId] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [tagline, setTagline] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [logoUrlInput, setLogoUrlInput] = useState('')
  const [logoStoragePath, setLogoStoragePath] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!companyId) {
        setLoading(false)
        return
      }
      const snap = await getDoc(doc(db, COLLECTIONS.COMPANIES, companyId))
      if (cancelled) return
      if (snap.exists()) {
        const d = snap.data()
        setName(d.companyName || '')
        setIndustry(d.industry || '')
        setPlan(d.subscriptionPlan || '')
        setAddress(d.address || '')
        setPhone(d.phone || '')
        setEmail(d.email || '')
        setWebsite(d.website || '')
        setRegistrationNumber(d.registrationNumber || '')
        setTaxId(d.taxId || '')
        setContactPerson(d.contactPerson || '')
        setTagline(d.tagline || '')
        setLogoUrlInput(d.logoUrl || '')
        setLogoStoragePath(d.logoStoragePath || '')
        if (d.logoStoragePath) {
          resolveStorageUrl(d.logoStoragePath, d.logoUrl || '')
            .then(setLogoUrl)
            .catch(() => setLogoUrl(d.logoUrl || ''))
        } else {
          setLogoUrl(d.logoUrl || '')
        }
      }
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [companyId])

  if (role !== ROLES.COMPANY_ADMIN) {
    return <Navigate to="/dashboard" replace />
  }

  async function saveProfile() {
    if (!companyId) return
    setBusy(true)
    try {
      await updateDoc(doc(db, COLLECTIONS.COMPANIES, companyId), {
        companyName: name,
        industry,
        subscriptionPlan: plan || 'trial',
        address,
        phone,
        email,
        website,
        registrationNumber,
        taxId,
        contactPerson,
        tagline,
        logoUrl,
        logoStoragePath: logoStoragePath || null,
      })
      toast.success('Company profile updated')
    } catch (e) {
      toast.error(e?.message || 'Update failed')
    } finally {
      setBusy(false)
    }
  }

  async function uploadLogoFile(file) {
    if (!companyId || !file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Logo must be an image (PNG, JPG, WebP, etc.)')
      return
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast.error('Logo must be under 2 MB')
      return
    }
    setBusy(true)
    try {
      const ext = file.name.split('.').pop() || 'png'
      const path = `companies/${companyId}/branding/logo.${ext.replace(/[^\w]/g, '')}`
      const storageRef = ref(storage, path)
      await uploadBytes(storageRef, file, { contentType: file.type })
      let url = ''
      try {
        url = await fetchStorageDownloadUrl(path)
      } catch {
        url = await resolveStorageUrl(path)
      }
      setLogoUrl(url)
      setLogoUrlInput(url)
      setLogoStoragePath(path)
      await updateDoc(doc(db, COLLECTIONS.COMPANIES, companyId), {
        logoUrl: url,
        logoStoragePath: path,
      })
      toast.success('Logo uploaded')
    } catch (e) {
      toast.error(e?.message || 'Logo upload failed')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function applyLogoUrl() {
    const trimmed = logoUrlInput.trim()
    if (!trimmed) {
      toast.error('Enter a logo URL')
      return
    }
    if (!isValidHttpUrl(trimmed)) {
      toast.error('Enter a valid http(s) URL')
      return
    }
    if (!companyId) return
    setBusy(true)
    try {
      setLogoUrl(trimmed)
      setLogoStoragePath('')
      await updateDoc(doc(db, COLLECTIONS.COMPANIES, companyId), {
        logoUrl: trimmed,
        logoStoragePath: null,
      })
      toast.success('Logo URL saved')
    } catch (e) {
      toast.error(e?.message || 'Could not save logo URL')
    } finally {
      setBusy(false)
    }
  }

  async function clearLogo() {
    if (!companyId) return
    setBusy(true)
    try {
      setLogoUrl('')
      setLogoUrlInput('')
      setLogoStoragePath('')
      await updateDoc(doc(db, COLLECTIONS.COMPANIES, companyId), {
        logoUrl: null,
        logoStoragePath: null,
      })
      toast.success('Logo removed')
    } catch (e) {
      toast.error(e?.message || 'Could not remove logo')
    } finally {
      setBusy(false)
    }
  }

  const previewProfile = {
    companyName: name,
    address,
    phone,
    email,
    website,
    registrationNumber,
    tagline,
    contactPerson,
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-cn-navy dark:text-white">Company settings</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Profile details are stamped into inspection templates and exported reports when matching
          labels or placeholders are found in the workbook.
        </p>
      </div>

      <Card title="Logo" subtitle="Upload from device or paste an image URL">
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <div className="flex h-24 w-40 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-900">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Company logo"
                className="max-h-20 max-w-36 object-contain"
                onError={() => {
                  if (logoStoragePath) {
                    resolveStorageUrl(logoStoragePath)
                      .then(setLogoUrl)
                      .catch(() => setLogoUrl(''))
                  }
                }}
              />
            ) : (
              <span className="text-xs text-slate-400">No logo</span>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Upload from device
              </span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(e) => uploadLogoFile(e.target.files?.[0])}
                className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-cn-navy file:px-3 file:py-2 file:text-white dark:text-slate-300"
              />
            </label>
            <Input
              label="Or paste image URL"
              value={logoUrlInput}
              onChange={(e) => setLogoUrlInput(e.target.value)}
              placeholder="https://example.com/logo.png"
            />
            <Button type="button" variant="secondary" onClick={applyLogoUrl} disabled={busy}>
              Save logo URL
            </Button>
            {logoUrl && (
              <Button type="button" variant="ghost" onClick={clearLogo} disabled={busy}>
                Remove logo
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Auto-fill labels" subtitle="Use these in Excel templates (label or placeholder)">
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            {AUTO_FILL_HINTS.map((hint) => (
              <li key={hint} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-cn-blue" />
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                  {hint}
                </code>
              </li>
            ))}
          </ul>
        </Card>
        <BrandingReportPreview profile={previewProfile} logoUrl={logoUrl} />
      </div>

      <Card title="Profile" subtitle={loading ? 'Loading…' : `Tenant ${companyId}`}>
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Company name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Quality you can trust" />
          <Input label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
          <Input
            label="Subscription plan"
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            placeholder="trial / professional / enterprise"
          />
          <Input label="Contact person" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
          <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Website" value={website} onChange={(e) => setWebsite(e.target.value)} />
          <Input
            label="Registration number"
            value={registrationNumber}
            onChange={(e) => setRegistrationNumber(e.target.value)}
          />
          <Input label="Tax / VAT ID" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
          <div className="md:col-span-2">
            <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
        </div>
        <Button className="mt-6" onClick={saveProfile} disabled={busy || loading}>
          {busy ? 'Saving…' : 'Save changes'}
        </Button>
      </Card>
    </div>
  )
}
