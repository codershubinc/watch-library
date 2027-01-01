import Link from 'next/link';
import { ArrowLeft, Gamepad2, Music, Film, Database, FolderGit2, Terminal, CheckCircle2 } from 'lucide-react';
import type { ArchiveModule } from '@/core/archives';

const METHOD_BADGES: Record<string, string> = {
  GET: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  POST: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  PUT: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  PATCH: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  DELETE: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export function ArchivePlaceholderPage({ module }: { module: ArchiveModule }) {
  const isEmerald = module.accent === 'emerald';
  const iconWrap = isEmerald
    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
    : 'bg-sky-500/15 border-sky-500/30 text-sky-400';
  const accentText = isEmerald ? 'text-emerald-400' : 'text-sky-400';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Archives</span>
            </Link>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-2">
              {module.id === 'games' ? (
                <Gamepad2 className={`w-5 h-5 ${accentText}`} />
              ) : module.id === 'music' ? (
                <Music className={`w-5 h-5 ${accentText}`} />
              ) : (
                <Film className={`w-5 h-5 ${accentText}`} />
              )}
              <span className="font-bold text-white text-sm sm:text-base">{module.name}</span>
            </div>
          </div>

          <Link
            href="/doc"
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
          >
            API Docs
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center ${iconWrap}`}>
              {module.id === 'games' ? <Gamepad2 className="w-7 h-7" /> : <Music className="w-7 h-7" />}
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Planned Module • Ready for Integration
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-white">{module.name}</h1>
            </div>
          </div>
          <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">{module.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs font-mono">
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
              <div className="text-[10px] text-slate-500 uppercase mb-1 flex items-center gap-1.5">
                <FolderGit2 className="w-3 h-3" /> Module Path
              </div>
              <div className="text-slate-200">src/modules/{module.id}</div>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
              <div className="text-[10px] text-slate-500 uppercase mb-1 flex items-center gap-1.5">
                <Terminal className="w-3 h-3" /> API Base Path
              </div>
              <div className={accentText}>{module.apiBasePath}</div>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3">
              <div className="text-[10px] text-slate-500 uppercase mb-1 flex items-center gap-1.5">
                <Database className="w-3 h-3" /> Mongo Collection
              </div>
              <div className="text-slate-200">{module.collection}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6 space-y-3">
            <h2 className="text-sm font-bold text-white">Planned Endpoints</h2>
            <div className="space-y-2">
              {module.endpoints.map((ep) => (
                <div
                  key={`${ep.method}-${ep.path}`}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800/70 text-xs"
                >
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border uppercase shrink-0 ${
                      METHOD_BADGES[ep.method] || 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {ep.method}
                  </span>
                  <code className="font-mono text-slate-200 truncate">{ep.path}</code>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 pt-1">
              Calling <code className="font-mono text-slate-300">{module.apiBasePath}</code> currently returns HTTP{' '}
              <code className="font-mono text-slate-300">501</code> with module integration metadata.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6 space-y-3">
            <h2 className="text-sm font-bold text-white">Integration Checklist</h2>
            <ol className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${accentText}`} />
                <span>
                  Add MongoDB repository in{' '}
                  <code className="font-mono text-slate-200">src/modules/{module.id}/db/</code> using{' '}
                  <code className="font-mono text-slate-200">COLLECTIONS.{module.id}</code>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${accentText}`} />
                <span>
                  Implement route handlers in{' '}
                  <code className="font-mono text-slate-200">src/modules/{module.id}/handlers/</code> reusing{' '}
                  <code className="font-mono text-slate-200">guardReadOnly</code> and{' '}
                  <code className="font-mono text-slate-200">guardMutation</code> from{' '}
                  <code className="font-mono text-slate-200">@/core/auth</code>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${accentText}`} />
                <span>
                  Wire concrete routes under{' '}
                  <code className="font-mono text-slate-200">src/app{module.apiBasePath}/</code> and set{' '}
                  <code className="font-mono text-slate-200">status: &apos;active&apos;</code> in{' '}
                  <code className="font-mono text-slate-200">manifest.ts</code>.
                </span>
              </li>
              {module.envVars && module.envVars.length > 0 && (
                <li className="flex items-start gap-2">
                  <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${accentText}`} />
                  <span>
                    Configure optional metadata env vars:{' '}
                    {module.envVars.map((env, i) => (
                      <span key={env}>
                        <code className="font-mono text-amber-300">{env}</code>
                        {i < module.envVars!.length - 1 ? ', ' : ''}
                      </span>
                    ))}
                  </span>
                </li>
              )}
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
}
