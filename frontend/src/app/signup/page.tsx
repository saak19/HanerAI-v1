'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    username: '',
    name:     '',
    email:    '',
    password: '',
  });
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  function set(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/auth/signup`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(form),
        },
      );

      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? 'Sign up failed');
        return;
      }

      router.push(`/auth/verify?email=${encodeURIComponent(form.email)}`);
    } catch {
      setError('Network error — is the backend running?');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-navy-dark via-navy to-navy flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Haner<span className="text-electric">AI</span>
          </h1>
          <p className="text-slate-400 text-sm mt-2">Create your scheduling page</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-navy-surface border border-navy-border rounded-2xl p-6 space-y-4"
        >
          <div>
            <label className="text-xs text-slate-400 mb-1.5 block">Username</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">@</span>
              <input
                type="text"
                autoComplete="username"
                required
                pattern="[a-zA-Z0-9_-]+"
                title="Only letters, numbers, underscores, and hyphens"
                value={form.username}
                onChange={e => set('username', e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                placeholder="yourname"
                className="w-full bg-navy border border-navy-border rounded-xl pl-8 pr-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-1.5 block">Full name</label>
            <input
              type="text"
              autoComplete="name"
              required
              value={form.name}
              onChange={e => set('name', e.target.value)}
              placeholder="Jane Doe"
              className="w-full bg-navy border border-navy-border rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-1.5 block">Email</label>
            <input
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={e => set('email', e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-navy border border-navy-border rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-1.5 block">Password</label>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={form.password}
              onChange={e => set('password', e.target.value)}
              placeholder="At least 8 characters"
              className="w-full bg-navy border border-navy-border rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2.5">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-electric hover:bg-electric-dark disabled:opacity-60 text-white font-bold rounded-xl transition-colors text-sm"
          >
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-400 mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-electric hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
