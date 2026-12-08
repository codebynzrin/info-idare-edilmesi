'use strict';

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/authRoutes');
const recordRoutes = require('./routes/recordRoutes');
const analysisRoutes = require('./routes/analysisRoutes');
const { requirePageAuth } = require('./middleware/authMiddleware');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(cookieParser());

// --- API marşrutları ---
app.use('/api/auth', authRoutes);
app.use('/api/records', recordRoutes);
app.use('/api/analysis', analysisRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Belə bir API endpoint mövcud deyil.',
  });
});

// --- Şəxsi panel yalnız giriş etmiş istifadəçilər üçün ---
app.get(['/dashboard', '/dashboard.html'], requirePageAuth, (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'dashboard.html'));
});

// --- Statik fayllar (HTML, CSS, JS) ---
app.use(
  express.static(PUBLIC_DIR, {
    extensions: ['html'],
    maxAge: '1h',
    index: 'index.html',
  })
);

// --- 404 ---
app.use((req, res) => {
  if (req.accepts('html')) {
    return res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
  }

  return res.status(404).json({ success: false, message: 'Səhifə tapılmadı.' });
});

// --- Mərkəzi xəta idarəedicisi ---
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Sorğu məlumatları düzgün JSON formatında deyil.',
    });
  }

  if (error?.name === 'ValidationError') {
    return res.status(422).json({
      success: false,
      message: 'Daxil edilən məlumatlar düzgün deyil.',
      errors: Object.values(error.errors).map((item) => ({
        field: item.path,
        message: item.message,
      })),
    });
  }

  console.error('❌ Gözlənilməz xəta:', error);

  return res.status(500).json({
    success: false,
    message: 'Serverdə gözlənilməz xəta baş verdi. Zəhmət olmasa sonra yenidən yoxlayın.',
  });
});

module.exports = app;
