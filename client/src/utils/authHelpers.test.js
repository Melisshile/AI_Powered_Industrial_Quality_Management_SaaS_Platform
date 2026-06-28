import { describe, expect, it } from 'vitest'
import { isEmailInSuperAdminList, parseSuperAdminEmailList } from './authHelpers'

describe('parseSuperAdminEmailList', () => {
  it('returns empty array for undefined / empty', () => {
    expect(parseSuperAdminEmailList(undefined)).toEqual([])
    expect(parseSuperAdminEmailList('')).toEqual([])
  })

  it('splits on comma, trims, lowercases, drops empties', () => {
    expect(parseSuperAdminEmailList(' A@X.com , , B@Y.COM ')).toEqual(['a@x.com', 'b@y.com'])
  })
})

describe('isEmailInSuperAdminList', () => {
  const list = ['admin@test.com']

  it('is false for empty email or empty list', () => {
    expect(isEmailInSuperAdminList('', list)).toBe(false)
    expect(isEmailInSuperAdminList('a@b.com', [])).toBe(false)
    expect(isEmailInSuperAdminList('a@b.com', null)).toBe(false)
  })

  it('matches case-insensitively with trim', () => {
    expect(isEmailInSuperAdminList('  Admin@Test.COM  ', list)).toBe(true)
  })

  it('rejects non-members', () => {
    expect(isEmailInSuperAdminList('other@test.com', list)).toBe(false)
  })

  it('handles plus-addressing and subdomains distinctly', () => {
    expect(isEmailInSuperAdminList('admin+tag@test.com', ['admin@test.com'])).toBe(false)
    expect(isEmailInSuperAdminList('a@sub.test.com', ['a@test.com'])).toBe(false)
  })
})

describe('parseSuperAdminEmailList edge cases', () => {
  it('filters whitespace-only entries', () => {
    expect(parseSuperAdminEmailList('  ,  ,a@b.co ,')).toEqual(['a@b.co'])
  })

  it('preserves valid plus-address emails as distinct entries', () => {
    expect(parseSuperAdminEmailList('a+b@corp.com')).toEqual(['a+b@corp.com'])
  })
})
