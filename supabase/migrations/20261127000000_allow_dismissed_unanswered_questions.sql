-- ==============================================================================
-- Kaveron Agency - Allow 'dismissed' status in unanswered_questions
-- Migration: 20261127000000_allow_dismissed_unanswered_questions.sql
-- ==============================================================================

-- Drop the old check constraint on unanswered_questions.status
alter table public.unanswered_questions
  drop constraint if exists unanswered_questions_status_check;

-- Add updated check constraint including 'dismissed'
alter table public.unanswered_questions
  add constraint unanswered_questions_status_check
  check (status in ('new', 'added_to_kb', 'dismissed'));
