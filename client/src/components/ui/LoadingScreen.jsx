export function LoadingScreen({ message = 'Loading…' }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-400">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-cn-blue border-t-transparent dark:border-cn-accent" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  )
}
