/** Public asset: place `logo.jpeg` in `/public`. */
export const LOGO_SRC = '/logo.jpeg'

const defaultFrame =
  'h-9 w-9 rounded-xl ring-1 ring-slate-200/90 dark:ring-slate-600'

/**
 * Square brand mark for headers, sidebars, and auth screens.
 * @param {string} [className] — Replaces default size/ring when you need a different treatment (e.g. white ring on dark CTA).
 */
export function BrandLogo({ className }) {
  const frame = className ?? defaultFrame
  return (
    <img
      src={LOGO_SRC}
      alt="ControlNest"
      className={`shrink-0 object-cover object-center ${frame}`}
    />
  )
}
