'use strict';

require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = Number(process.env.PORT) || 3000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/melumat_nezareti';

let JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  if (NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET təyin olunmayıb. İstehsal mühitində .env faylında mütləq qeyd edilməlidir.'
    );
  }

  JWT_SECRET = 'dev-only-insecure-secret-change-me';
  console.warn(
    '⚠️  JWT_SECRET tapılmadı — yalnız inkişaf üçün nəzərdə tutulmuş müvəqqəti açar istifadə olunur.'
  );
}

module.exports = {
  NODE_ENV,
  IS_PRODUCTION: NODE_ENV === 'production',
  PORT,
  MONGODB_URI,
  JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  AUTH_COOKIE_NAME: 'token',
};
