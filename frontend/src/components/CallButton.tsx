'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Props {
  username: string;
}

type Step = 'idle' | 'creating' | 'redirecting';

export default function CallButton({ username }: Props) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [step,     setStep]     = useState<Step>('idle');
  const [error,    setError]    = useState('');

  const loading = step !== 'idle';

  async function handleCall() {
    console.log('[CallButton] handleCall fired', { username, name, email });

    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }

    setError('');
    setStep('creating');

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
      console.log('[CallButton] POSTing to', `${apiUrl}/api/calls`);

      const res = await fetch(`${apiUrl}/api/calls`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          username,
          caller_name:  name.trim(),
          caller_email: email.trim() || undefined,
        }),
      });

      console.log('[CallButton] response status:', res.status);

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg  = (body as { error?: string }).error ?? `Server error (${res.status})`;
        throw new Error(msg);
      }

      const call = await res.json() as { room_id: string };
      console.log('[CallButton] call created, room_id:', call.room_id);

      if (!call.room_id) {
        throw new Error('Server returned no room_id — check backend logs');
      }

      setStep('redirecting');
      const dest = `/call/${call.room_id}?username=${encodeURIComponent(username)}&caller=${encodeURIComponent(name.trim())}`;
      console.log('[CallButton] navigating to', dest);
      router.push(dest);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error('[CallButton] error:', msg);
      setError(msg);
      setStep('idle');
    }
  }

  const stepLabel: Record<Step, string> = {
    idle:        'Start Call',
    creating:    'Creating call…',
    redirecting: 'Opening call room…',
  };

  // ── Initial "Call Now" button ─────────────────────────────────────────────
  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="flex items-center justify-center gap-2.5 w-full py-4 bg-green hover:bg-green-dark text-white font-bold rounded-2xl transition-all shadow-glow-green animate-pulse-green text-base"
      >
        <PhoneIcon />
        Call Now
      </button>
    );
  }

  // ── Expanded form ─────────────────────────────────────────────────────────
  return (
    <div className="w-full bg-navy-surface border border-navy-border rounded-2xl p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-white font-semibold text-sm">Start a video call</h3>
        <button
          onClick={() => { setShowForm(false); setError(''); setStep('idle'); }}
          className="text-slate-400 hover:text-white transition-colors"
          aria-label="Close"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Name */}
      <input
        type="text"
        placeholder="Your name *"
        value={name}
        disabled={loading}
        onChange={e => setName(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && handleCall()}
        className="w-full bg-navy border border-navy-border rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-green focus:ring-1 focus:ring-green transition-colors disabled:opacity-50"
      />

      {/* Email */}
      <input
        type="email"
        placeholder="Your email (optional)"
        value={email}
        disabled={loading}
        onChange={e => setEmail(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && handleCall()}
        className="w-full bg-navy border border-navy-border rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-green focus:ring-1 focus:ring-green transition-colors disabled:opacity-50"
      />

      {/* Error — prominent box, not tiny text */}
      {error && (
        <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/40 rounded-xl px-4 py-3">
          <svg className="flex-shrink-0 mt-0.5" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path strokeLinecap="round" d="M12 8v4M12 16h.01" />
          </svg>
          <p className="text-red-400 text-sm leading-snug">{error}</p>
        </div>
      )}

      {/* Progress steps */}
      {loading && (
        <div className="flex items-center gap-2 text-slate-400 text-xs">
          <svg className="animate-spin flex-shrink-0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" strokeLinecap="round" />
          </svg>
          <span>{stepLabel[step]}</span>
        </div>
      )}

      {/* CTA */}
      <button
        onClick={handleCall}
        disabled={loading}
        className="flex items-center justify-center gap-2 w-full py-3 bg-green hover:bg-green-dark disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors text-sm"
      >
        {loading ? (
          <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" strokeLinecap="round" />
          </svg>
        ) : (
          <PhoneIcon />
        )}
        {stepLabel[step]}
      </button>

      <p className="text-slate-600 text-xs text-center leading-snug">
        Make sure the host has their dashboard open at{' '}
        <span className="text-slate-500 font-mono">/@{username}/dashboard</span>
      </p>
    </div>
  );
}

function PhoneIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
    </svg>
  );
}
