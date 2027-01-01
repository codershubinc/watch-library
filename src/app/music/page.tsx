import { ArchivePlaceholderPage } from '@/components/ArchivePlaceholderPage';
import { musicManifest } from '@/modules/music/manifest';

export const metadata = {
  title: 'Music Archive | Archives',
  description: musicManifest.description,
};

export default function MusicArchivePage() {
  return <ArchivePlaceholderPage module={musicManifest} />;
}
