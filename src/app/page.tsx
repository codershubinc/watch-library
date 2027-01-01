import Link from 'next/link';
import {
  Archive,
  Film,
  Gamepad2,
  Music,
  BookOpen,
  Key,
  ArrowRight,
  Database,
  Layers,
  Terminal,
  Lock,
} from 'lucide-react';
import { getArchivesOverview, type ArchivePublicInfo } from '@/core/archives';
import { SITE_CONFIG } from '@/core/config/site';
import { initMongo, mongoDbConnected } from '@/core/db';

export const dynamic = 'force-dynamic';

const ACCENT_STYLES: Record<
  ArchivePublicInfo['accent'],
  {
    iconBg: string;
    borderHover: string;
    badge: string;
    button: string;
  }
> = {
  amber: {
    iconBg: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    borderHover: 'hover:border-amber-500/40',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    button: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
  },
  emerald: {
    iconBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    borderHover: 'hover:border-emerald-500/40',
    badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
    button: 'bg-slate-800 hover:bg-slate-700 text-slate-100',
  },
  sky: {
    iconBg: 'bg-sky-500/15 border-sky-500/30 text-sky-400',
    borderHover: 'hover:border-sky-500/40',
    badge: 'bg-sky-500/10 text-sky-300 border-sky-500/25',
    button: 'bg-slate-800 hover:bg-slate-700 text-slate-100',
  },
};

function ArchiveIcon({ id, className }: { id: ArchivePublicInfo['id']; className?: string }) {
  if (id === 'games') return <Gamepad2 className={className} />;
  if (id === 'music') return <Music className={className} />;
  return <Film className={className} />;
}

export default async function ArchivesHomePage() {
  await initMongo();
  const archives = await getArchivesOverview(true);
  const activeCount = archives.filter((a) => a.status === 'active').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-400 to-sky-400 flex items-center justify-center shadow-lg shadow-amber-500/15 text-slate-950">
              <Archive className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                {SITE_CONFIG.name}
              </h1>
              <p className="text-xs text-slate-400 hidden sm:block">
                Personal Watch, Games & Music catalog hub
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <Link
              href="/doc"
              className="flex items-center gap-1.5 bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white text-xs sm:text-sm font-medium px-3 py-2 rounded-xl border border-slate-800 transition"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">API Docs</span>
            </Link>
            <Link
              href="/api-keys"
              className="flex items-center gap-1.5 bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white text-xs sm:text-sm font-medium px-3 py-2 rounded-xl border border-slate-800 transition"
            >
              <Key className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">API Keys</span>
            </Link>
            <Link
              href="/login"
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs sm:text-sm font-medium px-3.5 py-2 rounded-xl border border-slate-700/80 hover:border-amber-500/40 transition"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Admin</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <section className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-slate-900/60 p-6 sm:p-10">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

          <div className="relative space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-950/80 border border-slate-800 text-xs text-slate-300">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>
                API <code className="font-mono text-amber-300">v1</code> • {activeCount} of {archives.length} archives active
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              One unified platform for everything you track.
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Shared authentication, API keys, image proxy, rate limiting, and versioned REST routes under{' '}
              <code className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300">
                /api/v1/&lt;archive&gt;
              </code>
              . Each archive lives in its own isolated module under{' '}
              <code className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-200">
                src/modules/
              </code>
              .
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {archives.map((archive) => {
            const theme = ACCENT_STYLES[archive.accent];
            const isActive = archive.status === 'active';
            const moviesCount = archive.stats?.highlights?.movies;
            const seriesCount = archive.stats?.highlights?.series;

            return (
              <div
                key={archive.id}
                className={`group flex flex-col rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 transition ${theme.borderHover}`}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${theme.iconBg}`}>
                    <ArchiveIcon id={archive.id} className="w-6 h-6" />
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border uppercase tracking-wider ${
                      isActive
                        ? theme.badge
                        : 'bg-slate-800/70 text-slate-400 border-slate-700/60'
                    }`}
                  >
                    {isActive ? 'Active' : 'Ready to integrate'}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-white mb-1.5">{archive.name}</h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-5 flex-1">
                  {archive.description}
                </p>

                <div className="space-y-2 mb-5 text-[11px] font-mono">
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800/80">
                    <span className="text-slate-500">API</span>
                    <span className="text-slate-200">{archive.apiBasePath}</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800/80">
                    <span className="text-slate-500">Collection</span>
                    <span className="text-slate-300">{archive.collection}</span>
                  </div>
                </div>

                {isActive && archive.stats ? (
                  <div className="grid grid-cols-3 gap-2 mb-5 text-center">
                    <div className="rounded-lg bg-slate-950/60 border border-slate-800/60 py-2">
                      <div className="text-sm font-bold text-white">{archive.stats.totalItems}</div>
                      <div className="text-[10px] text-slate-500 uppercase">Total</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 border border-slate-800/60 py-2">
                      <div className="text-sm font-bold text-amber-300">{moviesCount ?? 0}</div>
                      <div className="text-[10px] text-slate-500 uppercase">Movies</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 border border-slate-800/60 py-2">
                      <div className="text-sm font-bold text-orange-300">{seriesCount ?? 0}</div>
                      <div className="text-[10px] text-slate-500 uppercase">Series</div>
                    </div>
                  </div>
                ) : (
                  <div className="mb-5 px-3 py-2.5 rounded-lg bg-slate-950/50 border border-dashed border-slate-800 text-[11px] text-slate-400">
                    Module scaffold ready at <code className="font-mono text-slate-300">src/modules/{archive.id}</code>
                  </div>
                )}

                <Link
                  href={archive.uiPath}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${theme.button}`}
                >
                  <span>{isActive ? `Open ${archive.name}` : 'View Integration Blueprint'}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            );
          })}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Discovery Endpoint</span>
            </div>
            <p className="text-xs text-slate-400">
              Query live archive metadata, API base paths, collections, and active stats programmatically:
            </p>
            <code className="block bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 font-mono text-xs text-amber-300 select-all">
              GET /api/v1/archives
            </code>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="w-4 h-4 text-amber-400" />
              <span>Shared Storage & Backwards Compatibility</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Storage:{' '}
              <span className={mongoDbConnected ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                {mongoDbConnected ? 'MongoDB Connected' : 'Local In-Memory Fallback'}
              </span>
              . Legacy unversioned Watch endpoints (e.g.{' '}
              <code className="font-mono text-slate-300">/api/movies</code>,{' '}
              <code className="font-mono text-slate-300">/api/library</code>) remain active as aliases to{' '}
              <code className="font-mono text-amber-300">/api/v1/watch/*</code>.
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full border-t border-slate-800/80 py-6 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            {SITE_CONFIG.name} • Unified personal catalog platform
          </p>
          <div className="flex items-center gap-3">
            <Link href="/watch" className="hover:text-white transition">Watch</Link>
            <span>•</span>
            <Link href="/games" className="hover:text-white transition">Games</Link>
            <span>•</span>
            <Link href="/music" className="hover:text-white transition">Music</Link>
            <span>•</span>
            <Link href="/doc" className="text-amber-400 hover:text-amber-300 font-medium transition">API Docs</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
