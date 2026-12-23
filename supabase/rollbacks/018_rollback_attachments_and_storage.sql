-- Rollback 018: Remove entity_attachments table and cms-attachments storage policies

BEGIN;

DROP POLICY IF EXISTS entity_attachments_delete ON public.entity_attachments;
DROP POLICY IF EXISTS entity_attachments_insert ON public.entity_attachments;
DROP POLICY IF EXISTS entity_attachments_select ON public.entity_attachments;
DROP TABLE IF EXISTS public.entity_attachments;

DROP POLICY IF EXISTS cms_attachments_owner_delete ON storage.objects;
DROP POLICY IF EXISTS cms_attachments_auth_read ON storage.objects;
DROP POLICY IF EXISTS cms_attachments_auth_insert ON storage.objects;

COMMIT;
