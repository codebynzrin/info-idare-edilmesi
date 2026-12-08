'use strict';

const User = require('../models/User');
const { signAuthToken, setAuthCookie, clearAuthCookie } = require('../utils/token');

const DUPLICATE_EMAIL_MESSAGE = 'Bu e-poçt ünvanı ilə artıq qeydiyyatdan keçilib.';
const DUPLICATE_PHONE_MESSAGE = 'Bu telefon nömrəsi ilə artıq qeydiyyatdan keçilib.';

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const { firstName, lastName, email, phone, password } = req.body;

    const existing = await User.findOne({
      $or: [{ email }, { phone }],
    }).select('email phone');

    if (existing) {
      const isEmailTaken = existing.email === email;
      return res.status(409).json({
        success: false,
        message: isEmailTaken ? DUPLICATE_EMAIL_MESSAGE : DUPLICATE_PHONE_MESSAGE,
        errors: [
          {
            field: isEmailTaken ? 'email' : 'phone',
            message: isEmailTaken ? DUPLICATE_EMAIL_MESSAGE : DUPLICATE_PHONE_MESSAGE,
          },
        ],
      });
    }

    const user = await User.create({
      firstName,
      lastName,
      email,
      phone,
      password,
      lastLoginAt: new Date(),
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      success: true,
      message: 'Qeydiyyat uğurla tamamlandı. Şəxsi panelinizə xoş gəlmisiniz!',
      user: user.toPublicJSON(),
    });
  } catch (error) {
    if (error?.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] || 'email';
      const message =
        field === 'phone' ? DUPLICATE_PHONE_MESSAGE : DUPLICATE_EMAIL_MESSAGE;

      return res.status(409).json({
        success: false,
        message,
        errors: [{ field, message }],
      });
    }

    return next(error);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'E-poçt və ya şifrə yanlışdır.',
      });
    }

    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'E-poçt və ya şifrə yanlışdır.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Sistemə uğurla daxil oldunuz.',
      user: user.toPublicJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/logout
 */
function logout(req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Sistemdən çıxış edildi.',
  });
}

/**
 * GET /api/auth/me
 */
function me(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toPublicJSON(),
  });
}

module.exports = { register, login, logout, me };
