'use strict';

const { validationResult } = require('express-validator');

/**
 * express-validator nəticələrini yığcam JSON formasına çevirir.
 */
function validateRequest(req, res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((error) => ({
    field: error.path,
    message: error.msg,
  }));

  return res.status(422).json({
    success: false,
    message: 'Daxil edilən məlumatlar düzgün deyil. Zəhmət olmasa yoxlayın.',
    errors,
  });
}

module.exports = { validateRequest };
