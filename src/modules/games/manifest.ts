import type { ArchiveModule } from '@/core/archives/types';
import { COLLECTIONS } from '@/core/db';

export const gamesManifest: ArchiveModule = {
  id: 'games',
  name: 'Games Archive',
  description: 'Personal video game library tracking platforms, backlog status, playtime, and completion progress.',
  status: 'planned',
  version: 'v1',
  apiBasePath: '/api/v1/games',
  uiPath: '/games',
  collection: COLLECTIONS.games,
  accent: 'emerald',
  envVars: ['IGDB_CLIENT_ID', 'IGDB_CLIENT_SECRET', 'RAWG_API_KEY'],
  indexes: [
    { key: { status: 1, lastPlayed: -1, createdAt: -1 } },
    { key: { updatedAt: -1 } },
    { key: { igdbId: 1 } },
    { key: { steamAppId: 1 } },
  ],
  endpoints: [
    { method: 'GET', path: '/api/v1/games', description: 'List games (planned)' },
    { method: 'POST', path: '/api/v1/games', description: 'Add a game (planned)', authRequired: true },
    { method: 'GET', path: '/api/v1/games/[id]', description: 'Get game details (planned)' },
    { method: 'PUT', path: '/api/v1/games/[id]', description: 'Update a game (planned)', authRequired: true },
    { method: 'DELETE', path: '/api/v1/games/[id]', description: 'Delete a game (planned)', authRequired: true },
    { method: 'GET', path: '/api/v1/games/search', description: 'Search games (planned)' },
    { method: 'GET', path: '/api/v1/games/stats', description: 'Games statistics (planned)' },
  ],
};
