import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from './password'

describe('password hashing', () => {
  it('produces a salted scrypt digest that verifies the correct password', async () => {
    const hash = await hashPassword('correct horse battery staple')
    expect(hash.startsWith('scrypt$16384$8$1$')).toBe(true)
    expect(hash).not.toContain('correct horse battery staple')
    expect(await verifyPassword('correct horse battery staple', hash)).toBe(true)
    expect(await verifyPassword('wrong password', hash)).toBe(false)
  })

  it('uses a different salt for every hash', async () => {
    const a = await hashPassword('same-password-123')
    const b = await hashPassword('same-password-123')
    expect(a).not.toBe(b)
    expect(await verifyPassword('same-password-123', a)).toBe(true)
    expect(await verifyPassword('same-password-123', b)).toBe(true)
  })

  it('rejects malformed hashes instead of throwing', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false)
    expect(await verifyPassword('anything', 'scrypt$16384$8$1$abc')).toBe(false)
    expect(await verifyPassword('anything', 'scrypt$999999999$8$1$YQ$Yg')).toBe(false)
  })
})
