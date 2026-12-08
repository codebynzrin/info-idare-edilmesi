'use strict';

const app = require('./app');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { PORT, MONGODB_URI, NODE_ENV } = require('./config/env');

async function startServer() {
  try {
    await connectDatabase(MONGODB_URI);

    const server = app.listen(PORT, '127.0.0.1', () => {
      console.log(`🚀 Server işə düşdü: http://127.0.0.1:${PORT} (${NODE_ENV})`);
    });

    const shutdown = async (signal) => {
      console.log(`\n${signal} alındı — server dayandırılır...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('❌ Server işə düşə bilmədi:', error.message);
    console.error(
      '   MongoDB-nin işlədiyini və MONGODB_URI dəyərinin düzgün olduğunu yoxlayın.'
    );
    process.exit(1);
  }
}

startServer();
