-- AI evals (Hesham, 12 Dec 2026): two new suites, the study coach agent and the lecture summary.
alter table public.eval_runs drop constraint if exists eval_runs_suite_check;
alter table public.eval_runs add constraint eval_runs_suite_check
  check (suite in ('grader', 'fraud', 'lesson', 'labgen', 'assistant', 'coach', 'summary'));
