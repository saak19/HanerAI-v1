import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen bg-navy flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="text-7xl font-bold text-electric/20 mb-2 leading-none">404</div>
        <h1 className="text-2xl font-bold text-white mb-3">Profile not found</h1>
        <p className="text-slate-400 text-sm mb-6 leading-relaxed">
          This profile doesn&apos;t exist — or the backend API is unreachable.
        </p>

        {/* Diagnostic checklist — visible only while developing */}
        <div className="bg-navy-surface border border-navy-border rounded-2xl p-4 text-left mb-6">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
            Debug checklist
          </p>
          <ol className="space-y-2 text-xs text-slate-400">
            <li className="flex gap-2">
              <span className="text-electric font-bold flex-shrink-0">1.</span>
              <span>
                Backend running?{' '}
                <code className="bg-navy text-electric px-1.5 py-0.5 rounded">
                  cd hanerai/backend &amp;&amp; npm run dev
                </code>
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-electric font-bold flex-shrink-0">2.</span>
              <span>
                <code className="bg-navy text-electric px-1.5 py-0.5 rounded">
                  hanerai/backend/.env
                </code>{' '}
                exists with a valid{' '}
                <code className="bg-navy text-electric px-1.5 py-0.5 rounded">DATABASE_URL</code>?
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-electric font-bold flex-shrink-0">3.</span>
              <span>
                Database seeded?{' '}
                <code className="bg-navy text-electric px-1.5 py-0.5 rounded">
                  psql hanerai &lt; hanerai/database/schema.sql
                </code>
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-electric font-bold flex-shrink-0">4.</span>
              <span>
                Check the{' '}
                <code className="bg-navy text-electric px-1.5 py-0.5 rounded">npm run dev</code>{' '}
                terminal for{' '}
                <code className="bg-navy text-slate-300 px-1.5 py-0.5 rounded">[HanerAI]</code>{' '}
                error lines.
              </span>
            </li>
          </ol>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-electric hover:bg-electric-dark text-white font-semibold rounded-xl transition-colors text-sm"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Go home
        </Link>
      </div>
    </main>
  );
}
