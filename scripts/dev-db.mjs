// Local MongoDB for development: a one-node replica set (transactions need one) with data
// kept in .data/db. Not for production.
import { mkdirSync } from 'node:fs';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const port = Number(process.env.DB_PORT || 27017);
const dbPath = process.env.DB_PATH || '.data/db';
mkdirSync(dbPath, { recursive: true });

console.log('Starting MongoDB (the first run downloads the server, which can take a few minutes)...');
const server = await MongoMemoryReplSet.create({
  replSet: { name: 'rs0', count: 1, storageEngine: 'wiredTiger' },
  instanceOpts: [{ port, dbPath, storageEngine: 'wiredTiger' }],
});
console.log(`MongoDB ready: mongodb://127.0.0.1:${port}/gym?replicaSet=rs0\nPress Ctrl+C to stop.`);

const stop = async () => {
  await server.stop({ doCleanup: false });
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
