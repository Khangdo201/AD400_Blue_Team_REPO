import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import pg from 'pg'
import { createTokenVerifier } from './auth.js'
import { createOffersHandler } from './offers.js'

const firstId = 'a4d074b3-2b64-4b79-9f4f-0df96f98634a'
const secondId = 'c4d074b3-2b64-4b79-9f4f-0df96f98634a'

function request(path, method = 'GET', user = 'user-a', body) {
  return new Request(`https://api.example.com${path}`, {
    method,
    headers: { authorization: `Bearer ${user}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

test('comparison validates two distinct IDs, preserves order, and scopes the query', async () => {
  const calls = []
  const handle = createOffersHandler({
    query: async (sql, params) => {
      calls.push({ sql, params })
      return { rows: [{ id: secondId }, { id: firstId }] }
    },
    verifyToken: async (token) => token,
    allowedOrigins: new Set(),
  })
  const path = `/comparisons?offerId=${firstId}&offerId=${secondId}`
  assert.deepEqual(await (await handle(request(path))).json(), { offers: [{ id: firstId }, { id: secondId }] })
  assert.deepEqual(calls[0].params, ['user-a', [firstId, secondId]])
  assert.match(calls[0].sql, /user_id = \$1/)
  for (const invalid of [
    `/comparisons?offerId=${firstId}`,
    `/comparisons?offerId=${firstId}&offerId=${firstId}`,
    `/comparisons?offerId=${firstId}&offerId=invalid`,
    `${path}&offerId=${firstId}`,
  ]) {
    assert.equal((await handle(request(invalid))).status, 400)
  }
  assert.equal((await handle(request(path, 'POST'))).status, 405)
  assert.equal((await handle(new Request(`https://api.example.com${path}`))).status, 401)
  assert.equal(calls.length, 1)
})

test('new offer fields reject invalid values without querying', async () => {
  const handle = createOffersHandler({
    query: () => { throw new Error('must not query') },
    verifyToken: async () => 'user-a',
    allowedOrigins: new Set(),
  })
  for (const invalid of [
    { annualBonus: -1 }, { annualBonusPercent: 100000 }, { equityQuantity: 1.5 },
    { ptoUnlimited: 'true' }, { ptoUnlimited: true, ptoDays: 5 },
  ]) {
    assert.equal((await handle(request(`/offers/${firstId}`, 'PATCH', 'user-a', invalid))).status, 400)
  }
})

test('comparison details migrate, round-trip, and remain isolated by user', {
  skip: !process.env.COMPARISON_TEST_DATABASE_URL && 'Set COMPARISON_TEST_DATABASE_URL to an isolated database with migrations 0001 and 0002, but not 0003',
}, async () => {
  const client = new pg.Client({ connectionString: process.env.COMPARISON_TEST_DATABASE_URL })
  await client.connect()
  try {
    await client.query('BEGIN')
    const userAId = `comparison-test-${randomUUID()}`
    const userBId = `comparison-test-${randomUUID()}`
    const issuer = 'https://auth.example.com'
    const { publicKey, privateKey } = await generateKeyPair('EdDSA')
    const jwk = { ...await exportJWK(publicKey), kid: 'test' }
    const verifyToken = createTokenVerifier(createLocalJWKSet({ keys: [jwk] }), issuer)
    const token = (userId) => new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test' })
      .setIssuer(issuer).setAudience(issuer).setSubject(userId).setExpirationTime('15m')
      .sign(privateKey)
    const userA = await token(userAId)
    const userB = await token(userBId)
    const legacy = await client.query(
      'INSERT INTO public.offers (user_id, company_name, job_title, salary, pto_days) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [userAId, 'Legacy', 'Engineer', 100000, 20],
    )
    await client.query(await readFile(new URL('../db/migrations/0003_add_offer_comparison_details.sql', import.meta.url), 'utf8'))
    const handle = createOffersHandler({
      query: (sql, params) => client.query(sql, params),
      verifyToken,
      allowedOrigins: new Set(),
    })
    const details = {
      companyName: 'New', jobTitle: 'Engineer', salary: 130000,
      annualBonus: 10000, annualBonusPercent: 12.5, annualBonusDetails: 'Performance dependent',
      equityType: 'RSU', equityQuantity: 1000, equityGrantValue: 50000,
      equityVestingMonths: 48, equityCliffMonths: 12, equityDetails: 'Quarterly vesting',
      ptoUnlimited: true, ptoDetails: 'Manager approval required',
      employerMatch: 6, employerMatchDetails: '50% of contributions up to 6%',
      healthcareDetails: 'Medical and dental',
      workArrangement: 'Hybrid', workArrangementDetails: 'Two days in office',
      workLifeBalanceDetails: 'Flexible hours',
    }
    const created = await handle(request('/offers', 'POST', userA, details))
    assert.equal(created.status, 201)
    const offer = await created.json()
    for (const [key, value] of Object.entries(details)) assert.deepEqual(offer[key], value)
    assert.equal(offer.ptoDays, null)
    const path = `/comparisons?offerId=${offer.id}&offerId=${legacy.rows[0].id}`
    const comparison = await handle(request(path, 'GET', userA))
    assert.equal(comparison.status, 200)
    const { offers } = await comparison.json()
    assert.equal(offers[0].id, offer.id)
    assert.equal(offers[1].ptoDays, 20)
    assert.equal(offers[1].ptoUnlimited, null)
    assert.equal(offers[1].annualBonus, null)
    assert.equal((await handle(request(path, 'GET', userB))).status, 404)
    const other = await handle(request('/offers', 'POST', userB, { companyName: 'Other', jobTitle: 'Engineer', salary: 90000 }))
    const otherOffer = await other.json()
    assert.equal((await handle(request(`/comparisons?offerId=${offer.id}&offerId=${otherOffer.id}`, 'GET', userA))).status, 404)
    assert.equal((await handle(request(`/offers/${offer.id}`, 'PATCH', userB, { annualBonus: 3 }))).status, 404)
    await client.query('SAVEPOINT invalid_pto')
    assert.equal((await handle(request(`/offers/${offer.id}`, 'PATCH', userA, { ptoDays: 20 }))).status, 400)
    await client.query('ROLLBACK TO SAVEPOINT invalid_pto')
    await client.query('RELEASE SAVEPOINT invalid_pto')
    const updated = await handle(request(`/offers/${offer.id}`, 'PATCH', userA, { ptoUnlimited: false, ptoDays: 20 }))
    assert.equal(updated.status, 200)
    assert.equal((await updated.json()).ptoDays, 20)
    for (const update of ['annual_bonus = -1', 'pto_unlimited = true']) {
      await client.query('SAVEPOINT invalid_database_update')
      try {
        await assert.rejects(client.query(`UPDATE public.offers SET ${update} WHERE id = $1`, [offer.id]), { code: '23514' })
      } finally {
        await client.query('ROLLBACK TO SAVEPOINT invalid_database_update')
        await client.query('RELEASE SAVEPOINT invalid_database_update')
      }
    }
  } finally {
    await client.query('ROLLBACK')
    await client.end()
  }
})
