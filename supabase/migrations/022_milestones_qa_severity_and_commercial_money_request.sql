-- Migration 022: Align milestones_qa defect_severity constraint and add Money Request fields to commercial_submissions

BEGIN;

-- 1. Ensure milestones_qa_defect_severity_check accepts all UI severity values
ALTER TABLE public.milestones_qa
  DROP CONSTRAINT IF EXISTS milestones_qa_defect_severity_check;

ALTER TABLE public.milestones_qa
  ADD CONSTRAINT milestones_qa_defect_severity_check
  CHECK (defect_severity IN ('none', 'low', 'minor', 'medium', 'major', 'high', 'critical'));

-- 2. Add submission_type and requested_amount to commercial_submissions for Money Request support
ALTER TABLE public.commercial_submissions
  ADD COLUMN IF NOT EXISTS submission_type text NOT NULL DEFAULT 'proposal'
    CHECK (submission_type IN ('proposal', 'money_request')),
  ADD COLUMN IF NOT EXISTS requested_amount numeric(12,2)
    CHECK (requested_amount IS NULL OR requested_amount >= 0);

COMMIT;
