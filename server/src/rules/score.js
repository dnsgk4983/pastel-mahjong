function round_up_100(value) {
    return Math.ceil(value / 100) * 100;
}

function calculate_base_points(
    han,
    fu,
    yakuman = 0,
    options = {}
) {
    if (!Number.isInteger(yakuman) || yakuman < 0) {
        throw new Error("잘못된 역만 배수입니다.");
    }

    if (yakuman > 0) {
        return {
            base_points: 8000 * yakuman,
            limit: "yakuman",
            limit_name: yakuman === 1
                ? "역만"
                : `${yakuman}배 역만`
        };
    }

    if (!Number.isInteger(han) || han <= 0) {
        throw new Error("잘못된 판수입니다.");
    }

    if (!Number.isInteger(fu) || fu < 20) {
        throw new Error("잘못된 부수입니다.");
    }

    if (han >= 13) {
        if (options.kazoe_yakuman === false) {
            return {
                base_points: 6000,
                limit: "sanbaiman",
                limit_name: "삼배만"
            };
        }

        return {
            base_points: 8000,
            limit: "kazoe_yakuman",
            limit_name: "헤아림 역만"
        };
    }

    if (han >= 11) {
        return {
            base_points: 6000,
            limit: "sanbaiman",
            limit_name: "삼배만"
        };
    }

    if (han >= 8) {
        return {
            base_points: 4000,
            limit: "baiman",
            limit_name: "배만"
        };
    }

    if (han >= 6) {
        return {
            base_points: 3000,
            limit: "haneman",
            limit_name: "하네만"
        };
    }

    const base_points =
        fu * Math.pow(2, han + 2);

    const is_kiriage =
        options.kiriage_mangan === true &&
        (
            (han === 4 && fu === 30) ||
            (han === 3 && fu === 60)
        );

    if (
        han >= 5 ||
        base_points >= 2000 ||
        is_kiriage
    ) {
        return {
            base_points: 2000,
            limit: "mangan",
            limit_name: "만관"
        };
    }

    return {
        base_points: base_points,
        limit: "normal",
        limit_name: null
    };
}

function calculate_score({
    han,
    fu,
    yakuman = 0,
    is_dealer = false,
    type = "ron",
    honba = 0,
    riichi_sticks = 0,
    options = {}
}) {
    if (type !== "ron" && type !== "tsumo") {
        throw new Error("잘못된 화료 방식입니다.");
    }

    if (!Number.isInteger(honba) || honba < 0) {
        throw new Error("잘못된 본장 수입니다.");
    }

    if (
        !Number.isInteger(riichi_sticks) ||
        riichi_sticks < 0
    ) {
        throw new Error("잘못된 공탁금 수입니다.");
    }

    const base = calculate_base_points(
        han,
        fu,
        yakuman,
        options
    );

    const base_points = base.base_points;

    const riichi_bonus = riichi_sticks * 1000;

    let ron_payment = 0;

    let dealer_payment = 0;

    let non_dealer_payment = 0;

    let hand_points = 0;

    let payment_total = 0;

    if (type === "ron") {
        hand_points = round_up_100(
            base_points * (is_dealer ? 6 : 4)
        );

        ron_payment = hand_points + honba * 300;

        payment_total = ron_payment;
    } else if (is_dealer) {
        const payment = round_up_100(
            base_points * 2
        );

        hand_points = payment * 3;

        non_dealer_payment =
            payment + honba * 100;

        payment_total =
            non_dealer_payment * 3;
    } else {
        const dealer_base = round_up_100(
            base_points * 2
        );

        const non_dealer_base = round_up_100(
            base_points
        );

        hand_points =
            dealer_base + non_dealer_base * 2;

        dealer_payment =
            dealer_base + honba * 100;

        non_dealer_payment =
            non_dealer_base + honba * 100;

        payment_total =
            dealer_payment + non_dealer_payment * 2;
    }

    return {
        type: type,
        is_dealer: is_dealer,
        han: han,
        fu: fu,
        yakuman: yakuman,
        base_points: base_points,
        limit: base.limit,
        limit_name: base.limit_name,
        ron_payment: ron_payment,
        dealer_payment: dealer_payment,
        non_dealer_payment: non_dealer_payment,
        hand_points: hand_points,
        honba_bonus: honba * 300,
        riichi_bonus: riichi_bonus,
        payment_total: payment_total,
        total_points: payment_total + riichi_bonus
    };
}

module.exports = {
    round_up_100,
    calculate_base_points,
    calculate_score
};