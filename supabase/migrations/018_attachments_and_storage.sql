-- Migration 018: Unified Document & Link Attachments + Private Storage Bucket

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'cms-attachments',
  'cms-attachments',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/zip',
    'application/x-zip-compressed'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS cms_attachments_auth_insert ON storage.objects;
CREATE POLICY cms_attachments_auth_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'cms-attachments'
    AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.is_active = true)
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS cms_attachments_auth_read ON storage.objects;
CREATE POLICY cms_attachments_auth_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'cms-attachments'
    AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.is_active = true)
  );

DROP POLICY IF EXISTS cms_attachments_owner_delete ON storage.objects;
CREATE POLICY cms_attachments_owner_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'cms-attachments'
    AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.is_active = true)
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR private.role_of_me() IN ('director', 'system_manager')
    )
  );

CREATE TABLE IF NOT EXISTS public.entity_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (
    entity_type IN (
      'lead',
      'proposal',
      'project',
      'task',
      'task_submission',
      'proposal_submission',
      'client'
    )
  ),
  entity_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('file', 'url')),
  file_name text NOT NULL,
  mime_type text,
  file_size_bytes bigint CHECK (
    file_size_bytes IS NULL
    OR (file_size_bytes >= 0 AND file_size_bytes <= 10485760)
  ),
  storage_path text,
  external_url text CHECK (
    external_url IS NULL
    OR external_url ~* '^https?://'
  ),
  uploaded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entity_attachments_kind_consistency CHECK (
    (kind = 'file' AND storage_path IS NOT NULL AND external_url IS NULL)
    OR (kind = 'url' AND external_url IS NOT NULL AND storage_path IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_entity_attachments_entity
  ON public.entity_attachments (entity_type, entity_id, created_at DESC);

ALTER TABLE public.entity_attachments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.entity_attachments FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.entity_attachments TO authenticated;

DROP POLICY IF EXISTS entity_attachments_select ON public.entity_attachments;
CREATE POLICY entity_attachments_select
  ON public.entity_attachments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.is_active = true));

DROP POLICY IF EXISTS entity_attachments_insert ON public.entity_attachments;
CREATE POLICY entity_attachments_insert
  ON public.entity_attachments FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.is_active = true)
    AND uploaded_by = auth.uid()
  );

DROP POLICY IF EXISTS entity_attachments_delete ON public.entity_attachments;
CREATE POLICY entity_attachments_delete
  ON public.entity_attachments FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.is_active = true)
    AND (
      uploaded_by = auth.uid()
      OR private.role_of_me() IN ('director', 'system_manager')
    )
  );

COMMIT;
