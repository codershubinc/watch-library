import { ArchivePlaceholderPage } from '@/components/ArchivePlaceholderPage';
import { gamesManifest } from '@/modules/games/manifest';

export const metadata = {
  title: 'Games Archive | Archives',
  description: gamesManifest.description,
};

export default function GamesArchivePage() {
  return <ArchivePlaceholderPage module={gamesManifest} />;
}
