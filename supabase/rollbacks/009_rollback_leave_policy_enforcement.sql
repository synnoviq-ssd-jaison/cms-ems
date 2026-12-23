-- Rollback for Migration 009
BEGIN;
DROP FUNCTION IF EXISTS public.review_leave_with_policy(uuid, public.review_status, text);
DROP FUNCTION IF EXISTS public.submit_leave_request(date, date, text, text, text);
DROP POLICY IF EXISTS leave_docs_owner_insert ON storage.objects;
DROP POLICY IF EXISTS leave_docs_authorized_read ON storage.objects;
ALTER TABLE public.leaves DROP CONSTRAINT IF EXISTS leaves_payment_classification_check;
ALTER TABLE public.leaves
  DROP COLUMN IF EXISTS reason,
  DROP COLUMN IF EXISTS document_url,
  DROP COLUMN IF EXISTS paid_days,
  DROP COLUMN IF EXISTS unpaid_days,
  DROP COLUMN IF EXISTS payment_classification,
  DROP COLUMN IF EXISTS rejection_note;
COMMIT;
