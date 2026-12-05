const factors = {
  salary: 'salary',
  bonus: 'bonus',
  equity: 'equity',
  benefits: 'benefits',
  workLifeBalance: 'work_life_balance',
  culture: 'culture',
  careerGrowth: 'career_growth',
}

const entries = Object.entries(factors)
const selection = `
  salary_weight::float8 AS salary, bonus_weight::float8 AS bonus,
  equity_weight::float8 AS equity, benefits_weight::float8 AS benefits,
  work_life_balance_weight::float8 AS "workLifeBalance",
  culture_weight::float8 AS culture, career_growth_weight::float8 AS "careerGrowth",
  top_priority_1, top_priority_2, top_priority_3,
  created_at AS "createdAt", updated_at AS "updatedAt"
`

function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some((key) => key !== 'weights' && key !== 'topPriorities')) return null
  const { weights, topPriorities } = input
  if (!weights || typeof weights !== 'object' || Array.isArray(weights) ||
      Object.keys(weights).length !== entries.length ||
      entries.some(([key]) => !Object.hasOwn(weights, key)) ||
      !Array.isArray(topPriorities) || topPriorities.length > 3 ||
      new Set(topPriorities).size !== topPriorities.length ||
      topPriorities.some((key) => typeof key !== 'string' || !Object.hasOwn(factors, key))) return null
  const values = entries.map(([key]) => weights[key])
  if (values.some((value) => typeof value !== 'number' || !Number.isFinite(value) ||
      value < 0 || value > 100 || Math.round(value * 100) / 100 !== value) ||
      values.reduce((sum, value) => sum + Math.round(value * 100), 0) !== 10000) return null
  return { values, topPriorities: topPriorities.map((key) => factors[key]) }
}

function format(row) {
  const names = new Map(entries.map(([key, value]) => [value, key]))
  return {
    weights: Object.fromEntries(entries.map(([key]) => [key, row[key]])),
    topPriorities: [row.top_priority_1, row.top_priority_2, row.top_priority_3]
      .filter((value) => value !== null).map((value) => names.get(value)),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export async function handlePriorities({ request, userId, respond, query }) {
  if (request.method === 'GET') {
    const result = await query(
      `SELECT ${selection} FROM public.user_priorities WHERE user_id = $1`,
      [userId],
    )
    return result.rows[0] ? respond(format(result.rows[0])) : respond({ error: 'Not found' }, 404)
  }
  if (request.method !== 'PUT') return respond({ error: 'Method not allowed' }, 405)

  let body
  try {
    const text = await request.text()
    if (text.length > 32768) return respond({ error: 'Request too large' }, 413)
    body = JSON.parse(text)
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return respond({ error: 'Invalid JSON' }, 400)
  }
  const input = validate(body)
  if (!input) return respond({ error: 'Invalid priorities' }, 400)
  const top = [...input.topPriorities, null, null, null].slice(0, 3)
  const result = await query(`
    INSERT INTO public.user_priorities (
      user_id, salary_weight, bonus_weight, equity_weight, benefits_weight,
      work_life_balance_weight, culture_weight, career_growth_weight,
      top_priority_1, top_priority_2, top_priority_3
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    ON CONFLICT (user_id) DO UPDATE SET
      salary_weight = EXCLUDED.salary_weight,
      bonus_weight = EXCLUDED.bonus_weight,
      equity_weight = EXCLUDED.equity_weight,
      benefits_weight = EXCLUDED.benefits_weight,
      work_life_balance_weight = EXCLUDED.work_life_balance_weight,
      culture_weight = EXCLUDED.culture_weight,
      career_growth_weight = EXCLUDED.career_growth_weight,
      top_priority_1 = EXCLUDED.top_priority_1,
      top_priority_2 = EXCLUDED.top_priority_2,
      top_priority_3 = EXCLUDED.top_priority_3
    RETURNING ${selection}
  `, [userId, ...input.values, ...top])
  return respond(format(result.rows[0]))
}
