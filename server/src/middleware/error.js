function error_handler(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    const allowed_status = [
        400,
        401,
        403,
        404,
        409,
        413,
        429
    ];

    const status = allowed_status.includes(error.status)
        ? error.status
        : 500;

    if (status === 500) {
        console.error(
            "[SERVER ERROR]",
            error.code || error.name || "UNKNOWN"
        );
    }

    return res.status(status).json({
        success: false,
        message: status === 500
            ? "서버 오류가 발생했습니다."
            : error.type === "entity.parse.failed"
                ? "잘못된 요청 형식입니다."
                : error.message
    });
}

module.exports = {
    error_handler
};