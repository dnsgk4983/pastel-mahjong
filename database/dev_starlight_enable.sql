BEGIN;

-- Separate ledger prevents duplicate grants even if this script is rerun.
CREATE TABLE IF NOT EXISTS public.dev_starlight_grants (
    player_id uuid PRIMARY KEY REFERENCES public.players(id) ON DELETE CASCADE,
    granted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dev_starlight_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dev_starlight_grants FROM PUBLIC, anon, authenticated;

-- New accounts: adjust the inserted balance before registration completes.
CREATE OR REPLACE FUNCTION public.dev_starlight_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    NEW.balance := COALESCE(NEW.balance, 0) + 100000;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.dev_starlight_after_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    INSERT INTO public.dev_starlight_grants (player_id) VALUES (NEW.id);
    INSERT INTO public.currency_history
        (player_id, transaction_type, amount, balance_after, description)
    VALUES (NEW.id, 'initial', 100000, NEW.balance, '개발 초기 테스트 별빛 지급');
    RETURN NEW;
END;
$$;

LOCK TABLE public.players IN SHARE ROW EXCLUSIVE MODE;
DROP TRIGGER IF EXISTS dev_starlight_before_insert ON public.players;
DROP TRIGGER IF EXISTS dev_starlight_after_insert ON public.players;
CREATE TRIGGER dev_starlight_before_insert BEFORE INSERT ON public.players
FOR EACH ROW EXECUTE FUNCTION public.dev_starlight_before_insert();
CREATE TRIGGER dev_starlight_after_insert AFTER INSERT ON public.players
FOR EACH ROW EXECUTE FUNCTION public.dev_starlight_after_insert();

WITH granted AS (
    INSERT INTO public.dev_starlight_grants (player_id)
    SELECT id FROM public.players
    ON CONFLICT (player_id) DO NOTHING
    RETURNING player_id
), updated AS (
    UPDATE public.players AS p SET balance = p.balance + 100000
    FROM granted AS g WHERE p.id = g.player_id
    RETURNING p.id, p.balance
)
INSERT INTO public.currency_history
    (player_id, transaction_type, amount, balance_after, description)
SELECT id, 'initial', 100000, balance, '개발 초기 테스트 별빛 지급'
FROM updated;

COMMIT;
