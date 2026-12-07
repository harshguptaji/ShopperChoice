export const csrfProtection = (req, res, next) => {

    const safeMethods = ["GET", "HEAD", "OPTIONS"];

    if (safeMethods.includes(req.method)) {
        return next();
    }

    const origin = req.headers.origin;

    if (!origin || origin !== process.env.FRONTEND_URL) {
        return res.status(403).json({
            success: false,
            message: "Request origin is not allowed"
        });
    }

    next();
};