import crypto from 'crypto';
import { mongoClient, mongoDbConnected, initMongo } from './client';
import { COLLECTIONS } from './collections';

export interface AdminAuthDoc {
  _id?: any;
  username?: string;
  role?: string;
  password?: string;
  passwordHash?: string;
  passHash?: string;
  pass_hash?: string;
  password_hash?: string;
  hash?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface VerifyAuthResult {
  valid: boolean;
  error?: string;
}

/**
 * Safely compares two hex strings in constant time to prevent timing attacks.
 */
function safeCompareHex(hexA: string, hexB: string): boolean {
  try {
    const bufA = Buffer.from(hexA.trim().toLowerCase(), 'hex');
    const bufB = Buffer.from(hexB.trim().toLowerCase(), 'hex');
    if (bufA.length === 0 || bufB.length === 0 || bufA.length !== bufB.length) {
      return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export const authRepository = {
  /**
   * Verifies the provided password against password hashes stored in MongoDB.
   * Checks the 'admin_auth' collection (with fallback to 'auth').
   * Fully supports SHA-256 (64-char), SHA-512 (128-char), SHA-384, SHA-1, MD5, and plain-text.
   * All comparisons are timing-safe using crypto.timingSafeEqual.
   */
  async verifyPassword(provided: string): Promise<VerifyAuthResult> {
    if (!provided || typeof provided !== 'string') {
      return { valid: false, error: 'Password is required' };
    }

    await initMongo();

    if (!mongoDbConnected || !mongoClient) {
      return {
        valid: false,
        error: 'Database connection unavailable. MongoDB is not connected.',
      };
    }

    try {
      const db = mongoClient.db();

      let docs = await db.collection<AdminAuthDoc>(COLLECTIONS.adminAuth).find({}).toArray();
      if (!docs || docs.length === 0) {
        docs = await db.collection<AdminAuthDoc>(COLLECTIONS.adminAuthFallback).find({}).toArray();
      }

      if (!docs || docs.length === 0) {
        return {
          valid: false,
          error: `No admin credentials found in MongoDB '${COLLECTIONS.adminAuth}' collection. Please create an admin document in the database.`,
        };
      }

      const sha256Hex = crypto.createHash('sha256').update(provided).digest('hex').toLowerCase();
      const sha512Hex = crypto.createHash('sha512').update(provided).digest('hex').toLowerCase();
      const sha384Hex = crypto.createHash('sha384').update(provided).digest('hex').toLowerCase();
      const sha1Hex = crypto.createHash('sha1').update(provided).digest('hex').toLowerCase();
      const md5Hex = crypto.createHash('md5').update(provided).digest('hex').toLowerCase();

      for (const doc of docs) {
        const candidateHash = (
          doc.passwordHash ||
          doc.passHash ||
          doc.pass_hash ||
          doc.password_hash ||
          doc.hash ||
          doc.password ||
          ''
        ).toString().trim();

        if (!candidateHash) continue;

        if (candidateHash.length === 64 && safeCompareHex(candidateHash, sha256Hex)) {
          return { valid: true };
        }
        if (candidateHash.length === 128 && safeCompareHex(candidateHash, sha512Hex)) {
          return { valid: true };
        }
        if (candidateHash.length === 96 && safeCompareHex(candidateHash, sha384Hex)) {
          return { valid: true };
        }
        if (candidateHash.length === 40 && safeCompareHex(candidateHash, sha1Hex)) {
          return { valid: true };
        }
        if (candidateHash.length === 32 && safeCompareHex(candidateHash, md5Hex)) {
          return { valid: true };
        }
        if (doc.password && typeof doc.password === 'string') {
          const expectedBuffer = crypto.createHash('sha256').update(doc.password).digest();
          const providedBuffer = crypto.createHash('sha256').update(provided).digest();
          if (crypto.timingSafeEqual(providedBuffer, expectedBuffer)) {
            return { valid: true };
          }
        }
      }

      return { valid: false, error: 'Incorrect admin password' };
    } catch (err: any) {
      console.error('[authRepository] Error verifying admin credentials in MongoDB:', err);
      return {
        valid: false,
        error: `Database authentication error: ${err?.message || 'Failed to query MongoDB'}`,
      };
    }
  },

  async hasCredentials(): Promise<boolean> {
    await initMongo();
    if (!mongoDbConnected || !mongoClient) return false;
    try {
      const db = mongoClient.db();
      const countPrimary = await db.collection(COLLECTIONS.adminAuth).countDocuments();
      if (countPrimary > 0) return true;
      const countFallback = await db.collection(COLLECTIONS.adminAuthFallback).countDocuments();
      return countFallback > 0;
    } catch {
      return false;
    }
  },
};
