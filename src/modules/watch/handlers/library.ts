import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { initMongo } from '@/core/db';
import { guardReadOnly, guardMutation } from '@/core/auth';
import { handleCorsOptions, corsHeaders, parsePagination } from '@/core/http';
import { mediaRepository } from '../db';
import { MediaItem, sanitizeMediaInput } from '../models';

export async function OPTIONS() {
  return handleCorsOptions();
}

export async function GET(req: NextRequest) {
  const guard = await guardReadOnly(req);
  if (!guard.allowed) {
    return guard.response!;
  }

  try {
    await initMongo();
    const { searchParams } = new URL(req.url);
    const { skip, limit } = parsePagination(searchParams);

    const { items, total } = await mediaRepository.findItems(skip, limit);
    return NextResponse.json({ items, total }, { headers: guard.headers });
  } catch (err: any) {
    console.error('Error fetching library:', err);
    return NextResponse.json({ error: 'Failed to fetch library items' }, { status: 500, headers: guard.headers });
  }
}

export async function POST(req: NextRequest) {
  const unauth = await guardMutation(req);
  if (unauth) return unauth;

  const contentLength = req.headers.get('content-length');
  if (contentLength && parseInt(contentLength, 10) > 1024 * 1024) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413, headers: corsHeaders() });
  }

  try {
    await initMongo();
    const body = await req.json();
    const sanitized = sanitizeMediaInput(body);

    if (!sanitized.title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400, headers: corsHeaders() });
    }

    if (!sanitized.imdbId) {
      return NextResponse.json({ error: 'IMDb ID (e.g. tt1234567) is required' }, { status: 400, headers: corsHeaders() });
    }

    const existing = await mediaRepository.findByImdbId(sanitized.imdbId);
    if (existing) {
      return NextResponse.json(
        { error: 'Media with this IMDB ID already exists in library' },
        { status: 409, headers: corsHeaders() }
      );
    }

    const now = new Date().toISOString();
    const newItem: MediaItem = {
      id: crypto.randomUUID(),
      title: sanitized.title,
      type: sanitized.type || 'movie',
      imdbId: sanitized.imdbId,
      tmdbId: sanitized.tmdbId,
      posterUrl: sanitized.posterUrl,
      backdropUrl: sanitized.backdropUrl,
      releaseYear: sanitized.releaseYear,
      status: sanitized.status || 'watching',
      rating: sanitized.rating,
      genres: sanitized.genres || [],
      plot: sanitized.plot,
      notes: sanitized.notes,
      durationMinutes: sanitized.durationMinutes,
      director: sanitized.director,
      progress: sanitized.progress,
      totalSeasons: sanitized.totalSeasons,
      totalEpisodes: sanitized.totalEpisodes,
      network: sanitized.network,
      airingStatus: sanitized.airingStatus,
      nextEpisodeDate: sanitized.nextEpisodeDate,
      episodesPerSeason: sanitized.episodesPerSeason,
      lastSeen: sanitized.lastSeen || (sanitized.status === 'completed' || sanitized.status === 'watching' ? now : undefined),
      createdAt: now,
      updatedAt: now,
    };

    const created = await mediaRepository.createItem(newItem);
    return NextResponse.json(created, { status: 201, headers: corsHeaders() });
  } catch (err: any) {
    console.error('Error adding item to library:', err);
    return NextResponse.json({ error: 'Failed to add item' }, { status: 500, headers: corsHeaders() });
  }
}
