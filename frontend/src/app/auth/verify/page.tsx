'use client';

import { useEffect, useRef, useState, FormEvent, KeyboardEvent, ClipboardEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default function VerifyPage() {
  const router       = useRouter();
  const params       = useSearchParams();
  const email        = params.get('email') ?? '';

  const [digits, setDigits]     = useState<string[]>(Array(6).fill(''));
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inputRefs               = useRef<(HTMLInputElement | null)[]>([]);
  const timerRef                = useRef<ReturnType<typeof setInterval> | null>(null);

  // Start a cooldown counter (used after resend)
  function startCooldown(seconds: number) {
    setCooldown(seconds);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  function handleChange(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next  = [...digits];
    next[index] = digit;
    setDigits(next);
    setError('');
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = Array(6).fill('');
    pasted.split('').forEach((d, i) => { next[i] = d; });
    setDigits(next);
    setError('');
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length < 6) {
      setError('Enter all 6 digits');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res  = await fetch(`${API}/api/auth/verify`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, otp }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? 'Verification failed');
        setDigits(Array(6).fill(''));
        inputRefs.current[0]?.focus();
        return;
      }
      setSuccess(true);
      setTimeout(() => { router.push('/dashboard'); router.refresh(); }, 800);
    } catch {
      setError('Network error — is the backend running?');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0) return;
    setError('');
    try {
      const res  = await fetch(`${API}/api/auth/resend-otp`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const body = await res.json();
      if (res.status === 429) {
        startCooldown(body.wait ?? 60);
        return;
      }
      if (!res.ok) {
        setError(body.error ?? 'Failed to resend');
        return;
      }
      startCooldown(60);
      setDigits(Array(6).fill(''));
      inputRefs.current[0]?.focus();
    } catch {
      setError('Network error — could not resend');
    }
  }

  const masked = email
    ? email.replace(/(.{2})(.*)(@.*)/, (_, a, b, c) => a + b.replace(/./g, '•') + c)
    : '';

  return (
    <main className="min-h-screen bg-gradient-to-b from-navy-dark via-navy to-navy flex items-center justify-center px-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Haner<span className="text-electric">AI</span>
          </h1>
          <p className="text-slate-400 text-sm mt-2">Check your email</p>
        </div>

        <div className="bg-navy-surface border border-navy-border rounded-2xl p-6">

          {/* Icon + description */}
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-electric/10 border border-electric/20 flex items-center justify-center mx-auto mb-4">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
            </div>
            <h2 className="text-white font-bold text-lg">Verify your email</h2>
            <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">
              We sent a 6-digit code to<br />
              <span className="text-white font-medium">{masked}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 6-digit OTP inputs */}
            <div className="flex justify-center gap-2.5">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={el => { inputRefs.current[i] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  onChange={e => handleChange(i, e.target.value)}
                  onKeyDown={e => handleKeyDown(i, e)}
                  onPaste={i === 0 ? handlePaste : undefined}
                  disabled={loading || success}
                  className={`w-11 h-13 text-center text-xl font-bold rounded-xl border bg-navy text-white transition-all focus:outline-none
                    ${d ? 'border-electric' : 'border-navy-border'}
                    focus:border-electric focus:ring-1 focus:ring-electric
                    disabled:opacity-50`}
                  style={{ height: '52px' }}
                  autoFocus={i === 0}
                />
              ))}
            </div>

            {/* Error */}
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2.5">
                <p className="text-red-400 text-sm text-center">{error}</p>
              </div>
            )}

            {/* Success */}
            {success && (
              <div className="bg-green/10 border border-green/25 rounded-xl px-4 py-2.5 flex items-center justify-center gap-2">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <p className="text-green text-sm font-medium">Verified! Redirecting…</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || success || digits.join('').length < 6}
              className="w-full py-3 bg-electric hover:bg-electric-dark disabled:opacity-50 text-white font-bold rounded-xl transition-colors text-sm"
            >
              {loading ? 'Verifying…' : success ? 'Verified!' : 'Verify Account'}
            </button>
          </form>

          {/* Resend */}
          <div className="mt-5 text-center">
            <p className="text-slate-500 text-sm">
              Didn&apos;t receive the code?{' '}
              <button
                onClick={handleResend}
                disabled={cooldown > 0}
                className="text-electric hover:underline disabled:text-slate-600 disabled:no-underline disabled:cursor-not-allowed font-medium transition-colors"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </p>
          </div>
        </div>

        <p className="text-center text-sm text-slate-400 mt-6">
          Wrong email?{' '}
          <a href="/signup" className="text-electric hover:underline font-medium">
            Go back
          </a>
        </p>
      </div>
    </main>
  );
}
