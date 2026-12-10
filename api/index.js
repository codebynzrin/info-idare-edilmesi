'use strict';

// Vercel serverless giriş nöqtəsi.
// Express tətbiqini bir funksiya kimi işlədir və MongoDB bağlantısını
// instansiyalar arasında təkrar istifadə edir.

const mongoose = require('mongoose');
const app = require('../src/app');
const { connectDatabase } = require('../src/config/db');
const { MONGODB_URI } = require('../src/config/env');

let connecting = null;

async function ensureDatabase() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connecting) {
    connecting = connectDatabase(MONGODB_URI).catch((error) => {
      connecting = null;
      throw error;
    });
  }

  await connecting;
}

module.exports = async (req, res) => {
  try {
    await ensureDatabase();
  } catch (error) {
    console.error('❌ Baza bağlantısı alınmadı:', error.message);

    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        success: false,
        message:
          'Baza bağlantısı yoxdur. MONGODB_URI dəyərini yoxlayın (Vercel-də mühit dəyişəni).',
      })
    );
    return;
  }

  return app(req, res);
};
