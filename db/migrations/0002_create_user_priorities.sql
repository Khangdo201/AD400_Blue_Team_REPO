CREATE TABLE public.user_priorities (
  user_id text PRIMARY KEY CHECK (btrim(user_id) <> ''),
  salary_weight numeric(5, 2) NOT NULL CHECK (salary_weight BETWEEN 0 AND 100),
  bonus_weight numeric(5, 2) NOT NULL CHECK (bonus_weight BETWEEN 0 AND 100),
  equity_weight numeric(5, 2) NOT NULL CHECK (equity_weight BETWEEN 0 AND 100),
  benefits_weight numeric(5, 2) NOT NULL CHECK (benefits_weight BETWEEN 0 AND 100),
  work_life_balance_weight numeric(5, 2) NOT NULL CHECK (
    work_life_balance_weight BETWEEN 0 AND 100
  ),
  culture_weight numeric(5, 2) NOT NULL CHECK (culture_weight BETWEEN 0 AND 100),
  career_growth_weight numeric(5, 2) NOT NULL CHECK (
    career_growth_weight BETWEEN 0 AND 100
  ),
  top_priority_1 text,
  top_priority_2 text,
  top_priority_3 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    salary_weight + bonus_weight + equity_weight + benefits_weight +
    work_life_balance_weight + culture_weight + career_growth_weight = 100
  ),
  CHECK (top_priority_1 IS NULL OR top_priority_1 IN (
    'salary', 'bonus', 'equity', 'benefits', 'work_life_balance', 'culture', 'career_growth'
  )),
  CHECK (top_priority_2 IS NULL OR top_priority_2 IN (
    'salary', 'bonus', 'equity', 'benefits', 'work_life_balance', 'culture', 'career_growth'
  )),
  CHECK (top_priority_3 IS NULL OR top_priority_3 IN (
    'salary', 'bonus', 'equity', 'benefits', 'work_life_balance', 'culture', 'career_growth'
  )),
  CHECK (top_priority_1 IS NULL OR top_priority_2 IS NULL OR top_priority_1 <> top_priority_2),
  CHECK (top_priority_1 IS NULL OR top_priority_3 IS NULL OR top_priority_1 <> top_priority_3),
  CHECK (top_priority_2 IS NULL OR top_priority_3 IS NULL OR top_priority_2 <> top_priority_3)
);

CREATE TRIGGER user_priorities_set_updated_at
  BEFORE UPDATE ON public.user_priorities
  FOR EACH ROW
  EXECUTE FUNCTION public.set_offers_updated_at();
