'use client';

import { useEffect, useRef, useState, FormEvent, KeyboardEvent, ClipboardEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default function ResetPasswordPage() {
  const params = useSearchParams();
  const email  = params.get('email') ?? '';

  const [digits, setDigits]       = useState<string[]>(Array(6).fill(''));
  const [password, setPassword]   = useState('');
  const [confirm, setConfirm]     = useState('');
  const [error, setError]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [done, setDone]           = useState(false);
  const [cooldown, setCooldown]   = useState(0);
  const [showPass, setShowPass]   = useState(false);
  const [showConf, setShowConf]   = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const timerRef  = useRef<ReturnType<typeof setInterval> | null>(null);

  function startCooldown(seconds: number) {
    setCooldown(seconds);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown(prev => {
        if (prev <= 1) { clearInterval(timerRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  function handleDigitChange(index: number, value: string) {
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
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length < 6) { setError('Enter all 6 digits of the reset code'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirm) { setError('Passwords do not match'); return; }

    setError('');
    setLoading(true);
    try {
      const res  = await fetch(`${API}/api/auth/reset-password`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, otp, password }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? 'Reset failed');
        if (body.error?.toLowerCase().includes('invalid') || body.error?.toLowerCase().includes('expired')) {
          setDigits(Array(6).fill(''));
          inputRefs.current[0]?.focus();
        }
        return;
      }
      setDone(true);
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
      const res  = await fetch(`${API}/api/auth/forgot-password`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email }),
      });
      const body = await res.json();
      if (res.status === 429) { startCooldown(body.wait ?? 60); return; }
      if (!res.ok) { setError(body.error ?? 'Failed to resend'); return; }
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

  if (done) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-navy-dark via-navy to-navy flex items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-white tracking-tight">
              Haner<span className="text-electric">AI</span>
            </h1>
          </div>
          <div className="bg-navy-surface border border-navy-border rounded-2xl p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-green/10 border border-green/25 flex items-center justify-center mx-auto mb-5">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h2 className="text-white font-bold text-xl mb-2">Password reset!</h2>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Your password has been updated successfully.<br />You can now sign in with your new password.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center w-full py-3 bg-electric hover:bg-electric-dark text-white font-bold rounded-xl transition-colors text-sm"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-navy-dark via-navy to-navy flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Haner<span className="text-electric">AI</span>
          </h1>
          <p className="text-slate-400 text-sm mt-2">Choose a new password</p>
        </div>

        <div className="bg-navy-surface border border-navy-border rounded-2xl p-6">
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-electric/10 border border-electric/20 flex items-center justify-center mx-auto mb-4">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
            </div>
            <h2 className="text-white font-bold text-lg">Enter your reset code</h2>
            <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">
              We sent a code to <span className="text-white font-medium">{masked}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* 6-digit OTP */}
            <div>
              <label className="text-xs text-slate-400 mb-3 block">Reset code</label>
              <div className="flex justify-center gap-2.5">
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={el => { inputRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={e => handleDigitChange(i, e.target.value)}
                    onKeyDown={e => handleKeyDown(i, e)}
                    onPaste={i === 0 ? handlePaste : undefined}
                    disabled={loading}
                    style={{ height: '52px' }}
                    className={`w-11 text-center text-xl font-bold rounded-xl border bg-navy text-white transition-all focus:outline-none
                      ${d ? 'border-electric' : 'border-navy-border'}
                      focus:border-electric focus:ring-1 focus:ring-electric disabled:opacity-50`}
                    autoFocus={i === 0}
                  />
                ))}
              </div>
              <div className="mt-2 text-center">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0}
                  className="text-xs text-electric hover:underline disabled:text-slate-600 disabled:no-underline disabled:cursor-not-allowed transition-colors"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </div>

            {/* New password */}
            <div>
              <label className="text-xs text-slate-400 mb-1.5 block">New password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full bg-navy border border-navy-border rounded-xl px-4 py-3 pr-10 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                  tabIndex={-1}
                >
                  {showPass
                    ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
            </div>

            {/* Confirm password */}
            <div>
              <label className="text-xs text-slate-400 mb-1.5 block">Confirm new password</label>
              <div className="relative">
                <input
                  type={showConf ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className={`w-full bg-navy border rounded-xl px-4 py-3 pr-10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-1 transition-colors
                    ${confirm && confirm !== password
                      ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/30'
                      : 'border-navy-border focus:border-electric focus:ring-electric'
                    }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConf(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                  tabIndex={-1}
                >
                  {showConf
                    ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
              {confirm && confirm !== password && (
                <p className="text-red-400 text-xs mt-1.5">Passwords do not match</p>
              )}
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2.5">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || digits.join('').length < 6 || password.length < 8 || password !== confirm}
              className="w-full py-3 bg-electric hover:bg-electric-dark disabled:opacity-50 text-white font-bold rounded-xl transition-colors text-sm"
            >
              {loading ? 'Resetting…' : 'Reset Password'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-slate-400 mt-6">
          <Link href="/login" className="text-electric hover:underline font-medium">
            ← Back to Sign In
          </Link>
        </p>
      </div>
    </main>
  );
}
