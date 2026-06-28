import { Link } from 'react-router-dom'
import { BrandLogo } from './BrandLogo'

export function AuthBrandHeader() {
  return (
    <div className="mb-8 flex flex-col items-center text-center">
      <Link to="/" className="flex flex-col items-center gap-3 transition hover:opacity-90">
        <BrandLogo className="h-14 w-14 rounded-2xl shadow-sm ring-1 ring-slate-200/90 dark:ring-slate-600" />
        <span className="text-lg font-bold tracking-tight text-cn-navy dark:text-white">
          ControlNest
        </span>
      </Link>
    </div>
  )
}
