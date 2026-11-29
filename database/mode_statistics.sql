BEGIN;
CREATE OR REPLACE FUNCTION public.complete_match(p_match_id uuid, p_results jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    v_match public.matches%ROWTYPE;
    v_player public.match_players%ROWTYPE;
    v_result JSONB;
    v_rank INTEGER;
    v_score INTEGER;
    v_reward BIGINT;
    v_balance BIGINT;
    v_total_reward BIGINT := 0;
BEGIN
    SELECT *
    INTO v_match
    FROM public.matches
    WHERE id = p_match_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'MATCH_NOT_FOUND';
    END IF;

    IF v_match.status = 'completed'
        AND v_match.rewards_processed THEN
        RETURN jsonb_build_object(
            'success', TRUE,
            'already_processed', TRUE,
            'match_id', p_match_id,
            'total_reward', (SELECT COALESCE(SUM(reward), 0) FROM public.match_players WHERE match_id = p_match_id)
        );
    END IF;

    IF v_match.status <> 'playing' THEN
        RAISE EXCEPTION 'INVALID_MATCH_STATUS';
    END IF;

    IF p_results IS NULL
        OR jsonb_typeof(p_results) <> 'array' THEN
        RAISE EXCEPTION 'INVALID_RESULTS';
    END IF;

    IF jsonb_array_length(p_results) <> 4 THEN
        RAISE EXCEPTION 'INVALID_RESULTS';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_results) AS r
        WHERE jsonb_typeof(r) <> 'object'
            OR COALESCE(r->>'seat', '') !~ '^[0-3]$'
            OR COALESCE(r->>'rank', '') !~ '^[1-4]$'
            OR COALESCE(r->>'score', '') !~ '^-?[0-9]+$'
    ) THEN
        RAISE EXCEPTION 'INVALID_RESULT_VALUES';
    END IF;

    IF (
        SELECT COUNT(DISTINCT (r->>'seat')::INTEGER)
        FROM jsonb_array_elements(p_results) AS r
    ) <> 4 THEN
        RAISE EXCEPTION 'DUPLICATE_SEAT';
    END IF;

    IF (
        SELECT COUNT(DISTINCT (r->>'rank')::INTEGER)
        FROM jsonb_array_elements(p_results) AS r
    ) <> 4 THEN
        RAISE EXCEPTION 'DUPLICATE_RANK';
    END IF;

    IF (
        SELECT SUM((r->>'score')::BIGINT)
        FROM jsonb_array_elements(p_results) AS r
    ) <> 100000 THEN
        RAISE EXCEPTION 'INVALID_TOTAL_SCORE';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_results) AS a
        CROSS JOIN jsonb_array_elements(p_results) AS b
        WHERE (a->>'rank')::INTEGER < (b->>'rank')::INTEGER
            AND (a->>'score')::INTEGER < (b->>'score')::INTEGER
    ) THEN
        RAISE EXCEPTION 'INVALID_RANK_ORDER';
    END IF;

    IF (
        SELECT COUNT(*)
        FROM public.match_players
        WHERE match_id = p_match_id
    ) <> 4 THEN
        RAISE EXCEPTION 'INVALID_MATCH_PLAYERS';
    END IF;

    PERFORM p.id
    FROM public.players AS p
    JOIN public.match_players AS mp
        ON mp.player_id = p.id
    WHERE mp.match_id = p_match_id
    ORDER BY p.id
    FOR UPDATE OF p;

    FOR v_result IN
        SELECT value
        FROM jsonb_array_elements(p_results)
    LOOP
        v_rank := (v_result->>'rank')::INTEGER;
        v_score := (v_result->>'score')::INTEGER;
        v_reward := 0;

        SELECT *
        INTO v_player
        FROM public.match_players
        WHERE match_id = p_match_id
            AND seat = (v_result->>'seat')::INTEGER
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'MATCH_PLAYER_NOT_FOUND';
        END IF;

        IF NOT v_player.is_ai
            AND NOT v_player.is_abandoned THEN

            IF v_match.match_type = 'practice' THEN
                v_reward := 200;
            ELSE
                v_reward := CASE v_rank
                    WHEN 1 THEN 800
                    WHEN 2 THEN 600
                    WHEN 3 THEN 300
                    WHEN 4 THEN 100
                END;

                IF v_match.game_mode = 'hanchan' THEN
                    v_reward := v_reward * 2;
                END IF;
            END IF;

            UPDATE public.players
            SET balance = balance + v_reward
            WHERE id = v_player.player_id
            RETURNING balance INTO v_balance;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'PLAYER_NOT_FOUND';
            END IF;

            INSERT INTO public.currency_history (
                player_id,
                transaction_type,
                amount,
                balance_after,
                reference_id,
                description
            )
            VALUES (
                v_player.player_id,
                'match_reward',
                v_reward,
                v_balance,
                p_match_id,
                '대국 완료 보상'
            );

            IF v_match.match_type <> 'practice' THEN
                INSERT INTO public.player_statistics (
                    player_id,
                    total_matches,
                    first_place,
                    second_place,
                    third_place,
                    fourth_place,
                    total_score,
                    updated_at
                )
                VALUES (
                    v_player.player_id,
                    1,
                    CASE WHEN v_rank = 1 THEN 1 ELSE 0 END,
                    CASE WHEN v_rank = 2 THEN 1 ELSE 0 END,
                    CASE WHEN v_rank = 3 THEN 1 ELSE 0 END,
                    CASE WHEN v_rank = 4 THEN 1 ELSE 0 END,
                    v_score,
                    NOW()
                )
                ON CONFLICT (player_id)
                DO UPDATE SET
                    total_matches =
                        player_statistics.total_matches + 1,
                    first_place =
                        player_statistics.first_place
                        + EXCLUDED.first_place,
                    second_place =
                        player_statistics.second_place
                        + EXCLUDED.second_place,
                    third_place =
                        player_statistics.third_place
                        + EXCLUDED.third_place,
                    fourth_place =
                        player_statistics.fourth_place
                        + EXCLUDED.fourth_place,
                    total_score =
                        player_statistics.total_score
                        + EXCLUDED.total_score,
                    updated_at = NOW();
            END IF;

            v_total_reward := v_total_reward + v_reward;
        END IF;

        UPDATE public.match_players
        SET
            final_score = v_score,
            final_rank = v_rank,
            reward = v_reward
        WHERE id = v_player.id;
    END LOOP;

    UPDATE public.matches
    SET
        status = 'completed',
        ended_at = NOW(),
        rewards_processed = TRUE
    WHERE id = p_match_id;

    RETURN jsonb_build_object(
        'success', TRUE,
        'already_processed', FALSE,
        'match_id', p_match_id,
        'total_reward', v_total_reward
    );
END;
$function$;
CREATE OR REPLACE FUNCTION public.get_mode_statistics(p_player_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SET search_path TO ''
AS $$
    SELECT jsonb_build_object('by_mode', (
        SELECT jsonb_object_agg(mode, stats) FROM (
            SELECT modes.mode, jsonb_build_object(
                'total_matches', count(mp.id),
                'first_place', count(*) FILTER (WHERE mp.final_rank = 1),
                'second_place', count(*) FILTER (WHERE mp.final_rank = 2),
                'third_place', count(*) FILTER (WHERE mp.final_rank = 3),
                'fourth_place', count(*) FILTER (WHERE mp.final_rank = 4),
                'total_score', coalesce(sum(mp.final_score), 0)
            ) AS stats
            FROM (VALUES ('online'), ('friend'), ('practice')) AS modes(mode)
            LEFT JOIN public.matches m ON m.match_type = modes.mode AND m.status = 'completed'
            LEFT JOIN public.match_players mp ON mp.match_id = m.id AND mp.player_id = p_player_id AND NOT mp.is_abandoned AND NOT mp.is_ai AND mp.final_rank IS NOT NULL
            GROUP BY modes.mode
        ) s
    ), 'history', (
        SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.ended_at DESC), '[]'::jsonb)
        FROM (
            SELECT mp.match_id, mp.final_rank, mp.final_score, mp.reward, mp.is_abandoned, m.ended_at,
                jsonb_build_object('game_mode', m.game_mode, 'match_type', m.match_type) AS matches
            FROM public.match_players mp JOIN public.matches m ON m.id = mp.match_id
            WHERE mp.player_id = p_player_id AND NOT mp.is_ai AND m.status = 'completed'
            ORDER BY m.ended_at DESC LIMIT 100
        ) h
    ));
$$;
REVOKE ALL ON FUNCTION public.get_mode_statistics(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_mode_statistics(uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.complete_match(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_match(uuid,jsonb) TO service_role;
COMMIT;
