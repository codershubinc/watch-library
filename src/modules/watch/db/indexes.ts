import type { IndexDescription } from 'mongodb';

export const WATCH_INDEXES: IndexDescription[] = [
  { key: { status: 1, lastSeen: -1, createdAt: -1 } },
  { key: { type: 1, status: 1, lastSeen: -1, createdAt: -1 } },
  { key: { updatedAt: -1 } },
  { key: { type: 1, updatedAt: -1 } },
  { key: { imdbId: 1 } },
];
