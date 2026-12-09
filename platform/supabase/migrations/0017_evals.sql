-- AI evals (Hesham, 7 Dec 2026): every run of a suite and every case result, so quality can be compared over time
-- and before any prompt/model change goes live. Read and written by the evals function only (admin).
create table if not exists public.eval_runs (
  id uuid primary key default gen_random_uuid(),
  suite text not null check (suite in ('grader', 'fraud', 'lesson', 'labgen', 'assistant')),
  status text not null default 'running' check (status in ('running', 'done', 'failed')),
  total int not null default 0,
  done int not null default 0,
  models text not null default '',
  metrics jsonb not null default '{}',
  passed boolean,                                 -- all quality gates met
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create table if not exists public.eval_results (
  run_id uuid not null references public.eval_runs(id) on delete cascade,
  idx int not null,
  case_id text not null,
  pass boolean not null,
  detail jsonb not null default '{}',
  ms int,
  primary key (run_id, idx)
);
create index if not exists eval_runs_suite on public.eval_runs (suite, created_at desc);
alter table public.eval_runs enable row level security;
alter table public.eval_results enable row level security;
revoke all on public.eval_runs, public.eval_results from anon, authenticated;
grant all on public.eval_runs, public.eval_results to service_role;
