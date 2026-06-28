import { describe, expect, it } from 'vitest'
import { ROLES } from './constants'

describe('ROLES', () => {
  it('uses stable string slugs expected by Database rules and API', () => {
    expect(ROLES.SUPER_ADMIN).toBe('super_admin')
    expect(ROLES.COMPANY_ADMIN).toBe('company_admin')
    expect(ROLES.SUPERVISOR).toBe('supervisor')
    expect(ROLES.OPERATOR).toBe('operator')
  })
})
