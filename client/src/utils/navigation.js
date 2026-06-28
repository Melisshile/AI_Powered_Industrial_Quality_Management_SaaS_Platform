import {
  LayoutDashboard,
  Mic,
  FileSpreadsheet,
  BarChart3,
  Users,
  Settings,
  Shield,
  Upload,
  Bell,
} from 'lucide-react'
import { ROLES } from './constants'

const all = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: Object.values(ROLES) },
  { to: '/super-admin', label: 'Platform', icon: Shield, roles: [ROLES.SUPER_ADMIN] },
  { to: '/templates', label: 'Templates', icon: Upload, roles: [ROLES.COMPANY_ADMIN] },
  { to: '/voice', label: 'Voice reporting', icon: Mic, roles: [ROLES.COMPANY_ADMIN, ROLES.SUPERVISOR, ROLES.OPERATOR] },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet, roles: [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.SUPERVISOR, ROLES.OPERATOR] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: [ROLES.COMPANY_ADMIN, ROLES.SUPERVISOR, ROLES.OPERATOR] },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, roles: [ROLES.COMPANY_ADMIN, ROLES.SUPERVISOR] },
  { to: '/users', label: 'Users', icon: Users, roles: [ROLES.COMPANY_ADMIN] },
  { to: '/settings', label: 'Company', icon: Settings, roles: [ROLES.COMPANY_ADMIN] },
]

export function getNavItems(role) {
  if (!role) return []
  if (role === ROLES.SUPER_ADMIN) {
    return all.filter((item) => ['/dashboard', '/super-admin', '/reports'].includes(item.to))
  }
  return all.filter((item) => item.roles.includes(role))
}
