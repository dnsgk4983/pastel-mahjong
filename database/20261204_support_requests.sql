BEGIN;

CREATE TABLE IF NOT EXISTS public.support_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    request_key uuid NOT NULL,
    category text NOT NULL CHECK (category IN ('feature', 'bug')),
    subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 1 AND 80),
    body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
    created_at timestamptz NOT NULL DEFAULT now(),
    reviewed_at timestamptz,
    UNIQUE (player_id, request_key)
);

ALTER TABLE public.support_requests
    ADD COLUMN IF NOT EXISTS capture bytea CHECK (octet_length(capture) <= 184320),
    ADD COLUMN IF NOT EXISTS has_capture boolean GENERATED ALWAYS AS (capture IS NOT NULL) STORED,
    ADD COLUMN IF NOT EXISTS resolved_at timestamptz,
    ADD COLUMN IF NOT EXISTS fix_summary text CHECK (char_length(btrim(fix_summary)) BETWEEN 1 AND 500);

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.support_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.support_requests TO service_role;

CREATE INDEX IF NOT EXISTS support_requests_player_recent_idx
    ON public.support_requests (player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS support_requests_recent_idx
    ON public.support_requests (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS support_requests_pending_idx
    ON public.support_requests (created_at DESC, id DESC) WHERE reviewed_at IS NULL;

CREATE OR REPLACE FUNCTION public.submit_support_request(
    p_player_id uuid,
    p_request_key uuid,
    p_category text,
    p_subject text,
    p_body text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    ticket_id uuid;
BEGIN
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_player_id::text, 27141));
    SELECT id INTO ticket_id
        FROM public.support_requests
        WHERE player_id = p_player_id AND request_key = p_request_key;
    IF FOUND THEN
        RETURN ticket_id;
    END IF;
    IF (SELECT count(*) FROM public.support_requests
        WHERE player_id = p_player_id AND created_at > now() - interval '1 hour') >= 5 THEN
        RETURN NULL;
    END IF;
    INSERT INTO public.support_requests (player_id, request_key, category, subject, body)
        VALUES (p_player_id, p_request_key, p_category, btrim(p_subject), btrim(p_body))
        RETURNING id INTO ticket_id;
    RETURN ticket_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_support_request(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_support_request(uuid, uuid, text, text, text) TO service_role;
CREATE OR REPLACE FUNCTION public.submit_support_with_capture(
    p_player_id uuid, p_request_key uuid, p_category text,
    p_subject text, p_body text, p_capture text
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $function$
DECLARE
    ticket_id uuid;
    image_bytes bytea;
BEGIN
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_player_id::text, 27141));
    SELECT id INTO ticket_id FROM public.support_requests
        WHERE player_id = p_player_id AND request_key = p_request_key;
    IF FOUND THEN
        RETURN ticket_id;
    END IF;
    IF p_capture IS NOT NULL THEN
        image_bytes := pg_catalog.decode(p_capture, 'base64');
        IF p_category <> 'bug' OR octet_length(image_bytes) > 184320 THEN
            RAISE EXCEPTION 'BAD_SUPPORT_CAPTURE' USING ERRCODE = '22023';
        END IF;
        PERFORM pg_catalog.pg_advisory_xact_lock(27141::bigint);
        IF (SELECT count(*) FROM public.support_requests WHERE has_capture) >= 100 THEN
            RAISE EXCEPTION 'SUPPORT_CAPTURE_FULL' USING ERRCODE = 'P0001';
        END IF;
    END IF;
    ticket_id := public.submit_support_request(p_player_id, p_request_key, p_category, p_subject, p_body);
    IF ticket_id IS NOT NULL AND image_bytes IS NOT NULL THEN
        UPDATE public.support_requests SET capture = image_bytes WHERE id = ticket_id;
    END IF;
    RETURN ticket_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_support_with_capture(uuid, uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_support_with_capture(uuid, uuid, text, text, text, text) TO service_role;
COMMIT;
