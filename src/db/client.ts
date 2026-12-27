import { MongoClient } from 'mongodb';

declare global {
  var _mongoClient: MongoClient | null | undefined;
  var _mongoDbConnected: boolean | undefined;
  var _mongoConnectionError: string | undefined;
  var _mongoPromise: Promise<MongoClient | null> | undefined;
  var _mongoIndexesEnsured: boolean | undefined;
}

export let mongoClient: MongoClient | null = global._mongoClient ?? null;
export let mongoDbConnected = global._mongoDbConnected ?? false;
export let mongoConnectionError = global._mongoConnectionError ?? '';

async function ensureIndexes(client: MongoClient): Promise<void> {
  if (global._mongoIndexesEnsured) return;
  global._mongoIndexesEnsured = true;
  try {
    const db = client.db();
    await Promise.all([
      db.collection('media_items').createIndexes([
        { key: { status: 1, lastSeen: -1, createdAt: -1 } },
        { key: { type: 1, status: 1, lastSeen: -1, createdAt: -1 } },
        { key: { updatedAt: -1 } },
        { key: { type: 1, updatedAt: -1 } },
        { key: { imdbId: 1 } },
      ]),
      db.collection('api_keys').createIndex({ keyHash: 1 }),
      db.collection('admin_sessions').createIndex({ token: 1 }),
    ]);
  } catch (err) {
    global._mongoIndexesEnsured = false;
    console.warn('[DB] Index creation warning:', err);
  }
}

export async function initMongo(): Promise<MongoClient | null> {
  if (global._mongoClient && global._mongoDbConnected) {
    mongoClient = global._mongoClient;
    mongoDbConnected = true;
    return mongoClient;
  }

  if (global._mongoPromise) {
    return global._mongoPromise;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri || uri.trim() === '') {
    return null;
  }

  global._mongoPromise = (async () => {
    try {
      const client = new MongoClient(uri, {
        maxPoolSize: 5,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 10000,
      });
      await client.connect();
      mongoClient = client;
      mongoDbConnected = true;
      mongoConnectionError = '';

      global._mongoClient = client;
      global._mongoDbConnected = true;
      global._mongoConnectionError = '';
      void ensureIndexes(client);
      console.log('[DB] Successfully connected to MongoDB Atlas!');
      return client;
    } catch (err: any) {
      mongoDbConnected = false;
      mongoConnectionError = err?.message || 'Failed to connect to MongoDB';
      global._mongoDbConnected = false;
      global._mongoConnectionError = mongoConnectionError;
      console.error('[DB] MongoDB connection warning:', mongoConnectionError);
      return null;
    } finally {
      global._mongoPromise = undefined;
    }
  })();

  return global._mongoPromise;
}
