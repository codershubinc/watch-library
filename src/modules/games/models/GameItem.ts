export type GameStatus = 'playing' | 'completed' | 'backlog' | 'on_hold' | 'dropped';

/**
 * Target data contract for the Games Archive integration.
 * Ready to back the 'game_items' MongoDB collection.
 */
export interface GameItem {
  id: string;
  title: string;
  slug?: string;
  igdbId?: string;
  steamAppId?: string;
  coverUrl?: string;
  backdropUrl?: string;
  releaseYear?: number;
  status: GameStatus;
  platforms: string[];
  genres: string[];
  developer?: string;
  publisher?: string;
  rating?: number;
  hoursPlayed?: number;
  completionPercent?: number;
  summary?: string;
  notes?: string;
  lastPlayed?: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateGameInput = Omit<GameItem, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateGameInput = Partial<CreateGameInput>;
