const variants = {
  primary:
    'bg-cn-blue text-white hover:bg-cn-navy shadow-sm dark:bg-cn-accent dark:text-cn-navy dark:hover:bg-sky-300',
  secondary:
    'bg-white text-cn-navy border border-slate-200 hover:border-cn-blue/40 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700',
  ghost: 'text-cn-blue hover:bg-cn-blue/10 dark:text-cn-accent dark:hover:bg-white/5',
  danger: 'bg-red-600 text-white hover:bg-red-700',
}

export function Button({
  children,
  className = '',
  variant = 'primary',
  type = 'button',
  disabled,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none ${variants[variant] || variants.primary} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
