import { BrandLogo } from './BrandLogo'

/**
 * Tenant branding mark — company logo when available, else ControlNest default.
 */
export function CompanyBranding({ profile, logoUrl, size = 'md', showName = false, className = '' }) {
  const name = profile?.companyName || ''
  const frame =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg ring-1 ring-slate-200/90 dark:ring-slate-600'
      : 'h-9 w-9 rounded-xl ring-1 ring-slate-200/90 dark:ring-slate-600'

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={name || 'Company logo'}
          className={`shrink-0 object-contain bg-white ${frame}`}
        />
      ) : (
        <BrandLogo className={frame} />
      )}
      {showName && name && (
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-cn-navy dark:text-white">{name}</p>
          {profile?.tagline && (
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{profile.tagline}</p>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Mock report header preview for company settings.
 */
export function BrandingReportPreview({ profile, logoUrl }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
        Report header preview
      </p>
      <div className="flex items-start gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <CompanyBranding profile={profile} logoUrl={logoUrl} size="sm" />
        <div className="min-w-0 flex-1 text-xs text-slate-600 dark:text-slate-400">
          <p className="text-sm font-semibold text-cn-navy dark:text-white">
            {profile?.companyName || 'Company name'}
          </p>
          {profile?.address && <p>{profile.address}</p>}
          <p>
            {[profile?.phone, profile?.email].filter(Boolean).join(' · ') || 'Contact details'}
          </p>
          {profile?.registrationNumber && (
            <p className="text-slate-500">Reg: {profile.registrationNumber}</p>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Matching labels in Excel templates are filled automatically on template save and export.
      </p>
    </div>
  )
}
