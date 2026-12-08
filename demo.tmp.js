'use strict';

/* MÜVƏQQƏTİ: yaddaş-içi MongoDB ilə tətbiqi işə salır (baxmaq/demo üçün). */

process.env.MONGOMS_VERSION = process.env.MONGOMS_VERSION || '7.0.14';

const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongo = await MongoMemoryServer.create();
  const uri = mongo.getUri('melumat_nezareti');

  process.env.MONGODB_URI = uri;
  process.env.PORT = process.env.PORT || '3000';

  console.log('🧪 Müvəqqəti baza hazırdır (yaddaş-içi MongoDB).');

  require('./src/server.js');
})().catch((error) => {
  console.error('❌ Demo baza işə düşmədi:', error.message);
  process.exit(1);
});
