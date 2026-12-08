'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const CustomerRecord = require('../models/CustomerRecord');
const AnalysisRun = require('../models/AnalysisRun');
const { analyzeRecords } = require('../services/analysisService');
const {
  buildAnalysisWorkbook,
  exportFileName,
} = require('../services/analysisExportService');

const router = express.Router();

const MAX_SAVED_RUNS = 20;

async function getLastRun(userId) {
  const run = await AnalysisRun.findOne({ owner: userId }).sort({ createdAt: -1 });

  if (!run) return null;

  return {
    id: run._id.toString(),
    summary: run.summary,
    durationMs: run.durationMs,
    createdAt: run.createdAt,
  };
}

/**
 * GET /api/analysis
 * Cari vəziyyət üzrə analiz + son saxlanmış analiz vaxtı.
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const records = await CustomerRecord.find({ owner: req.user._id }).sort({ updatedAt: -1 });
    const analysis = analyzeRecords(records);
    const lastRun = await getLastRun(req.user._id);

    return res.status(200).json({ success: true, ...analysis, lastRun });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/analysis/run
 * Məlumatları yenidən analiz edir və nəticəni MongoDB-yə yazır.
 */
router.post('/run', requireAuth, async (req, res, next) => {
  try {
    const records = await CustomerRecord.find({ owner: req.user._id }).sort({ updatedAt: -1 });
    const analysis = analyzeRecords(records);

    const run = await AnalysisRun.create({
      owner: req.user._id,
      summary: {
        totalRecords: analysis.summary.totalRecords,
        completeRecords: analysis.summary.completeRecords,
        incompleteRecords: analysis.summary.incompleteRecords,
        duplicateRecords: analysis.summary.duplicateRecords,
        duplicateGroups: analysis.summary.duplicateGroups,
        correctRecords: analysis.summary.correctRecords,
        qualityScore: analysis.summary.qualityScore,
      },
      durationMs: analysis.summary.durationMs,
    });

    // Yalnız son 20 analiz saxlanılır.
    const stale = await AnalysisRun.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .skip(MAX_SAVED_RUNS)
      .select('_id');

    if (stale.length > 0) {
      await AnalysisRun.deleteMany({ _id: { $in: stale.map((item) => item._id) } });
    }

    return res.status(200).json({
      success: true,
      message: 'Məlumatlar yenidən analiz edildi.',
      ...analysis,
      lastRun: {
        id: run._id.toString(),
        summary: run.summary,
        durationMs: run.durationMs,
        createdAt: run.createdAt,
      },
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/analysis/export.xlsx
 * Analiz nəticələrini Excel faylı kimi yükləyir.
 * Natamam və təkrar siyahılar ayrı vərəqlərdə olur.
 */
router.get('/export.xlsx', requireAuth, async (req, res, next) => {
  try {
    const records = await CustomerRecord.find({ owner: req.user._id }).sort({ updatedAt: -1 });
    const analysis = analyzeRecords(records);
    const file = buildAnalysisWorkbook(analysis, { user: req.user, generatedAt: new Date() });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${exportFileName()}"`);
    res.setHeader('Content-Length', file.length);
    res.setHeader('Cache-Control', 'no-store');

    return res.status(200).send(file);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
