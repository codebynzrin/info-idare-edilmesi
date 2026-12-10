'use strict';

const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validate');
const { recordValidator } = require('../validators/recordValidators');
const {
  listRecords,
  getRecord,
  createRecord,
  updateRecord,
  deleteRecord,
  importRecords,
} = require('../controllers/recordController');

const router = express.Router();

/**
 * Yanlış formatlı ID üçün 404 — gövdə validasiyasından əvvəl.
 */
function validateRecordId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({
      success: false,
      message: 'Belə bir məlumat qeydi tapılmadı.',
    });
  }

  return next();
}

// Bütün qeyd əməliyyatları yalnız giriş etmiş istifadəçilər üçündür.
router.use(requireAuth);

router.get('/', listRecords);
router.post('/', recordValidator, validateRequest, createRecord);

// Excel/CSV toplu yükləmə — fayl xam binar gövdə kimi qəbul edilir.
router.post(
  '/import',
  express.raw({ type: () => true, limit: '4mb' }),
  importRecords
);
router.get('/:id', validateRecordId, getRecord);
router.put('/:id', validateRecordId, recordValidator, validateRequest, updateRecord);
router.delete('/:id', validateRecordId, deleteRecord);

module.exports = router;
