BEGIN;

CREATE TABLE IF NOT EXISTS public.christmas_2026_claims (
    player_id uuid PRIMARY KEY REFERENCES public.players(id) ON DELETE CASCADE,
    member text NOT NULL CHECK (member IN (
        'yuni','huya','hina','mashiro','lize','tabi','shibuki','rin','nana','riko','toa','rang','hiyori','mary'
    )),
    acquired_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    UNIQUE (player_id, member)
);

CREATE TABLE IF NOT EXISTS public.christmas_2026_equipment (
    player_id uuid NOT NULL,
    member text NOT NULL,
    category text NOT NULL CHECK (category IN ('profile', 'table', 'tile_back')),
    equipped_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    PRIMARY KEY (player_id, category),
    FOREIGN KEY (player_id, member) REFERENCES public.christmas_2026_claims(player_id, member) ON DELETE CASCADE
);

ALTER TABLE public.christmas_2026_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.christmas_2026_equipment ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.christmas_2026_claims, public.christmas_2026_equipment FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.christmas_2026_claims TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.christmas_2026_equipment TO service_role;

CREATE OR REPLACE FUNCTION public.claim_christmas_2026(
    p_player_id uuid,
    p_member text,
    p_opens_at timestamptz,
    p_closes_at timestamptz
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_member text;
BEGIN
    SELECT member INTO v_member FROM public.christmas_2026_claims WHERE player_id = p_player_id;
    IF FOUND THEN RETURN v_member; END IF;
    IF p_opens_at IS NULL OR p_closes_at IS NULL
       OR statement_timestamp() < p_opens_at OR statement_timestamp() >= p_closes_at THEN
        RAISE EXCEPTION 'CHRISTMAS_NOT_OPEN';
    END IF;
    INSERT INTO public.christmas_2026_claims (player_id, member)
    VALUES (p_player_id, p_member)
    ON CONFLICT (player_id) DO NOTHING;
    SELECT member INTO v_member FROM public.christmas_2026_claims WHERE player_id = p_player_id;
    RETURN v_member;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_christmas_2026(uuid,text,timestamptz,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_christmas_2026(uuid,text,timestamptz,timestamptz) TO service_role;

COMMIT;
