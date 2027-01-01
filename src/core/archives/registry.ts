import { registerCollectionIndexes } from '@/core/db/client';
import { watchManifest } from '@/modules/watch/manifest';
import { gamesManifest } from '@/modules/games/manifest';
import { musicManifest } from '@/modules/music/manifest';
import type { ArchiveId, ArchiveModule, ArchivePublicInfo } from './types';

/**
 * Central registry of all Archives domain modules.
 *
 * To integrate a new archive:
 * 1. Create src/modules/<name>/{models,db,handlers,manifest.ts,index.ts}
 * 2. Register its collection name in src/core/db/collections.ts
 * 3. Add its manifest here
 * 4. Expose route files under src/app/api/v1/<name>/ and UI at src/app/<name>/
 */
export const ARCHIVE_MODULES: readonly ArchiveModule[] = [
  watchManifest,
  gamesManifest,
  musicManifest,
];

// Register MongoDB indexes strictly for active modules so planned modules
// do not create empty collections before they are integrated.
for (const mod of ARCHIVE_MODULES) {
  if (mod.status === 'active' && mod.indexes.length > 0) {
    registerCollectionIndexes(mod.collection, mod.indexes);
  }
}

export function getArchiveModule(id: ArchiveId): ArchiveModule | undefined {
  return ARCHIVE_MODULES.find((mod) => mod.id === id);
}

export async function getArchivesOverview(includeStats = true): Promise<ArchivePublicInfo[]> {
  return Promise.all(
    ARCHIVE_MODULES.map(async (mod) => {
      let stats: ArchivePublicInfo['stats'] = undefined;
      if (includeStats && mod.status === 'active' && mod.getSummaryStats) {
        try {
          stats = await mod.getSummaryStats();
        } catch (err) {
          console.warn(`[archives] Failed to load stats for "${mod.id}":`, err);
          stats = null;
        }
      }

      return {
        id: mod.id,
        name: mod.name,
        description: mod.description,
        status: mod.status,
        version: mod.version,
        apiBasePath: mod.apiBasePath,
        legacyApiBasePath: mod.legacyApiBasePath,
        uiPath: mod.uiPath,
        collection: mod.collection,
        accent: mod.accent,
        endpoints: mod.endpoints,
        stats,
      };
    })
  );
}
