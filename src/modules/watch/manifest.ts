import type { ArchiveModule } from '@/core/archives/types';
import { COLLECTIONS, initMongo } from '@/core/db';
import { mediaRepository } from './db';
import { WATCH_INDEXES } from './db/indexes';

export const watchManifest: ArchiveModule = {
  id: 'watch',
  name: 'Watch Archive',
  description: 'Movies & TV series catalog with episode progress tracking, OMDb enrichment, and scrobble webhooks.',
  status: 'active',
  version: 'v1',
  apiBasePath: '/api/v1/watch',
  legacyApiBasePath: '/api',
  uiPath: '/watch',
  collection: COLLECTIONS.watch,
  accent: 'amber',
  envVars: ['OMDB_API_KEY'],
  indexes: WATCH_INDEXES,
  endpoints: [
    { method: 'GET', path: '/api/v1/watch/library', description: 'List movies & series' },
    { method: 'POST', path: '/api/v1/watch/library', description: 'Add a title', authRequired: true },
    { method: 'GET', path: '/api/v1/watch/movies', description: 'List movies' },
    { method: 'GET', path: '/api/v1/watch/series', description: 'List TV series' },
    { method: 'GET', path: '/api/v1/watch/search', description: 'Search catalog' },
    { method: 'GET', path: '/api/v1/watch/stats', description: 'Catalog statistics' },
    { method: 'GET', path: '/api/v1/watch/random', description: 'Pick a random title' },
    { method: 'GET', path: '/api/v1/watch/last-seen', description: 'Most recently watched title' },
    { method: 'GET', path: '/api/v1/watch/imdb/[id]', description: 'Lookup by IMDb ID or title' },
    { method: 'GET', path: '/api/v1/watch/omdb', description: 'Proxy OMDb metadata lookup' },
    { method: 'POST', path: '/api/v1/watch/webhooks/scrobble', description: 'Scrobble webhook', authRequired: true },
    { method: 'POST', path: '/api/v1/watch/library/batch', description: 'Batch import titles', authRequired: true },
    { method: 'GET', path: '/api/v1/watch/library/export', description: 'Export JSON/CSV backup', authRequired: true },
  ],
  async getSummaryStats() {
    await initMongo();
    const stats = await mediaRepository.getStats();
    return {
      totalItems: stats.totalCount,
      label: 'titles',
      highlights: {
        movies: stats.moviesCount,
        series: stats.seriesCount,
        watching: stats.statusBreakdown.watching,
        completed: stats.statusBreakdown.completed,
        averageRating: stats.averageRating,
      },
    };
  },
};
