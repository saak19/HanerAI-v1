'use client';

import { useState, useEffect } from 'react';

export default function EmbedSnippet({ username }: { username: string }) {
  const [origin, setOrigin] = useState('https://yourdomain.com');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const snippet =
    `<iframe\n  src="${origin}/@${username}/embed"\n  width="320" height="300"\n  frameborder="0"\n  style="border-radius:16px;border:none;"\n></iframe>`;

  const copy = async () => {
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-navy-border bg-navy-surface p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          Embed on your website
        </p>
        <button
          onClick={copy}
          className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-all ${
            copied
              ? 'bg-electric/20 text-electric'
              : 'bg-navy-border text-slate-300 hover:bg-electric/20 hover:text-electric'
          }`}
        >
          {copied ? '✓ Copied' : 'Copy Code'}
        </button>
      </div>
      <pre className="text-xs text-slate-500 overflow-x-auto scrollbar-hide leading-relaxed font-mono">
        <code>{snippet}</code>
      </pre>
    </div>
  );
}
