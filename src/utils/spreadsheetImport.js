'use strict';

/**
 * CSV və .xlsx fayllarını oxuyub məlumat sətirlərinə çevirən köməkçi.
 *
 * Heç bir yeni npm paketi istifadə olunmur: .xlsx ZIP arxivdir, ona görə
 * sadə ZIP oxuyucusu (zlib inflate) və minimal XML oxuyucusu burada yazılıb.
 */

const zlib = require('zlib');
const {
  normalizeName,
  normalizePhone,
  isNameValid,
  isValidEmail,
} = require('./validators');

const MAX_ROWS = 3000;
const MAX_ERRORS = 100;

const DEFAULT_FIELDS = ['firstName', 'lastName', 'email', 'phone', 'address', 'note'];

const FIELD_ALIASES = {
  firstName: ['ad', 'adi', 'adı', 'firstname', 'first name', 'name', 'имя'],
  lastName: ['soyad', 'soyadi', 'soyadı', 'lastname', 'last name', 'surname', 'фамилия'],
  email: ['e-poct', 'e-poçt', 'epoct', 'email', 'e-mail', 'mail', 'poct', 'poçt'],
  phone: ['telefon', 'telefon nomresi', 'telefon nömrəsi', 'phone', 'mobile', 'tel', 'nomre', 'nömrə'],
  address: ['unvan', 'ünvan', 'address', 'seher', 'şəhər'],
  note: ['elave melumat', 'əlavə məlumat', 'qeyd', 'note', 'comment', 'serh', 'şərh'],
};

const FIELD_LABELS = {
  firstName: 'Ad',
  lastName: 'Soyad',
  email: 'E-poçt',
  phone: 'Telefon',
  address: 'Ünvan',
  note: 'Əlavə məlumat',
};

/* ------------------------------ CSV ------------------------------ */

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim()) || '';
  const candidates = [',', ';', '\t'].map((delimiter) => ({
    delimiter,
    count: firstLine.split(delimiter).length - 1,
  }));

  candidates.sort((a, b) => b.count - a.count);

  return candidates[0].count > 0 ? candidates[0].delimiter : ',';
}

function parseCsv(text) {
  const delimiter = detectDelimiter(text);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\r') {
      // nəzərə alınmır
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

/* ------------------------------ ZIP ------------------------------ */

function readZipEntries(buffer) {
  let endOffset = -1;
  const lowest = Math.max(0, buffer.length - 65558);

  for (let index = buffer.length - 22; index >= lowest; index -= 1) {
    if (buffer.readUInt32LE(index) === 0x06054b50) {
      endOffset = index;
      break;
    }
  }

  if (endOffset < 0) {
    throw new Error('Excel faylının strukturu tanınmadı. Fayl zədələnmiş ola bilər.');
  }

  const count = buffer.readUInt16LE(endOffset + 10);
  let offset = buffer.readUInt32LE(endOffset + 16);
  const entries = {};

  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) break;

    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);

    entries[name] = { method, compressedSize, localOffset };
    offset += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

function readZipFile(buffer, entry) {
  const local = entry.localOffset;

  if (buffer.readUInt32LE(local) !== 0x04034b50) {
    throw new Error('Excel faylının strukturu tanınmadı.');
  }

  const nameLength = buffer.readUInt16LE(local + 26);
  const extraLength = buffer.readUInt16LE(local + 28);
  const start = local + 30 + nameLength + extraLength;
  const data = buffer.subarray(start, start + entry.compressedSize);

  if (entry.method === 0) return Buffer.from(data);
  if (entry.method === 8) return zlib.inflateRawSync(data);

  throw new Error('Bu Excel faylında dəstəklənməyən sıxılma metodu var.');
}

/* ------------------------------ XML ------------------------------ */

function decodeXml(value) {
  return String(value)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function textOf(xml) {
  let text = '';

  String(xml).replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (_, value) => {
    text += decodeXml(value);
    return '';
  });

  return text;
}

function parseSharedStrings(xml) {
  const values = [];

  String(xml).replace(/<si\b[^>]*>([\s\S]*?)<\/si>/g, (_, body) => {
    values.push(textOf(body));
    return '';
  });

  return values;
}

function columnIndex(reference) {
  const letters = String(reference).replace(/[^A-Z]/g, '');
  let index = 0;

  for (const letter of letters) {
    index = index * 26 + (letter.charCodeAt(0) - 64);
  }

  return index - 1;
}

function parseSheet(xml, sharedStrings) {
  const rows = [];

  String(xml).replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g, (_, rowBody) => {
    const cells = [];
    let position = 0;

    rowBody.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (_, attrs, body) => {
      const refMatch = /r="([A-Z]+\d+)"/.exec(attrs);
      const typeMatch = /t="([^"]+)"/.exec(attrs);
      const index = refMatch ? columnIndex(refMatch[1]) : position;
      const inner = body || '';
      let value = '';

      if (typeMatch && typeMatch[1] === 'inlineStr') {
        value = textOf(inner);
      } else {
        const valueMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner);
        value = valueMatch ? decodeXml(valueMatch[1]) : '';

        if (typeMatch && typeMatch[1] === 's') {
          value = sharedStrings[Number(value)] ?? '';
        }
      }

      cells[index] = value;
      position = index + 1;
      return '';
    });

    for (let index = 0; index < cells.length; index += 1) {
      if (cells[index] === undefined) cells[index] = '';
    }

    rows.push(cells);
    return '';
  });

  return rows;
}

function parseXlsx(buffer) {
  const entries = readZipEntries(buffer);
  const names = Object.keys(entries);

  const sheetName =
    names.find((name) => name === 'xl/worksheets/sheet1.xml') ||
    names.find((name) => /^xl\/worksheets\/[^/]+\.xml$/.test(name));

  if (!sheetName) {
    throw new Error('Excel faylında vərəq tapılmadı.');
  }

  const sharedStrings = entries['xl/sharedStrings.xml']
    ? parseSharedStrings(readZipFile(buffer, entries['xl/sharedStrings.xml']).toString('utf8'))
    : [];

  const sheetXml = readZipFile(buffer, entries[sheetName]).toString('utf8');

  return parseSheet(sheetXml, sharedStrings);
}

/* ------------------------------ Başlıqlar ------------------------------ */

function normalizeHeader(value) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[.:;]+$/, '')
    .trim();
}

function fieldForHeader(value) {
  const header = normalizeHeader(value);
  if (!header) return null;

  const found = Object.keys(FIELD_ALIASES).find((field) =>
    FIELD_ALIASES[field].includes(header)
  );

  return found || null;
}

function detectMapping(firstRow) {
  const mapping = firstRow.map((cell) => fieldForHeader(cell));
  const matched = mapping.filter(Boolean);

  if (matched.length >= 2) {
    return { mapping, hasHeader: true };
  }

  return { mapping: DEFAULT_FIELDS.slice(), hasHeader: false };
}

/* ------------------------------ Yoxlama ------------------------------ */

function clean(value) {
  return String(value ?? '').replace(/\u00a0/g, ' ').trim();
}

function digitCount(value) {
  return String(value ?? '').replace(/\D/g, '').length;
}

function normalizeImportPhone(value) {
  const raw = clean(value).replace(/\s+/g, ' ');
  return normalizePhone(raw) || raw;
}

function buildRecord(cells, mapping) {
  const raw = { firstName: '', lastName: '', email: '', phone: '', address: '', note: '' };

  mapping.forEach((field, index) => {
    if (!field) return;
    raw[field] = clean(cells[index]);
  });

  const problems = [];
  const record = {
    firstName: normalizeName(raw.firstName),
    lastName: normalizeName(raw.lastName),
    email: raw.email.toLowerCase(),
    phone: normalizeImportPhone(raw.phone),
    address: raw.address,
    note: raw.note,
  };

  if (!isNameValid(record.firstName)) problems.push('Ad');
  if (!isNameValid(record.lastName)) problems.push('Soyad');
  if (!isValidEmail(record.email)) problems.push('E-poçt');
  if (digitCount(record.phone) < 7 || digitCount(record.phone) > 15) problems.push('Telefon');
  if (record.address.length > 200) problems.push('Ünvan (200 simvoldan çox)');
  if (record.note.length > 500) problems.push('Əlavə məlumat (500 simvoldan çox)');

  return { record, problems };
}

/* ------------------------------ Əsas funksiyalar ------------------------------ */

/**
 * Faylı iki ölçülü sətir massivinə çevirir.
 * @param {Buffer} buffer
 * @param {string} fileName
 * @returns {string[][]}
 */
function parseSpreadsheet(buffer, fileName) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Fayl boşdur.');
  }

  const name = String(fileName || '').toLowerCase();
  const isZip = buffer.length > 3 && buffer[0] === 0x50 && buffer[1] === 0x4b;

  if (name.endsWith('.xlsx') || name.endsWith('.xlsm') || isZip) {
    return parseXlsx(buffer);
  }

  if (name.endsWith('.xls')) {
    throw new Error('Köhnə .xls formatı dəstəklənmir. Faylı .xlsx və ya .csv kimi yadda saxlayın.');
  }

  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  return parseCsv(text);
}

/**
 * Sətirlərdən düzgün qeydləri və səhv sətirlərin siyahısını qurur.
 * @param {string[][]} rows
 * @returns {{records: object[], errors: {row: number, message: string}[], total: number}}
 */
function buildImportRecords(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const nonEmpty = list.filter((row) => Array.isArray(row) && row.some((cell) => clean(cell) !== ''));

  if (nonEmpty.length === 0) {
    return { records: [], errors: [], total: 0 };
  }

  const { mapping, hasHeader } = detectMapping(nonEmpty[0]);
  const dataRows = hasHeader ? nonEmpty.slice(1) : nonEmpty;

  const records = [];
  const errors = [];
  let total = 0;

  dataRows.forEach((cells, index) => {
    total += 1;

    // Excel sətir nömrəsi: başlıq varsa +2, yoxsa +1
    const rowNumber = hasHeader ? index + 2 : index + 1;

    if (total > MAX_ROWS) {
      return;
    }

    const { record, problems } = buildRecord(cells, mapping);

    if (problems.length > 0) {
      errors.push({ row: rowNumber, message: `${problems.join(', ')} düzgün deyil və ya boşdur.` });
      return;
    }

    records.push(record);
  });

  if (total > MAX_ROWS) {
    errors.push({
      row: MAX_ROWS + (hasHeader ? 2 : 1),
      message: `Bir dəfəyə ən çoxu ${MAX_ROWS} sətir yükləmək olar.`,
    });
  }

  return { records, errors: errors.slice(0, MAX_ERRORS), total: Math.min(total, MAX_ROWS) };
}

module.exports = {
  parseSpreadsheet,
  buildImportRecords,
  MAX_ROWS,
  MAX_ERRORS,
  FIELD_LABELS,
};
