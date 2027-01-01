export type MusicKind = 'album' | 'track' | 'artist' | 'playlist';

export type MusicStatus = 'listening' | 'favorite' | 'saved' | 'completed';

/**
 * Target data contract for the Music Archive integration.
 * Ready to back the 'music_items' MongoDB collection.
 */
export interface MusicItem {
  id: string;
  title: string;
  kind: MusicKind;
  artist: string;
  album?: string;
  mbid?: string;
  spotifyId?: string;
  appleMusicId?: string;
  coverUrl?: string;
  releaseYear?: number;
  status: MusicStatus;
  genres: string[];
  rating?: number;
  durationSeconds?: number;
  playCount?: number;
  notes?: string;
  lastListened?: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateMusicInput = Omit<MusicItem, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateMusicInput = Partial<CreateMusicInput>;
