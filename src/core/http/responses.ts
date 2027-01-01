import { NextResponse } from 'next/server';
import type { ArchiveModule } from '../archives/types';
import { corsHeaders } from './cors';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(searchParams: URLSearchParams, defaultLimit = 25, maxLimit = 1000): PaginationParams {
  const rawPage = parseInt(searchParams.get('page') || '', 10);
  const rawLimit = parseInt(searchParams.get('limit') || '', 10);

  const page = !isNaN(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = !isNaN(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

/**
 * Standardized 501 response for planned archive modules awaiting integration.
 */
export function archiveNotImplemented(
  module: ArchiveModule,
  extraHeaders?: Record<string, string>,
  requestPath?: string
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      status: 'planned',
      archive: module.id,
      name: module.name,
      message: `${module.name} is registered in Archives and ready for integration, but handlers are not yet implemented.`,
      integration: {
        modulePath: `src/modules/${module.id}`,
        apiBasePath: module.apiBasePath,
        uiPath: module.uiPath,
        collection: module.collection,
        plannedEndpoints: module.endpoints,
        requestedPath: requestPath || module.apiBasePath,
      },
    },
    {
      status: 501,
      headers: {
        ...corsHeaders(),
        ...extraHeaders,
      },
    }
  );
}
