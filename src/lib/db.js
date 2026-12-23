import mongoose from 'mongoose';

// Cached on globalThis so hot reloads and warm serverless invocations share one pool.
const cache = (globalThis.__gymMongo ??= { promise: null });

mongoose.set('strictQuery', true);

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set. Copy .env.example to .env.local.');
  cache.promise ??= mongoose
    .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 })
    .catch((error) => {
      cache.promise = null; // let the next request retry
      if (error.name !== 'MongooseServerSelectionError') throw error;
      // A plain Error: the original carries driver objects that Next.js cannot pass to the error page.
      const local = /127\.0\.0\.1|localhost/.test(process.env.MONGODB_URI);
      throw new Error(
        `Cannot reach MongoDB (${error.message}). ${
          local ? 'Start it with "npm run db" in a second terminal and keep that open.' : 'Check MONGODB_URI and the network access list.'
        }`
      );
    });
  return cache.promise;
}

/** Run `work(session)` in a transaction. It may be retried, so keep external calls out of it. */
export async function withTransaction(work) {
  await connectDB();
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
