import type { IndexDescription } from 'mongodb';

export type ArchiveId = 'watch' | 'games' | 'music';

export type ArchiveStatus = 'active' | 'planned';

export interface ArchiveSummaryStats {
  totalItems: number;
  label: string;
  highlights?: Record<string, number | string | null>;
}

export interface ArchiveEndpointDescriptor {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  description: string;
  authRequired?: boolean;
}

export interface ArchiveModule {
  id: ArchiveId;
  name: string;
  description: string;
  status: ArchiveStatus;
  version: string;
  /** Canonical versioned API base path, e.g. /api/v1/watch */
  apiBasePath: string;
  /** Optional unversioned legacy API base path for backwards compatibility */
  legacyApiBasePath?: string;
  /** Web UI route path, e.g. /watch */
  uiPath: string;
  /** MongoDB collection name within the shared Archives database */
  collection: string;
  /** Accent color token for hub cards & badges */
  accent: 'amber' | 'emerald' | 'sky';
  /** Declarative MongoDB indexes ensured only while status === 'active' */
  indexes: IndexDescription[];
  /** Key API endpoints exposed (or planned) by this archive */
  endpoints: ArchiveEndpointDescriptor[];
  /** External metadata provider env vars used by this module */
  envVars?: string[];
  /** Optional live summary stats loader for active archives */
  getSummaryStats?: () => Promise<ArchiveSummaryStats>;
}

export interface ArchivePublicInfo {
  id: ArchiveId;
  name: string;
  description: string;
  status: ArchiveStatus;
  version: string;
  apiBasePath: string;
  legacyApiBasePath?: string;
  uiPath: string;
  collection: string;
  accent: 'amber' | 'emerald' | 'sky';
  endpoints: ArchiveEndpointDescriptor[];
  stats?: ArchiveSummaryStats | null;
}
