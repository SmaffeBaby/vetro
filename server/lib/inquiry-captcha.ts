import { randomBytes } from 'node:crypto'
import { create, CappedMap, randomInt } from 'altcha-lib/frameworks/h3'
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2'

// A single Nitro process handles both endpoints. Restarting it also expires outstanding challenges.
export const inquiryCaptcha = create({
  fieldName: 'captcha',
  deriveKey,
  hmacSignatureSecret: randomBytes(32).toString('hex'),
  hmacKeySignatureSecret: randomBytes(32).toString('hex'),
  store: new CappedMap<string, boolean>({ maxSize: 10_000 }),
  createChallengeParameters: () => ({
    algorithm: 'PBKDF2/SHA-256',
    cost: 5000,
    counter: randomInt(600, 1200),
    expiresAt: new Date(Date.now() + 5 * 60_000)
  })
})
