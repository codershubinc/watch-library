/**
 * Single source of truth for MongoDB collection names in the shared Archives database.
 *
 * Watch intentionally keeps 'media_items' so existing Watch Library data works
 * with zero migration. New archives use domain-specific collections.
 */
export const COLLECTIONS = {
  // Shared platform collections
  adminAuth: 'admin_auth',
  adminAuthFallback: 'auth',
  adminSessions: 'admin_sessions',
  apiKeys: 'api_keys',

  // Archive domain collections
  watch: 'media_items',
  games: 'game_items',
  music: 'music_items',
} as const;

export type CollectionKey = keyof typeof COLLECTIONS;
