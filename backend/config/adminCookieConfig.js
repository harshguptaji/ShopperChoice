
const baseCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax"
};


export const adminAccessCookieOptions = {
    ...baseCookieOptions,
    path: "/api/admin"
};


export const adminRefreshCookieOptions = {
    ...baseCookieOptions,
    path: "/api/admin/refresh"
};


export const ADMIN_ACCESS_COOKIE_MAX_AGE = 15 * 60 * 1000;


export const ADMIN_REFRESH_COOKIE_MAX_AGE = 8 * 60 * 60 * 1000;
