'use strict';

/**
 * Natamam və təkrarlanan məlumatların aşkarlanması.
 *
 * Natamam: boş və ya yanlış formatlı sahəsi olan qeyd. Ad, soyad, e-poçt və
 * telefon "vacib" (kritik), ünvan və əlavə məlumat isə "tövsiyə olunan" sayılır.
 *
 * Təkrar: e-poçt, telefon və ya ad+soyad üzrə eyni olan qeydlər. Üst-üstə düşən
 * qruplar birləşdirilir ki, eyni qeyd iki dəfə sayılmasın.
 */

const ESSENTIAL_FIELDS = ['firstName', 'lastName', 'email', 'phone'];

const FIELD_LABELS = {
  firstName: 'Ad',
  lastName: 'Soyad',
  email: 'E-poçt',
  phone: 'Telefon',
  address: 'Ünvan',
  note: 'Əlavə məlumat',
};

const FIELD_ORDER = Object.keys(FIELD_LABELS);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

function text(value) {
  return String(value ?? '').trim();
}

function emailKey(value) {
  return text(value).toLowerCase();
}

function phoneKey(value) {
  const digits = text(value).replace(/\D/g, '');
  if (digits.length < 7) return '';
  // Ölkə kodu / aparıcı sıfır fərqini aradan qaldırır.
  return digits.slice(-9);
}

function nameKey(record) {
  const firstName = text(record.firstName);
  const lastName = text(record.lastName);
  if (!firstName && !lastName) return '';

  return `${firstName} ${lastName}`.toLowerCase().replace(/\s+/g, ' ').trim();
}

function isValidEmail(value) {
  return EMAIL_PATTERN.test(value);
}

function isValidPhone(value) {
  const digits = text(value).replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Bir qeydin bütün problemlərini toplayır.
 */
function collectIssues(record) {
  const missing = [];
  const invalid = [];

  FIELD_ORDER.forEach((field) => {
    const value = text(record[field]);
    const essential = ESSENTIAL_FIELDS.includes(field);

    if (!value) {
      missing.push({ field, label: FIELD_LABELS[field], essential });
      return;
    }

    if (field === 'email' && !isValidEmail(value)) {
      invalid.push({
        field,
        label: FIELD_LABELS[field],
        essential,
        message: 'E-poçt ünvanının formatı yanlışdır.',
      });
    }

    if (field === 'phone' && !isValidPhone(value)) {
      invalid.push({
        field,
        label: FIELD_LABELS[field],
        essential,
        message: 'Telefon nömrəsinin formatı yanlışdır.',
      });
    }
  });

  return { missing, invalid };
}

function buildIndex(records, keyFn) {
  const index = new Map();

  records.forEach((record, position) => {
    const key = keyFn(record);
    if (!key) return;
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(position);
  });

  return index;
}

function createUnionFind(size) {
  const parent = Array.from({ length: size }, (_, i) => i);

  function find(i) {
    let root = i;
    while (parent[root] !== root) root = parent[root];
    while (parent[i] !== root) {
      const next = parent[i];
      parent[i] = root;
      i = next;
    }
    return root;
  }

  function union(a, b) {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  }

  return { find, union };
}

/**
 * Qrup daxilində verilmiş açar üzrə eynilik varmı?
 */
function hasDuplicateKey(groupRecords, keyFn) {
  const seen = new Set();

  for (const record of groupRecords) {
    const key = keyFn(record);
    if (!key) continue;
    if (seen.has(key)) return true;
    seen.add(key);
  }

  return false;
}

function recordId(record) {
  return record._id ? record._id.toString() : String(record.id);
}

function fullNameOf(record) {
  return `${text(record.firstName)} ${text(record.lastName)}`.trim() || 'Adsız qeyd';
}

function analyzeRecords(records) {
  const total = records.length;
  const startedAt = Date.now();

  // ---------------- Natamam məlumatlar ----------------
  const incomplete = [];

  records.forEach((record) => {
    const { missing, invalid } = collectIssues(record);
    if (missing.length === 0 && invalid.length === 0) return;

    const essentialMissing = missing.filter((item) => item.essential).length;
    const essentialInvalid = invalid.filter((item) => item.essential).length;
    const critical = essentialMissing + essentialInvalid > 0;

    incomplete.push({
      id: recordId(record),
      fullName: fullNameOf(record),
      email: text(record.email),
      phone: text(record.phone),
      missingFields: missing,
      invalidFields: invalid,
      essentialCount: essentialMissing + essentialInvalid,
      optionalCount: missing.length - essentialMissing,
      severity: critical ? 'critical' : 'warning',
      updatedAt: record.updatedAt,
    });
  });

  // Kritik problemlər əvvəldə.
  incomplete.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return b.missingFields.length - a.missingFields.length;
  });

  // ---------------- Təkrar məlumatlar ----------------
  const { find, union } = createUnionFind(total);

  const indexes = [
    buildIndex(records, (record) => emailKey(record.email)),
    buildIndex(records, (record) => phoneKey(record.phone)),
    buildIndex(records, (record) => nameKey(record)),
  ];

  indexes.forEach((index) => {
    index.forEach((positions) => {
      for (let i = 1; i < positions.length; i += 1) {
        union(positions[0], positions[i]);
      }
    });
  });

  const grouped = new Map();

  records.forEach((record, position) => {
    const root = find(position);
    if (!grouped.has(root)) grouped.set(root, []);
    grouped.get(root).push(record);
  });

  const duplicates = [];

  grouped.forEach((groupRecords) => {
    if (groupRecords.length < 2) return;

    const matchedFields = [];

    if (hasDuplicateKey(groupRecords, (record) => emailKey(record.email))) {
      matchedFields.push({ field: 'email', label: FIELD_LABELS.email });
    }

    if (hasDuplicateKey(groupRecords, (record) => phoneKey(record.phone))) {
      matchedFields.push({ field: 'phone', label: FIELD_LABELS.phone });
    }

    if (hasDuplicateKey(groupRecords, nameKey)) {
      matchedFields.push({ field: 'name', label: 'Ad və soyad' });
    }

    duplicates.push({
      id: recordId(groupRecords[0]),
      label: fullNameOf(groupRecords[0]),
      matchedFields,
      count: groupRecords.length,
      records: groupRecords.map((record) => ({
        id: recordId(record),
        firstName: text(record.firstName),
        lastName: text(record.lastName),
        fullName: fullNameOf(record),
        email: text(record.email),
        phone: text(record.phone),
        address: text(record.address),
        note: text(record.note),
        updatedAt: record.updatedAt,
      })),
    });
  });

  duplicates.sort((a, b) => b.count - a.count);

  const duplicateIds = new Set();
  duplicates.forEach((group) => group.records.forEach((record) => duplicateIds.add(record.id)));

  // Uyğunluq növünə görə bölgü (e-poçt / telefon / ad-soyad).
  const duplicateStats = {
    byEmail: { groups: 0, records: 0 },
    byPhone: { groups: 0, records: 0 },
    byName: { groups: 0, records: 0 },
  };

  duplicates.forEach((group) => {
    group.matchedFields.forEach((match) => {
      const key = match.field === 'name' ? 'byName' : match.field === 'email' ? 'byEmail' : 'byPhone';
      duplicateStats[key].groups += 1;
      duplicateStats[key].records += group.count;
    });
  });

  // ---------------- Yekun göstəricilər ----------------
  const incompleteIds = new Set(incomplete.map((item) => item.id));
  const duplicateRecords = duplicateIds.size;

  let correctRecords = 0;
  let completeRecords = 0;

  records.forEach((record) => {
    const id = recordId(record);
    if (!incompleteIds.has(id)) completeRecords += 1;
    if (!incompleteIds.has(id) && !duplicateIds.has(id)) correctRecords += 1;
  });

  const totalCells = total * FIELD_ORDER.length;
  const filledCells = records.reduce(
    (sum, record) => sum + FIELD_ORDER.filter((field) => text(record[field])).length,
    0
  );

  return {
    summary: {
      totalRecords: total,
      completeRecords,
      incompleteRecords: incomplete.length,
      duplicateRecords,
      duplicateGroups: duplicates.length,
      correctRecords,
      qualityScore: totalCells === 0 ? null : Math.round((filledCells / totalCells) * 100),
      durationMs: Date.now() - startedAt,
    },
    duplicateStats,
    incomplete,
    duplicates,
  };
}

module.exports = { analyzeRecords, FIELD_LABELS, ESSENTIAL_FIELDS };
