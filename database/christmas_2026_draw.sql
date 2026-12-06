BEGIN;

CREATE TABLE IF NOT EXISTS public.christmas_2026_draw_receipts (
    player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    id uuid NOT NULL,
    category text NOT NULL CHECK (category IN ('profile','table','tile_back')),
    draw_count integer NOT NULL CHECK (draw_count IN (1,10)),
    total_cost integer NOT NULL,
    total_refund integer NOT NULL,
    results jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    PRIMARY KEY (player_id, id)
);
CREATE INDEX IF NOT EXISTS christmas_2026_draw_receipts_recent
    ON public.christmas_2026_draw_receipts (player_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.christmas_2026_draw_owned (
    player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    category text NOT NULL CHECK (category IN ('profile','table','tile_back')),
    member text NOT NULL CHECK (member IN ('yuni','huya','hina','mashiro','lize','tabi','shibuki','rin','nana','riko','toa','rang','hiyori','mary')),
    acquired_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    PRIMARY KEY (player_id, category, member)
);

CREATE TABLE IF NOT EXISTS public.christmas_2026_draw_equipment (
    player_id uuid NOT NULL,
    category text NOT NULL,
    member text NOT NULL,
    equipped_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    PRIMARY KEY (player_id, category),
    FOREIGN KEY (player_id, category, member)
        REFERENCES public.christmas_2026_draw_owned (player_id, category, member) ON DELETE CASCADE
);

ALTER TABLE public.christmas_2026_draw_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.christmas_2026_draw_owned ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.christmas_2026_draw_equipment ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.christmas_2026_draw_receipts, public.christmas_2026_draw_owned, public.christmas_2026_draw_equipment
    FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.christmas_2026_draw_receipts, public.christmas_2026_draw_owned TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.christmas_2026_draw_equipment TO service_role;

CREATE OR REPLACE FUNCTION public.draw_christmas_2026_once(
    p_player_id uuid, p_token_version integer, p_request_id uuid, p_category text,
    p_draw_count integer, p_members text[], p_opens_at timestamptz, p_closes_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $draw$
DECLARE
    v_balance bigint;
    v_receipt public.christmas_2026_draw_receipts%ROWTYPE;
    v_member text;
    v_skin_id text;
    v_legacy_member text;
    v_duplicate boolean;
    v_refund integer := 0;
    v_cost integer;
    v_results jsonb := '[]'::jsonb;
BEGIN
    IF p_opens_at IS NULL OR p_closes_at IS NULL THEN
        RAISE EXCEPTION 'CHRISTMAS_NOT_OPEN';
    END IF;
    IF p_draw_count IS NULL OR p_draw_count NOT IN (1,10) THEN
        RAISE EXCEPTION 'INVALID_DRAW_COUNT';
    END IF;
    IF p_category IS NULL OR p_category NOT IN ('profile','table','tile_back') THEN
        RAISE EXCEPTION 'INVALID_CATEGORY';
    END IF;
    IF p_request_id IS NULL THEN
        RAISE EXCEPTION 'INVALID_REQUEST_ID';
    END IF;

    SELECT balance INTO v_balance FROM public.players
        WHERE id = p_player_id AND token_version = p_token_version FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_PLAYER'; END IF;

    SELECT * INTO v_receipt FROM public.christmas_2026_draw_receipts
        WHERE player_id = p_player_id AND id = p_request_id;
    IF FOUND THEN
        IF v_receipt.category <> p_category OR v_receipt.draw_count <> p_draw_count THEN
            RAISE EXCEPTION 'REQUEST_CONFLICT';
        END IF;
        RETURN jsonb_build_object('success',true,'balance',v_balance,'results',v_receipt.results);
    END IF;

    IF statement_timestamp() < p_opens_at OR statement_timestamp() >= p_closes_at
        OR coalesce(cardinality(p_members), 0) = 0 THEN
        RAISE EXCEPTION 'CHRISTMAS_NOT_OPEN';
    END IF;
    IF EXISTS (
        SELECT 1 FROM unnest(p_members) AS m(member)
        WHERE m.member IS NULL OR NOT m.member = ANY(ARRAY['yuni','huya','hina','mashiro','lize','tabi','shibuki','rin','nana','riko','toa','rang','hiyori','mary'])
    ) THEN RAISE EXCEPTION 'CHRISTMAS_NOT_OPEN'; END IF;
    v_cost := 100 * p_draw_count;
    IF coalesce(v_balance,0) < v_cost THEN RAISE EXCEPTION 'INSUFFICIENT_BALANCE'; END IF;

    SELECT member INTO v_legacy_member FROM public.christmas_2026_claims WHERE player_id = p_player_id;
    FOR i IN 1..p_draw_count LOOP
        v_member := p_members[1 + floor(random() * cardinality(p_members))::integer];
        v_skin_id := 'christmas_' || p_category || '_' || v_member;
        IF v_member IS NOT DISTINCT FROM v_legacy_member OR EXISTS (
            SELECT 1 FROM public.player_skins WHERE player_id = p_player_id AND skin_id = v_skin_id
        ) THEN
            v_duplicate := true;
        ELSE
            INSERT INTO public.christmas_2026_draw_owned (player_id, category, member)
                VALUES (p_player_id, p_category, v_member) ON CONFLICT DO NOTHING;
            v_duplicate := NOT FOUND;
        END IF;
        v_refund := v_refund + CASE WHEN v_duplicate THEN 20 ELSE 0 END;
        v_results := v_results || jsonb_build_array(jsonb_build_object(
            'skin_id',v_skin_id,'member',v_member,'category',p_category,
            'is_duplicate',v_duplicate,'refund',CASE WHEN v_duplicate THEN 20 ELSE 0 END
        ));
    END LOOP;

    UPDATE public.players SET balance = v_balance - v_cost + v_refund
        WHERE id = p_player_id RETURNING balance INTO v_balance;
    INSERT INTO public.christmas_2026_draw_receipts (player_id,id,category,draw_count,total_cost,total_refund,results)
        VALUES (p_player_id,p_request_id,p_category,p_draw_count,v_cost,v_refund,v_results);
    INSERT INTO public.currency_history (player_id,transaction_type,amount,balance_after,description)
        VALUES (p_player_id,'gacha',v_refund-v_cost,v_balance,'Christmas draw');
    RETURN jsonb_build_object('success',true,'balance',v_balance,'results',v_results);
END;
$draw$;

REVOKE ALL ON FUNCTION public.draw_christmas_2026_once(uuid,integer,uuid,text,integer,text[],timestamptz,timestamptz)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.draw_christmas_2026_once(uuid,integer,uuid,text,integer,text[],timestamptz,timestamptz)
    TO service_role;

COMMIT;

SELECT to_regprocedure('public.draw_christmas_2026_once(uuid,integer,uuid,text,integer,text[],timestamptz,timestamptz)') IS NOT NULL
    AND to_regclass('public.christmas_2026_draw_owned') IS NOT NULL
    AND to_regclass('public.christmas_2026_draw_equipment') IS NOT NULL
    AND to_regclass('public.christmas_2026_draw_receipts') IS NOT NULL AS draw_ready;
