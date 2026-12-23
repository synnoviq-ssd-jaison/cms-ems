-- Rollback for proposed Migration 005 (DO NOT APPLY WITHOUT APPROVAL)

ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_phone_e164_check;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_phone_e164_check;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_phone_e164_check;

ALTER TABLE public.clients DROP COLUMN IF EXISTS phone;
ALTER TABLE public.leads DROP COLUMN IF EXISTS phone;
ALTER TABLE public.users DROP COLUMN IF EXISTS phone;
