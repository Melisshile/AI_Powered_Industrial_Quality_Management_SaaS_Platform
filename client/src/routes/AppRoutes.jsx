import { Routes, Route, Navigate } from 'react-router-dom'
import { PublicLayout } from '../layouts/PublicLayout'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { ProtectedRoute, RoleRoute } from '../components/ProtectedRoute'
import { LandingPage } from '../pages/LandingPage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { RegisterInvitePage } from '../pages/RegisterInvitePage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { DashboardPage } from '../pages/DashboardPage'
import { SuperAdminPage } from '../pages/SuperAdminPage'
import { TemplateUploadPage } from '../pages/TemplateUploadPage'
import { VoiceReportingPage } from '../pages/VoiceReportingPage'
import { ReportsPage } from '../pages/ReportsPage'
import { AnalyticsPage } from '../pages/AnalyticsPage'
import { UserManagementPage } from '../pages/UserManagementPage'
import { CompanySettingsPage } from '../pages/CompanySettingsPage'
import { NotificationsPage } from '../pages/NotificationsPage'
import { ROLES } from '../utils/constants'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/register-invite" element={<RegisterInvitePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/templates" element={<TemplateUploadPage />} />
        <Route path="/voice" element={<VoiceReportingPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/users" element={<UserManagementPage />} />
        <Route path="/settings" element={<CompanySettingsPage />} />
        <Route
          path="/super-admin"
          element={
            <RoleRoute allow={[ROLES.SUPER_ADMIN]}>
              <SuperAdminPage />
            </RoleRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
