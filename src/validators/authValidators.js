'use strict';

const { body } = require('express-validator');
const {
  normalizeName,
  normalizePhone,
  isNameValid,
  isStrongPassword,
} = require('../utils/validators');

const registerValidator = [
  body('firstName')
    .customSanitizer(normalizeName)
    .custom((value) => isNameValid(value))
    .withMessage('Ad ən azı 2 hərfdən ibarət olmalı və yalnız hərflərdən təşkil olunmalıdır.'),

  body('lastName')
    .customSanitizer(normalizeName)
    .custom((value) => isNameValid(value))
    .withMessage('Soyad ən azı 2 hərfdən ibarət olmalı və yalnız hərflərdən təşkil olunmalıdır.'),

  body('email')
    .customSanitizer((value) => String(value || '').trim().toLowerCase())
    .notEmpty()
    .withMessage('E-poçt ünvanı tələb olunur.')
    .isEmail()
    .withMessage('Düzgün e-poçt ünvanı daxil edin.')
    .isLength({ max: 120 })
    .withMessage('E-poçt 120 simvoldan çox ola bilməz.'),

  body('phone')
    .customSanitizer(normalizePhone)
    .custom((value) => value !== null)
    .withMessage('Düzgün Azərbaycan telefon nömrəsi daxil edin (məs. 0501234567).'),

  body('password')
    .notEmpty()
    .withMessage('Şifrə tələb olunur.')
    .custom((value) => isStrongPassword(value))
    .withMessage('Şifrə ən azı 8 simvol olmalı, hərf və rəqəm ehtiva etməlidir.'),

  body('confirmPassword')
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Şifrələr bir-biri ilə uyğun gəlmir.'),
];

const loginValidator = [
  body('email')
    .customSanitizer((value) => String(value || '').trim().toLowerCase())
    .notEmpty()
    .withMessage('E-poçt ünvanı tələb olunur.')
    .isEmail()
    .withMessage('Düzgün e-poçt ünvanı daxil edin.'),

  body('password')
    .notEmpty()
    .withMessage('Şifrə tələb olunur.')
    .isLength({ min: 1, max: 200 })
    .withMessage('Şifrə düzgün deyil.'),
];

module.exports = { registerValidator, loginValidator };
