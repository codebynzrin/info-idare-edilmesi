'use strict';

const User = require('../models/User');
const { verifyAuthToken, AUTH_COOKIE_NAME } = require('../utils/token');

function extractToken(req) {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }

  return null;
}

/**
 * API sorğuları üçün: etibarsız sessiyada 401 qaytarır.
 */
async function requireAuth(req, res, next) {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Bu əməliyyat üçün sistemə daxil olmalısınız.',
    });
  }

  try {
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'İstifadəçi hesabı tapılmadı. Yenidən daxil olun.',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Sessiyanız bitib. Zəhmət olmasa yenidən daxil olun.',
    });
  }
}

/**
 * HTML səhifələri üçün: giriş yoxdursa login səhifəsinə yönləndirir.
 */
async function requirePageAuth(req, res, next) {
  const token = extractToken(req);

  if (!token) {
    return res.redirect('/login.html');
  }

  try {
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.redirect('/login.html');
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.redirect('/login.html');
  }
}

module.exports = { requireAuth, requirePageAuth, extractToken };
