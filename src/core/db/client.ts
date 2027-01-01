import { MongoClient, type Db, type IndexDescription } from 'mongodb';
import { COLLECTIONS } from './collections';

export interface RegisteredCollectionIndexes {
  collection: string;
  indexes: IndexDescription[];
}

declare global {
  var _mongoClient: MongoClient | null | undefined;
  var _mongoDbConnected: boolean | undefined;
  var _mongoConnectionError: string | undefined;
  var _mongoPromise: Promise<MongoClient | null> | undefined;
  var _ensuredCollections: Set<string> | undefined;
  var _registeredIndexes: Map<string, IndexDescription[]> | undefined;
}

export let mongoClient: MongoClient | null = global._mongoClient ?? null;
export let mongoDbConnected = global._mongoDbConnected ?? false;
export let mongoConnectionError = global._mongoConnectionError ?? '';

const registeredIndexes: Map<string, IndexDescription[]> =
  global._registeredIndexes || (global._registeredIndexes = new Map<string, IndexDescription[]>());
const ensuredCollections: Set<string> =
  global._ensuredCollections || (global._ensuredCollections = new Set<string>());

/**
 * Allows archive modules to declare their MongoDB indexes without creating
 * circular imports between core DB infrastructure and domain modules.
 */
export function registerCollectionIndexes(collection: string, indexes: IndexDescription[]): void {
  if (!indexes.length) return;
  registeredIndexes.set(collection, indexes);
  if (global._mongoClient && global._mongoDbConnected && !ensuredCollections.has(collection)) {
    void ensureIndexes(global._mongoClient);
  }
}

/**
 * Returns the active MongoDB Db handle, or null when running in local fallback mode.
 */
export function getDb(): Db | null {
  if (mongoDbConnected && mongoClient) {
    return mongoClient.db();
  }
  return null;
}

async function ensureIndexes(client: MongoClient): Promise<void> {
  const db = client.db();
  const tasks: Promise<unknown>[] = [];

  if (!ensuredCollections.has(COLLECTIONS.apiKeys)) {
    ensuredCollections.add(COLLECTIONS.apiKeys);
    tasks.push(
      db.collection(COLLECTIONS.apiKeys).createIndex({ keyHash: 1 }).catch((err) => {
        ensuredCollections.delete(COLLECTIONS.apiKeys);
        console.warn(`[DB] Index warning for ${COLLECTIONS.apiKeys}:`, err);
      })
    );
  }

  if (!ensuredCollections.has(COLLECTIONS.adminSessions)) {
    ensuredCollections.add(COLLECTIONS.adminSessions);
    tasks.push(
      db.collection(COLLECTIONS.adminSessions).createIndex({ token: 1 }).catch((err) => {
        ensuredCollections.delete(COLLECTIONS.adminSessions);
        console.warn(`[DB] Index warning for ${COLLECTIONS.adminSessions}:`, err);
      })
    );
  }

  for (const [collection, indexes] of registeredIndexes.entries()) {
    if (indexes.length > 0 && !ensuredCollections.has(collection)) {
      ensuredCollections.add(collection);
      tasks.push(
        db.collection(collection).createIndexes(indexes).catch((err) => {
          ensuredCollections.delete(collection);
          console.warn(`[DB] Index warning for ${collection}:`, err);
        })
      );
    }
  }

  await Promise.all(tasks);
}

export async function initMongo(): Promise<MongoClient | null> {
  if (global._mongoClient && global._mongoDbConnected) {
    mongoClient = global._mongoClient;
    mongoDbConnected = true;
    void ensureIndexes(mongoClient);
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
