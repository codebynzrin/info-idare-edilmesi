'use strict';

const { body } = require('express-validator');
const { normalizeName, normalizePhone, isNameValid } = require('../utils/validators');

/**
 * Telefon üçün yumşaq yoxlama: düzgün Azərbaycan formatı tanınarsa vahid
 * formata (+994XXXXXXXXX) gətirilir, tanınmazsa olduğu kimi saxlanılır.
 * Beləliklə təkrar aşkarlanması müxtəlif formatları da tutur.
 */
function sanitizeLoosePhone(value) {
  const raw = String(value ?? '').trim().replace(/\s+/g, ' ');
  return normalizePhone(raw) || raw;
}

function digitCount(value) {
  return String(value ?? '').replace(/\D/g, '').length;
}

const recordValidator = [
  body('firstName')
    .customSanitizer(normalizeName)
    .custom((value) => isNameValid(value))
    .withMessage('Ad ən azı 2 hərfdən ibarət olmalı və yalnız hərflərdən təşkil olunmalıdır.'),

  body('lastName')
    .customSanitizer(normalizeName)
    .custom((value) => isNameValid(value))
    .withMessage('Soyad ən azı 2 hərfdən ibarət olmalı və yalnız hərflərdən təşkil olunmalıdır.'),

  body('email')
    .customSanitizer((value) => String(value ?? '').trim().toLowerCase())
    .notEmpty()
    .withMessage('E-poçt ünvanı tələb olunur.')
    .isEmail()
    .withMessage('Düzgün e-poçt ünvanı daxil edin.')
    .isLength({ max: 120 })
    .withMessage('E-poçt 120 simvoldan çox ola bilməz.'),

  body('phone')
    .customSanitizer(sanitizeLoosePhone)
    .notEmpty()
    .withMessage('Telefon nömrəsi tələb olunur.')
    .custom((value) => digitCount(value) >= 7 && digitCount(value) <= 15)
    .withMessage('Telefon nömrəsi 7-15 rəqəmdən ibarət olmalıdır (məs. 0501234567).'),

  body('address')
    .optional({ values: 'falsy' })
    .customSanitizer((value) => String(value ?? '').trim())
    .isLength({ max: 200 })
    .withMessage('Ünvan 200 simvoldan çox ola bilməz.'),

  body('note')
    .optional({ values: 'falsy' })
    .customSanitizer((value) => String(value ?? '').trim())
    .isLength({ max: 500 })
    .withMessage('Əlavə məlumat 500 simvoldan çox ola bilməz.'),
];

module.exports = { recordValidator };
