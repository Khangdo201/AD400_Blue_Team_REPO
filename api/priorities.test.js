import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import pg from 'pg'
import { createTokenVerifier } from './auth.js'
import { createOffersHandler } from './offers.js'

const weights = {
  salary: 25.5,
  bonus: 10,
  equity: 10,
  benefits: 15,
  workLifeBalance: 15,
  culture: 10,
  careerGrowth: 14.5,
}

function request(method, token, body) {
  return new Request('https://api.example.com/priorities', {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

test('priority validation rejects invalid weights, factors, and client-supplied owners', async () => {
  let queries = 0
  const handle = createOffersHandler({
    query: () => { queries++; throw new Error('must not query') },
    verifyToken: async () => 'user-a',
    allowedOrigins: new Set(['http://localhost:5173']),
  })
  for (const body of [
    { weights: { ...weights, salary: 25 }, topPriorities: [] },
    { weights: { ...weights, salary: -1 }, topPriorities: [] },
    { weights: { ...weights, salary: 25.501 }, topPriorities: [] },
    { weights: { ...weights, other: 0 }, topPriorities: [] },
    { weights, topPriorities: ['salary', 'salary'] },
    { weights, topPriorities: ['salary', 'unknown'] },
    { weights, topPriorities: ['salary', 'bonus', 'equity', 'culture'] },
    { weights, topPriorities: [], userId: 'user-b' },
  ]) {
    assert.equal((await handle(request('PUT', 'token', body))).status, 400)
  }
  assert.equal(queries, 0)
  const preflight = await handle(new Request('https://api.example.com/priorities', {
    method: 'OPTIONS', headers: { origin: 'http://localhost:5173' },
  }))
  assert.match(preflight.headers.get('access-control-allow-methods'), /\bPUT\b/)
  assert.equal((await handle(request('POST', 'token', {}))).status, 405)
  assert.equal((await handle(new Request('https://api.example.com/priorities'))).status, 401)
})

test('priority API persists and isolates two authenticated users', {
  skip: !process.env.PRIORITIES_TEST_DATABASE_URL && 'Set PRIORITIES_TEST_DATABASE_URL to an isolated migrated test database',
}, async () => {
  const client = new pg.Client({ connectionString: process.env.PRIORITIES_TEST_DATABASE_URL })
  await client.connect()
  try {
    await client.query('BEGIN')
    const issuer = 'https://auth.example.com'
    const { publicKey, privateKey } = await generateKeyPair('EdDSA')
    const jwk = { ...await exportJWK(publicKey), kid: 'test' }
    const verifyToken = createTokenVerifier(createLocalJWKSet({ keys: [jwk] }), issuer)
    const token = (userId) => new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test' })
      .setIssuer(issuer).setAudience(issuer).setSubject(userId).setExpirationTime('15m')
      .sign(privateKey)
    const userA = await token(`priority-test-${randomUUID()}`)
    const userB = await token(`priority-test-${randomUUID()}`)
    const handle = createOffersHandler({
      query: (sql, params) => client.query(sql, params),
      verifyToken,
      allowedOrigins: new Set(),
    })

    assert.equal((await handle(request('GET', userA))).status, 404)
    const body = { weights, topPriorities: ['workLifeBalance', 'salary'] }
    const saved = await handle(request('PUT', userA, body))
    assert.equal(saved.status, 200)
    const savedData = await saved.json()
    assert.deepEqual(savedData.weights, weights)
    assert.deepEqual(savedData.topPriorities, body.topPriorities)
    assert.ok(savedData.createdAt)
    assert.ok(savedData.updatedAt)
    assert.equal((await handle(request('GET', userB))).status, 404)

    const otherWeights = { ...weights, salary: 20, bonus: 15.5 }
    assert.equal((await handle(request('PUT', userB, { weights: otherWeights, topPriorities: [] }))).status, 200)
    assert.deepEqual((await (await handle(request('GET', userA))).json()).weights, weights)
    const updated = await handle(request('PUT', userA, { weights: otherWeights, topPriorities: ['culture'] }))
    assert.equal(updated.status, 200)
    assert.deepEqual((await updated.json()).topPriorities, ['culture'])
    assert.deepEqual((await (await handle(request('GET', userB))).json()).topPriorities, [])
    assert.equal((await handle(request('PUT', userB, { weights, topPriorities: [], userId: 'other' }))).status, 400)
  } finally {
    await client.query('ROLLBACK')
    await client.end()
  }
})
