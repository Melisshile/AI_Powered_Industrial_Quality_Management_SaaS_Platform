export function Input({ label, error, className = '', id, ...rest }) {
  const inputId = id || (label ? label.replace(/\s+/g, '-').toLowerCase() : undefined)
  return (
    <label className="block w-full">
      {label && (
        <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
      <input
        id={inputId}
        className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none ring-cn-blue/30 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${error ? 'border-red-500' : ''} ${className}`}
        {...rest}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </label>
  )
}

export function TextArea({ label, error, className = '', ...rest }) {
  return (
    <label className="block w-full">
      {label && (
        <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
      <textarea
        className={`min-h-[120px] w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none ring-cn-blue/30 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${error ? 'border-red-500' : ''} ${className}`}
        {...rest}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </label>
  )
}
