import { useLocation, Navigate } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import { auth } from '../services/firebase'
import { useAuth } from '../context/AuthContext'
import { LoadingScreen } from './ui/LoadingScreen'
import { BrandLogo } from './BrandLogo'
import { Card } from './ui/Card'
import { Button } from './ui/Button'

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, user, profile } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  /**
   * Auth user without Database profile (misconfigured account or partial failure).
   * Do not sign out from global auth listener — that would race company registration
   * between createUser and batched setDoc.
   */
  if (user && !profile) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-6 p-6">
        <BrandLogo className="h-12 w-12 rounded-2xl shadow-md ring-1 ring-slate-200/90 dark:ring-slate-600" />
        <Card
          title="Account not fully provisioned"
          subtitle="You are signed in, but no ControlNest user profile was found in Database."
        >
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sign out and try again, or contact your administrator if this persists.
          </p>
          <Button
            className="mt-4 w-full"
            variant="secondary"
            type="button"
            onClick={() => signOut(auth)}
          >
            Sign out
          </Button>
        </Card>
      </div>
    )
  }

  return children
}

/** Restrict routes to specific roles (platform RBAC). */
export function RoleRoute({ allow, children }) {
  const { role, loading } = useAuth()

  if (loading) return <LoadingScreen />
  if (!role || !allow.includes(role)) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
