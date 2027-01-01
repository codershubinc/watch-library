import crypto from 'crypto';
import { ObjectId } from 'mongodb';
import { mongoClient, mongoDbConnected } from './client';
import { COLLECTIONS } from './collections';
import type { ApiKeyItem, GeneratedApiKey, ApiKeyScope } from '../auth/types';

declare global {
  var _localApiKeys: ApiKeyItem[] | undefined;
  var _validApiKeyCache: Map<string, number> | undefined;
}

const KEY_CACHE_TTL_MS = 5 * 60 * 1000;
const validApiKeyCache: Map<string, number> =
  global._validApiKeyCache || (global._validApiKeyCache = new Map<string, number>());

export let localApiKeys: ApiKeyItem[] = global._localApiKeys || (global._localApiKeys = []);

export function setLocalApiKeys(newKeys: ApiKeyItem[]): void {
  localApiKeys = newKeys;
  global._localApiKeys = newKeys;
}

export const apiKeyRepository = {
  async createKey(name: string, scope: ApiKeyScope = 'full_access'): Promise<GeneratedApiKey> {
    const rawSecret = crypto.randomBytes(24).toString('hex');
    const rawKey = `wl_live_${rawSecret}`;
    const keyPrefix = `${rawKey.substring(0, 16)}...`;
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const createdAt = new Date().toISOString();

    const apiKeyData: ApiKeyItem = {
      id: crypto.randomUUID(),
      name: name.trim() || 'API Key',
      keyPrefix,
      keyHash,
      scope,
      createdAt,
    };

    if (mongoDbConnected && mongoClient) {
      const db = mongoClient.db();
      const result = await db.collection(COLLECTIONS.apiKeys).insertOne({
        ...apiKeyData,
        _id: new ObjectId() as any,
      });
      apiKeyData.id = result.insertedId.toString();
    } else {
      setLocalApiKeys([apiKeyData, ...localApiKeys]);
    }

    return {
      ...apiKeyData,
      rawKey,
    };
  },

  async listKeys(): Promise<ApiKeyItem[]> {
    if (mongoDbConnected && mongoClient) {
      const db = mongoClient.db();
      const docs = await db
        .collection(COLLECTIONS.apiKeys)
        .find({})
        .sort({ createdAt: -1 })
        .toArray();
      return docs.map((doc: any) => ({
        id: doc._id ? doc._id.toString() : doc.id,
        name: doc.name,
        keyPrefix: doc.keyPrefix,
        keyHash: doc.keyHash,
        scope: doc.scope || 'full_access',
        createdAt: doc.createdAt,
        lastUsedAt: doc.lastUsedAt,
      }));
    } else {
      return localApiKeys;
    }
  },

  async revokeKey(id: string): Promise<boolean> {
    if (mongoDbConnected && mongoClient) {
      const db = mongoClient.db();
      let query: any = { id };
      if (ObjectId.isValid(id)) {
        query = { $or: [{ _id: new ObjectId(id) }, { id }] };
      }
      const res = await db.collection(COLLECTIONS.apiKeys).deleteOne(query);
      if (res.deletedCount > 0) {
        validApiKeyCache.clear();
      }
      return res.deletedCount > 0;
    } else {
      const initial = localApiKeys.length;
      setLocalApiKeys(localApiKeys.filter((k) => k.id !== id));
      if (localApiKeys.length < initial) {
        validApiKeyCache.clear();
      }
      return localApiKeys.length < initial;
    }
  },

  async validateKey(rawKey: string): Promise<boolean> {
    if (!rawKey || !rawKey.startsWith('wl_live_')) {
      return false;
    }

    const providedHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const nowMs = Date.now();
    const cachedUntil = validApiKeyCache.get(providedHash);
    if (cachedUntil && cachedUntil > nowMs) {
      return true;
    }

    const now = new Date(nowMs).toISOString();

    if (mongoDbConnected && mongoClient) {
      const db = mongoClient.db();
      const found = await db
        .collection(COLLECTIONS.apiKeys)
        .findOne({ keyHash: providedHash }, { projection: { _id: 1 } });
      if (found) {
        validApiKeyCache.set(providedHash, nowMs + KEY_CACHE_TTL_MS);
        db.collection(COLLECTIONS.apiKeys)
          .updateOne({ _id: found._id }, { $set: { lastUsedAt: now } })
          .catch((err) => console.warn('Could not update key lastUsedAt:', err));
        return true;
      }
      return false;
    } else {
      const foundIndex = localApiKeys.findIndex((k) => {
        try {
          const a = Buffer.from(k.keyHash, 'hex');
          const b = Buffer.from(providedHash, 'hex');
          return a.length === b.length && crypto.timingSafeEqual(a, b);
        } catch {
          return false;
        }
      });

      if (foundIndex !== -1) {
        localApiKeys[foundIndex].lastUsedAt = now;
        return true;
      }
      return false;
    }
  },
};
