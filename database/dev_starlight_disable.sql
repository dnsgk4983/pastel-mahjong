BEGIN;
DROP TRIGGER IF EXISTS dev_starlight_before_insert ON public.players;
DROP TRIGGER IF EXISTS dev_starlight_after_insert ON public.players;
DROP FUNCTION IF EXISTS public.dev_starlight_before_insert();
DROP FUNCTION IF EXISTS public.dev_starlight_after_insert();
COMMIT;
