import mongoose from 'mongoose';
import { connectDB } from '../src/lib/db.js';
import { upsertAdmin } from './admin-account.mjs';

await connectDB();
console.log(`Super admin ready: ${await upsertAdmin()}`);
await mongoose.disconnect();
