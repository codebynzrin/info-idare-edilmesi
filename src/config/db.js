'use strict';

const mongoose = require('mongoose');

/**
 * MongoDB verilənlər bazasına qoşulur.
 * Uğursuzluq halında xəta yuxarıya ötürülür ki, server məntiqli şəkildə dayansın.
 */
async function connectDatabase(uri) {
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
    autoIndex: true,
  });

  const { host, port, name } = mongoose.connection;
  console.log(`✅ MongoDB bağlantısı hazırdır: ${host}:${port}/${name}`);

  mongoose.connection.on('error', (error) => {
    console.error('❌ MongoDB bağlantı xətası:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB bağlantısı kəsildi.');
  });

  return mongoose.connection;
}

async function disconnectDatabase() {
  await mongoose.connection.close();
}

module.exports = { connectDatabase, disconnectDatabase };
