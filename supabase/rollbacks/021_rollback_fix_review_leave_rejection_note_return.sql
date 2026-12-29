-- Rollback 021: Restore Migration 017 void-returning review_leave_with_policy (DEF-02)
-- Exact-signature DROP without CASCADE inside a single transaction.

BEGIN;

DROP FUNCTION IF EXISTS public.review_leave_with_policy(uuid, public.review_status, text);

CREATE FUNCTION public.review_leave_with_policy(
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
  v_role text;
  v_leave public.leaves%ROWTYPE;
  v_day date;
  v_month_key text;
  v_month_paid jsonb := '{}'::jsonb;
  v_month_new_paid numeric(5,2);
  v_used_paid numeric(5,2);
  v_paid numeric(5,2) := 0;
  v_unpaid numeric(5,2) := 0;
  v_class text;
BEGIN
  SELECT u.role::text INTO v_role
  FROM public.users u
  WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead');

  IF v_uid IS NULL OR v_role IS NULL THEN
    RAISE EXCEPTION 'Not authorized to review leave requests.' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_leave FROM public.leaves WHERE id = p_leave_id FOR UPDATE;
  IF NOT FOUND OR v_leave.status <> 'pending' THEN
    RAISE EXCEPTION 'Leave request not found or already reviewed.' USING ERRCODE = 'P0002';
  END IF;

  IF v_role = 'dept_lead' AND NOT private.same_active_department(v_uid, v_leave.user_id) THEN
    RAISE EXCEPTION 'Not authorized to review leave requests outside your department.' USING ERRCODE = '42501';
  END IF;

  IF p_decision = 'rejected' THEN
    UPDATE public.leaves
    SET status = 'rejected',
        approved_by = v_uid,
        rejection_note = NULLIF(pg_catalog.btrim(p_note), ''),
        paid_days = 0,
        unpaid_days = 0,
        payment_classification = NULL
    WHERE id = p_leave_id;
    RETURN;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_leave.user_id::text));

  v_day := v_leave.start_date;
  WHILE v_day <= v_leave.end_date LOOP
    v_month_key := pg_catalog.to_char(v_day, 'YYYY-MM');
    v_month_new_paid := COALESCE((v_month_paid ->> v_month_key)::numeric, 0);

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
      AND l.deleted_at IS NULL
      AND l.start_date <= (date_trunc('month', v_day) + interval '1 month - 1 day')::date
      AND l.end_date >= date_trunc('month', v_day)::date;

    IF (v_used_paid + v_month_new_paid) < 2 THEN
      v_paid := v_paid + 1;
      v_month_paid := pg_catalog.jsonb_set(
        v_month_paid,
        ARRAY[v_month_key],
        pg_catalog.to_jsonb(v_month_new_paid + 1),
        true
      );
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
      approved_by = v_uid,
      paid_days = v_paid,
      unpaid_days = v_unpaid,
      payment_classification = v_class
  WHERE id = p_leave_id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) TO authenticated;

COMMIT;
