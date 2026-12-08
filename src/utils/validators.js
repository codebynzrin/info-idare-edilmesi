'use strict';

/**
 * Azərbaycan əlifbasını da qəbul edən ad/soyad yoxlaması.
 * Yalnız hərflər, boşluq, tire və apostrof icazə verilir.
 */
const NAME_PATTERN = /^[A-Za-zƏəÖöÜüĞğŞşÇçİıı\s'’-]+$/u;

const AZ_PHONE_PREFIXES = [
  '10', '12', '18', '20', '22', '26',
  '36', '40', '44', '50', '51', '55',
  '60', '70', '77', '99',
];

function normalizeName(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNameValid(value) {
  const name = normalizeName(value);
  if (name.length < 2 || name.length > 50) return false;
  if (!NAME_PATTERN.test(name)) return false;
  if (!/[A-Za-zƏəÖöÜüĞğŞşÇçİı]/.test(name)) return false;
  return true;
}

/**
 * Müxtəlif formatda daxil edilmiş nömrəni vahid formata gətirir: +994XXXXXXXXX
 * Qəbul edilən formatlar: 0501234567, 501234567, +994501234567, 00994501234567
 */
function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');

  let local = null;

  if (digits.length === 12 && digits.startsWith('994')) {
    local = digits.slice(3);
  } else if (digits.length === 13 && digits.startsWith('00994')) {
    local = digits.slice(5);
  } else if (digits.length === 10 && digits.startsWith('0')) {
    local = digits.slice(1);
  } else if (digits.length === 9) {
    local = digits;
  }

  if (!local || !/^\d{9}$/.test(local)) return null;

  const prefix = local.slice(0, 2);
  if (!AZ_PHONE_PREFIXES.includes(prefix)) return null;

  return `+994${local}`;
}

function isStrongPassword(value) {
  const password = String(value || '');
  if (password.length < 8) return false;
  if (!/[A-Za-z]/.test(password)) return false;
  if (!/\d/.test(password)) return false;
  return true;
}

function isValidEmail(value) {
  const email = String(value || '').trim();
  if (email.length > 120) return false;
  return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email);
}

module.exports = {
  normalizeName,
  normalizePhone,
  isNameValid,
  isStrongPassword,
  isValidEmail,
  NAME_PATTERN,
  AZ_PHONE_PREFIXES,
};
