'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');

const { register, login, logout, me } = require('../controllers/authController');
const { registerValidator, loginValidator } = require('../validators/authValidators');
const { validateRequest } = require('../middleware/validate');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Çox sayda cəhd edildi. Zəhmət olmasa bir az sonra yenidən yoxlayın.',
  },
});

router.post('/register', authLimiter, registerValidator, validateRequest, register);
router.post('/login', authLimiter, loginValidator, validateRequest, login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);

module.exports = router;
