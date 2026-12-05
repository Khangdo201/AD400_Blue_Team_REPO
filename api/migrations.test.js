import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import pg from 'pg'

const connectionString = process.env.MIGRATION_TEST_DATABASE_URL

test('offer and priority migrations enforce the saved priority contract', {
  skip: !connectionString && 'Set MIGRATION_TEST_DATABASE_URL to an empty test database',
}, async () => {
  const client = new pg.Client({ connectionString })
  await client.connect()
  try {
    await client.query('BEGIN')
    const existing = await client.query(`
      SELECT to_regclass('public.offers') AS offers,
             to_regclass('public.user_priorities') AS priorities
    `)
    assert.deepEqual(existing.rows[0], { offers: null, priorities: null },
      'Migration tests require a database without offers or user_priorities')
    for (const name of ['0001_create_offers.sql', '0002_create_user_priorities.sql', '0003_add_offer_comparison_details.sql']) {
      await client.query(await readFile(new URL(`../db/migrations/${name}`, import.meta.url), 'utf8'))
    }

    const insert = `
      INSERT INTO public.user_priorities (
        user_id, salary_weight, bonus_weight, equity_weight, benefits_weight,
        work_life_balance_weight, culture_weight, career_growth_weight,
        top_priority_1, top_priority_2, top_priority_3
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `
    const valid = ['test-user', 25.5, 10, 10, 15, 15, 10, 14.5, 'salary', 'benefits', 'career_growth']
    await client.query(insert, valid)
    const saved = await client.query('SELECT * FROM public.user_priorities WHERE user_id = $1', ['test-user'])
    assert.equal(saved.rows[0].salary_weight, '25.50')
    assert.equal(saved.rows[0].top_priority_3, 'career_growth')

    async function rejects(values, code) {
      await client.query('SAVEPOINT invalid_priority')
      try {
        await assert.rejects(client.query(insert, values), { code })
      } finally {
        await client.query('ROLLBACK TO SAVEPOINT invalid_priority')
        await client.query('RELEASE SAVEPOINT invalid_priority')
      }
    }
    await rejects(['bad-total', 25, ...valid.slice(2)], '23514')
    await rejects(['bad-weight', -1, 36.5, ...valid.slice(3)], '23514')
    await rejects(['bad-factor', ...valid.slice(1, 8), 'unknown', null, null], '23514')
    await rejects(['duplicate-factor', ...valid.slice(1, 8), 'salary', 'salary', null], '23514')
    await rejects(valid, '23505')

    await client.query(insert, ['no-top-priorities', ...valid.slice(1, 8), null, null, null])
    await client.query(`
      UPDATE public.user_priorities
      SET salary_weight = 20, bonus_weight = 15.5, top_priority_2 = NULL
      WHERE user_id = 'test-user'
    `)
    const updated = await client.query('SELECT salary_weight, bonus_weight, top_priority_2 FROM public.user_priorities WHERE user_id = $1', ['test-user'])
    assert.deepEqual(updated.rows[0], { salary_weight: '20.00', bonus_weight: '15.50', top_priority_2: null })
    await client.query(`
      UPDATE public.user_priorities SET updated_at = '2000-01-01' WHERE user_id = 'test-user'
    `)
    const timestamp = await client.query(`
      SELECT updated_at > '2000-01-01'::timestamptz AS updated
      FROM public.user_priorities WHERE user_id = 'test-user'
    `)
    assert.equal(timestamp.rows[0].updated, true)
    await client.query('SAVEPOINT invalid_update')
    try {
      await assert.rejects(client.query(`
        UPDATE public.user_priorities SET salary_weight = 99 WHERE user_id = 'test-user'
      `), { code: '23514' })
    } finally {
      await client.query('ROLLBACK TO SAVEPOINT invalid_update')
      await client.query('RELEASE SAVEPOINT invalid_update')
    }
  } finally {
    await client.query('ROLLBACK')
    await client.end()
  }
})
