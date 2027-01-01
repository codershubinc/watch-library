import type { ArchiveModule } from '@/core/archives/types';
import { COLLECTIONS } from '@/core/db';

export const musicManifest: ArchiveModule = {
  id: 'music',
  name: 'Music Archive',
  description: 'Personal archive for albums, tracks, artists, playlists, ratings, and listening history.',
  status: 'planned',
  version: 'v1',
  apiBasePath: '/api/v1/music',
  uiPath: '/music',
  collection: COLLECTIONS.music,
  accent: 'sky',
  envVars: ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'LASTFM_API_KEY'],
  indexes: [
    { key: { status: 1, lastListened: -1, createdAt: -1 } },
    { key: { kind: 1, updatedAt: -1 } },
    { key: { artist: 1, title: 1 } },
    { key: { spotifyId: 1 } },
    { key: { mbid: 1 } },
  ],
  endpoints: [
    { method: 'GET', path: '/api/v1/music', description: 'List music items (planned)' },
    { method: 'POST', path: '/api/v1/music', description: 'Add a track/album/artist (planned)', authRequired: true },
    { method: 'GET', path: '/api/v1/music/[id]', description: 'Get music item details (planned)' },
    { method: 'PUT', path: '/api/v1/music/[id]', description: 'Update a music item (planned)', authRequired: true },
    { method: 'DELETE', path: '/api/v1/music/[id]', description: 'Delete a music item (planned)', authRequired: true },
    { method: 'GET', path: '/api/v1/music/search', description: 'Search music archive (planned)' },
    { method: 'GET', path: '/api/v1/music/stats', description: 'Listening statistics (planned)' },
  ],
};
