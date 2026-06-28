import { Link, Outlet } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { Button } from '../components/ui/Button'
import { BrandLogo } from '../components/BrandLogo'

export function PublicLayout() {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <BrandLogo />
            <span className="text-lg font-bold tracking-tight text-cn-navy dark:text-white">
              ControlNest
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <a href="#features" className="hover:text-cn-blue dark:hover:text-cn-accent">
              Features
            </a>
            <a href="#pricing" className="hover:text-cn-blue dark:hover:text-cn-accent">
              Pricing
            </a>
            <a href="#testimonials" className="hover:text-cn-blue dark:hover:text-cn-accent">
              Customers
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <Link to="/login">
              <Button variant="ghost" className="!px-3">
                Sign in
              </Button>
            </Link>
            <Link to="/register">
              <Button className="!px-4">Get started</Button>
            </Link>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
        © {new Date().getFullYear()} ControlNest. Industrial quality intelligence.
      </footer>
    </div>
  )
}
