const COOKIE_NAME = "cowrite_session";

function getCookieOptions() {
  const sameSite = process.env.COOKIE_SAME_SITE || "lax";
  const secure =
    process.env.COOKIE_SECURE === "true" ||
    (process.env.NODE_ENV === "production" && sameSite === "none");

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, getCookieOptions());
}

function clearAuthCookie(res) {
  const { maxAge, ...clearOptions } = getCookieOptions();
  res.clearCookie(COOKIE_NAME, clearOptions);
}

module.exports = {
  COOKIE_NAME,
  setAuthCookie,
  clearAuthCookie
};
