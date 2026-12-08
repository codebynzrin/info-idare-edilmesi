'use strict';

/**
 * Analiz nəticələrini Excel (.xlsx) faylına çevirir.
 * Natamam və təkrar siyahılar ayrı vərəqlərdə yazılır.
 */

const { buildWorkbook } = require('../utils/xlsx');

const SEVERITY_LABELS = {
  critical: 'Kritik (vacib sahə)',
  warning: 'Tövsiyə (əlavə sahə)',
};

function formatDateTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (number) => String(number).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function issueText(item) {
  const parts = [];

  if (item.missingFields?.length) {
    parts.push(`Çatışmır: ${item.missingFields.map((field) => field.label).join(', ')}`);
  }

  if (item.invalidFields?.length) {
    parts.push(
      `Yanlış format: ${item.invalidFields.map((field) => field.label).join(', ')}`
    );
  }

  return parts.join(' | ');
}

function summarySheet(analysis, user, generatedAt) {
  const { summary } = analysis;

  return {
    name: 'Xülasə',
    columns: [
      { header: 'Göstərici', width: 34 },
      { header: 'Dəyər', width: 30 },
    ],
    rows: [
      ['Analizi aparan istifadəçi', user ? `${user.firstName} ${user.lastName}`.trim() : ''],
      ['Hesab e-poçtu', user?.email || ''],
      ['Hesabatın yaradılma vaxtı', formatDateTime(generatedAt)],
      ['Ümumi məlumat', summary.totalRecords],
      ['Natamam məlumat', summary.incompleteRecords],
      ['Təkrar qeyd', summary.duplicateRecords],
      ['Təkrar qrupu', summary.duplicateGroups],
      ['Düzgün məlumat', summary.correctRecords],
      ['Keyfiyyət balı (%)', summary.qualityScore === null ? '' : summary.qualityScore],
      ['Eyni e-poçt (qrup)', analysis.duplicateStats?.byEmail?.groups ?? 0],
      ['Eyni telefon (qrup)', analysis.duplicateStats?.byPhone?.groups ?? 0],
      ['Ad və soyad uyğunluğu (qrup)', analysis.duplicateStats?.byName?.groups ?? 0],
    ],
  };
}

function incompleteSheet(analysis) {
  return {
    name: 'Natamam',
    columns: [
      { header: 'Ad, soyad', width: 26 },
      { header: 'E-poçt', width: 30 },
      { header: 'Telefon', width: 18 },
      { header: 'Çatışmayan / yanlış sahələr', width: 44 },
      { header: 'Səviyyə', width: 22 },
    ],
    rows: analysis.incomplete.map((item) => [
      item.fullName,
      item.email,
      item.phone,
      issueText(item),
      SEVERITY_LABELS[item.severity] || item.severity,
    ]),
  };
}

function duplicateSheet(analysis) {
  const rows = [];

  (analysis.duplicates || []).forEach((group, groupIndex) => {
    const criteria = group.matchedFields.map((field) => field.label).join(', ');

    group.records.forEach((record) => {
      rows.push([
        groupIndex + 1,
        group.label,
        criteria,
        group.count,
        record.fullName,
        record.email,
        record.phone,
        record.address,
        record.note,
      ]);
    });
  });

  return {
    name: 'Təkrar',
    columns: [
      { header: 'Qrup №', width: 10 },
      { header: 'Qrup adı', width: 26 },
      { header: 'Uyğunluq meyarı', width: 24 },
      { header: 'Qrupdakı qeyd sayı', width: 14 },
      { header: 'Ad, soyad', width: 26 },
      { header: 'E-poçt', width: 30 },
      { header: 'Telefon', width: 18 },
      { header: 'Ünvan', width: 34 },
      { header: 'Əlavə məlumat', width: 30 },
    ],
    rows,
  };
}

function buildAnalysisWorkbook(analysis, options = {}) {
  const { user = null, generatedAt = new Date() } = options;

  return buildWorkbook([
    summarySheet(analysis, user, generatedAt),
    incompleteSheet(analysis),
    duplicateSheet(analysis),
  ]);
}

function exportFileName(date = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `analiz-neticeleri-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}.xlsx`;
}

module.exports = { buildAnalysisWorkbook, exportFileName };
