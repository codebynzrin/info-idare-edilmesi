'use strict';

const mongoose = require('mongoose');

/**
 * Hər analiz işə salınmasının yekun göstəriciləri.
 * İstifadəçiyə "son analiz nə vaxt aparıldı" məlumatını vermək üçün saxlanılır.
 */
const analysisRunSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    summary: {
      totalRecords: { type: Number, default: 0 },
      completeRecords: { type: Number, default: 0 },
      incompleteRecords: { type: Number, default: 0 },
      duplicateRecords: { type: Number, default: 0 },
      duplicateGroups: { type: Number, default: 0 },
      correctRecords: { type: Number, default: 0 },
      qualityScore: { type: Number, default: null },
    },
    durationMs: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

analysisRunSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('AnalysisRun', analysisRunSchema);
