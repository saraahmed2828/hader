const ADMIN_COOKIE_NAME = 'hader_admin_session';

/**
 * Middleware to verify signed httpOnly admin session cookie.
 */
function requireAdmin(req, res, next) {
  if (!req.signedCookies || req.signedCookies[ADMIN_COOKIE_NAME] !== 'authenticated') {
    return res.status(401).json({
      message: 'غير مصرح لك بالوصول. يرجى تسجيل الدخول أولاً',
    });
  }
  return next();
}

module.exports = {
  ADMIN_COOKIE_NAME,
  requireAdmin,
};
