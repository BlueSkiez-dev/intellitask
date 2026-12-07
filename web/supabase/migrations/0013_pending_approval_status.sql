-- Completion approvals, part 1: the new status. (Postgres can't use a new enum value in the same transaction that adds it,
-- so the rules live in 0014.)
alter type public.task_status add value if not exists 'pending_approval' before 'completed';
