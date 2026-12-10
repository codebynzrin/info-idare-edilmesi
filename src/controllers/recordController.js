'use strict';

const mongoose = require('mongoose');
const CustomerRecord = require('../models/CustomerRecord');
const {
  parseSpreadsheet,
  buildImportRecords,
  MAX_ROWS,
} = require('../utils/spreadsheetImport');

const NOT_FOUND_MESSAGE = 'Belə bir məlumat qeydi tapılmadı.';

function parseBody(body = {}) {
  return {
    firstName: body.firstName,
    lastName: body.lastName,
    email: body.email,
    phone: body.phone,
    address: body.address || '',
    note: body.note || '',
  };
}

function isValidId(id) {
  return mongoose.isValidObjectId(id);
}

/**
 * GET /api/records
 * Yalnız daxil olmuş istifadəçinin öz qeydləri.
 */
async function listRecords(req, res, next) {
  try {
    const records = await CustomerRecord.find({ owner: req.user._id }).sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: records.length,
      records: records.map((record) => record.toClientJSON()),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/records/:id
 */
async function getRecord(req, res, next) {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ success: false, message: NOT_FOUND_MESSAGE });
    }

    const record = await CustomerRecord.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!record) {
      return res.status(404).json({ success: false, message: NOT_FOUND_MESSAGE });
    }

    return res.status(200).json({ success: true, record: record.toClientJSON() });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/records
 */
async function createRecord(req, res, next) {
  try {
    const record = await CustomerRecord.create({
      ...parseBody(req.body),
      owner: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Yeni məlumat uğurla əlavə edildi.',
      record: record.toClientJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/records/:id
 */
async function updateRecord(req, res, next) {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ success: false, message: NOT_FOUND_MESSAGE });
    }

    const record = await CustomerRecord.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!record) {
      return res.status(404).json({ success: false, message: NOT_FOUND_MESSAGE });
    }

    Object.assign(record, parseBody(req.body));
    await record.save();

    return res.status(200).json({
      success: true,
      message: 'Məlumat uğurla yeniləndi.',
      record: record.toClientJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/records/:id
 */
async function deleteRecord(req, res, next) {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ success: false, message: NOT_FOUND_MESSAGE });
    }

    const record = await CustomerRecord.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!record) {
      return res.status(404).json({ success: false, message: NOT_FOUND_MESSAGE });
    }

    return res.status(200).json({
      success: true,
      message: 'Məlumat silindi.',
      id: record._id.toString(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/records/import
 * Excel/CSV faylından toplu məlumat yükləmə.
 * Fayl xam (binary) gövdə kimi gəlir, adı ?filename= sorğu parametrindədir.
 */
async function importRecords(req, res, next) {
  try {
    const buffer = Buffer.isBuffer(req.body) ? req.body : null;

    if (!buffer || buffer.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Fayl göndərilmədi. Zəhmət olmasa CSV və ya Excel faylı seçin.',
      });
    }

    let rows;

    try {
      rows = parseSpreadsheet(buffer, req.query.filename);
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Faylı oxumaq mümkün olmadı.',
      });
    }

    const result = buildImportRecords(rows);

    if (result.records.length === 0) {
      return res.status(422).json({
        success: false,
        message:
          result.total === 0
            ? 'Faylda məlumat sətri tapılmadı.'
            : 'Faylda düzgün məlumat sətri tapılmadı. Səhvləri düzəldin və yenidən yükləyin.',
        imported: 0,
        failed: result.errors.length,
        total: result.total,
        maxRows: MAX_ROWS,
        errors: result.errors,
      });
    }

    if (result.records.length > MAX_ROWS) {
      return res.status(422).json({
        success: false,
        message: `Bir dəfəyə ən çoxu ${MAX_ROWS} sətir yükləmək olar.`,
      });
    }

    const created = await CustomerRecord.insertMany(
      result.records.map((record) => ({ ...record, owner: req.user._id }))
    );

    return res.status(201).json({
      success: true,
      message: `${created.length} məlumat uğurla əlavə edildi.`,
      imported: created.length,
      failed: result.errors.length,
      total: result.total,
      errors: result.errors,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listRecords,
  getRecord,
  createRecord,
  updateRecord,
  deleteRecord,
  importRecords,
};
