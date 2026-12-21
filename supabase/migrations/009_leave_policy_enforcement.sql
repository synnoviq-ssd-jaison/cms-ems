-- Migration 009: Leave Policy Enforcement (24h Advance Notice, Mandatory Reason, 2 Paid Days/Month, Document Upload)

BEGIN;

ALTER TABLE public.leaves
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS document_url text,
  ADD COLUMN IF NOT EXISTS paid_days numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unpaid_days numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_classification text CHECK (payment_classification IN ('paid', 'unpaid', 'partially_paid')),
  ADD COLUMN IF NOT EXISTS rejection_note text;

-- Private storage bucket for leave supporting documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('leave-documents', 'leave-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS leave_docs_owner_insert ON storage.objects;
CREATE POLICY leave_docs_owner_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'leave-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS leave_docs_authorized_read ON storage.objects;
CREATE POLICY leave_docs_authorized_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'leave-documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR private.role_of_me() IN ('director', 'system_manager', 'dept_lead')
    )
  );

-- Server-side enforced leave submission RPC
CREATE OR REPLACE FUNCTION public.submit_leave_request(
  p_start_date date,
  p_end_date date,
  p_leave_type text,
  p_reason text,
  p_document_url text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_days integer;
  v_now_ist timestamp;
  v_start_ist timestamp;
  v_leave_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true
  ) THEN
    RAISE EXCEPTION 'Active authenticated user required.' USING ERRCODE = '42501';
  END IF;

  IF p_end_date < p_start_date THEN
    RAISE EXCEPTION 'End date must be on or after start date.' USING ERRCODE = '22023';
  END IF;

  IF p_reason IS NULL OR pg_catalog.length(pg_catalog.btrim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A meaningful leave reason is required.' USING ERRCODE = '22023';
  END IF;

  v_days := (p_end_date - p_start_date) + 1;

  -- Rule 1: 24-hour advance notice in Asia/Kolkata for non-sick leave
  IF pg_catalog.lower(pg_catalog.btrim(p_leave_type)) <> 'sick' THEN
    v_now_ist := pg_catalog.now() AT TIME ZONE 'Asia/Kolkata';
    v_start_ist := p_start_date::timestamp;
    IF v_start_ist < (v_now_ist + interval '24 hours') THEN
      RAISE EXCEPTION 'Non-sick leave requests must be submitted at least 24 hours in advance.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Rule 4: Continuous leave exceeding 2 days requires supporting documentation & detailed reason
  IF v_days > 2 THEN
    IF pg_catalog.length(pg_catalog.btrim(p_reason)) < 10 THEN
      RAISE EXCEPTION 'Leave exceeding 2 consecutive days requires a detailed reason.' USING ERRCODE = '22023';
    END IF;
    IF p_document_url IS NULL OR pg_catalog.btrim(p_document_url) = '' THEN
      RAISE EXCEPTION 'Supporting document is required for continuous leave exceeding 2 days.' USING ERRCODE = '22023';
    END IF;
  END IF;

  INSERT INTO public.leaves (user_id, start_date, end_date, leave_type, reason, document_url, status)
  VALUES (v_uid, p_start_date, p_end_date, pg_catalog.btrim(p_leave_type), pg_catalog.btrim(p_reason), NULLIF(pg_catalog.btrim(p_document_url), ''), 'pending')
  RETURNING id INTO v_leave_id;

  RETURN v_leave_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_leave_request(date, date, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_leave_request(date, date, text, text, text) TO authenticated;

-- Concurrent-safe Director/Approver leave review RPC with 2 paid days/month calculation
CREATE OR REPLACE FUNCTION public.review_leave_with_policy(
  p_leave_id uuid,
  p_decision public.review_status,
  p_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_leave public.leaves%ROWTYPE;
  v_day date;
  v_month_key text;
  v_used_paid numeric(5,2);
  v_paid numeric(5,2) := 0;
  v_unpaid numeric(5,2) := 0;
  v_class text;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to review leave requests.' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_leave FROM public.leaves WHERE id = p_leave_id FOR UPDATE;
  IF NOT FOUND OR v_leave.status <> 'pending' THEN
    RAISE EXCEPTION 'Leave request not found or already reviewed.' USING ERRCODE = 'P0002';
  END IF;

  IF p_decision = 'rejected' THEN
    UPDATE public.leaves
    SET status = 'rejected',
        reviewed_by = v_uid,
        reviewed_at = pg_catalog.now(),
        rejection_note = NULLIF(pg_catalog.btrim(p_note), ''),
        paid_days = 0,
        unpaid_days = 0,
        payment_classification = NULL
    WHERE id = p_leave_id;
    RETURN;
  END IF;

  -- Serialize concurrent approvals for the same employee
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_leave.user_id::text));

  -- Allocate day-by-day against each calendar month's 2-day paid limit
  v_day := v_leave.start_date;
  WHILE v_day <= v_leave.end_date LOOP
    v_month_key := pg_catalog.to_char(v_day, 'YYYY-MM');

    SELECT COALESCE(SUM(
      GREATEST(
        0,
        LEAST(l.end_date, (date_trunc('month', v_day) + interval '1 month - 1 day')::date)
        - GREATEST(l.start_date, date_trunc('month', v_day)::date) + 1
      )
    ), 0)
    INTO v_used_paid
    FROM public.leaves l
    WHERE l.user_id = v_leave.user_id
      AND l.status = 'approved'
      AND l.id <> v_leave.id
      AND l.start_date <= (date_trunc('month', v_day) + interval '1 month - 1 day')::date
      AND l.end_date >= date_trunc('month', v_day)::date;

    -- Cap already counted days allocated earlier in this loop for the same month
    IF (v_used_paid + v_paid) < 2 THEN
      v_paid := v_paid + 1;
    ELSE
      v_unpaid := v_unpaid + 1;
    END IF;

    v_day := v_day + 1;
  END LOOP;

  IF v_paid > 0 AND v_unpaid > 0 THEN
    v_class := 'partially_paid';
  ELSIF v_paid > 0 THEN
    v_class := 'paid';
  ELSE
    v_class := 'unpaid';
  END IF;

  UPDATE public.leaves
  SET status = 'approved',
      reviewed_by = v_uid,
      reviewed_at = pg_catalog.now(),
      paid_days = v_paid,
      unpaid_days = v_unpaid,
      payment_classification = v_class
  WHERE id = p_leave_id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) TO authenticated;

COMMIT;
