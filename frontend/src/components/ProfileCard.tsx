'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserProfile, resolvePhotoUrl, trackVisit, trackClick } from '@/lib/api';

interface Props {
  profile: UserProfile;
}

function SunIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function PeopleIcon({ color }: { color: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function GridIcon({ color }: { color: string }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

export default function ProfileCard({ profile }: Props) {
  const [isDark, setIsDark] = useState(false);
  const initial = profile.name.trim()[0]?.toUpperCase() ?? '?';
  const photoSrc = resolvePhotoUrl(profile.photo)
    ?? `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(profile.name)}`;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setIsDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    trackVisit(profile.username);
  }, [profile.username]);

  const c = {
    pageBg:        isDark ? '#0f0f12'                        : '#e8eaf0',
    cardBg:        isDark ? 'rgba(15,15,20,0.55)'            : 'rgba(255,255,255,0.25)',
    cardBorder:    isDark ? '1.5px solid rgba(255,255,255,0.08)' : '1.5px solid rgba(255,255,255,0.6)',
    cardShadow:    isDark
      ? '0 8px 32px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06)'
      : '0 8px 32px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.8)',
    glassOverlay:  isDark ? 'rgba(10,10,15,0.55)'            : 'rgba(255,255,255,0.55)',
    glassBorderTop:isDark ? '1px solid rgba(255,255,255,0.1)': '1px solid rgba(255,255,255,0.4)',
    textPrimary:   isDark ? '#FFFFFF'                        : '#111111',
    textSecondary: isDark ? 'rgba(255,255,255,0.70)'         : '#444444',
    toggleBg:      isDark ? 'rgba(255,255,255,0.08)'         : 'rgba(255,255,255,0.7)',
    toggleBorder:  isDark ? 'rgba(255,255,255,0.12)'         : 'rgba(255,255,255,0.6)',
    btnBorder:     isDark ? 'rgba(255,255,255,0.18)'         : 'rgba(0,0,0,0.15)',
    footerText:    isDark ? '#555555'                        : '#BBBBBB',
    footerBrand:   isDark ? '#777777'                        : '#999999',
  };

  const T = 'background-color 300ms ease, box-shadow 300ms ease, color 300ms ease, border-color 300ms ease';

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: c.pageBg,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        position: 'relative',
        transition: 'background-color 300ms ease',
      }}
    >
      {/* Dark / light toggle */}
      <button
        onClick={() => setIsDark(d => !d)}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        style={{
          position: 'absolute',
          top: '24px',
          right: '24px',
          width: '38px',
          height: '38px',
          borderRadius: '50%',
          border: `1px solid ${c.toggleBorder}`,
          backgroundColor: c.toggleBg,
          color: c.textPrimary,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: T,
        }}
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
      </button>

      {/* Card */}
      <div
        style={{
          width: '280px',
          height: '420px',
          borderRadius: '28px',
          border: c.cardBorder,
          backgroundColor: c.cardBg,
          boxShadow: c.cardShadow,
          overflow: 'hidden',
          position: 'relative',
          transition: 'box-shadow 300ms ease, border-color 300ms ease',
        }}
      >
        {/* ── Photo fills entire card ── */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoSrc}
          alt={profile.name}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />

        {/* ── Frosted glass overlay — name, bio, stats ── */}
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            background: c.glassOverlay,
            borderTop: c.glassBorderTop,
            borderRadius: '0 0 28px 28px',
            transition: 'background 300ms ease, border-color 300ms ease',
          }}
        >
          {/* Text section */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '16px 20px 10px',
              gap: '6px',
            }}
          >
            {/* Name + verified badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <h1
                style={{
                  margin: 0,
                  fontSize: '20px',
                  fontWeight: '700',
                  lineHeight: 1.2,
                  color: c.textPrimary,
                  transition: 'color 300ms ease',
                }}
              >
                {profile.name}
              </h1>
              {profile.verified && (
                <span
                  title="Verified"
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    backgroundColor: '#25D366',
                  }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
              )}
            </div>

            {/* Bio — 2-line clamp */}
            {profile.bio && (
              <p
                style={{
                  margin: 0,
                  fontSize: '14px',
                  fontWeight: 400,
                  lineHeight: 1.45,
                  color: c.textSecondary,
                  textAlign: 'center',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  transition: 'color 300ms ease',
                }}
              >
                {profile.bio}
              </p>
            )}
          </div>

          {/* Stats row */}
          <div
            style={{
              height: '58px',
              borderTop: c.glassBorderTop,
              display: 'flex',
              alignItems: 'center',
              transition: 'border-color 300ms ease',
            }}
          >
            {/* Stat — clients */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
              <PeopleIcon color={c.textSecondary} />
              <span style={{ fontSize: '13px', fontWeight: 600, color: c.textPrimary, transition: 'color 300ms ease' }}>
                {(profile as UserProfile & { clients_count?: number }).clients_count ?? 0}
              </span>
            </div>

            <div style={{ width: '1px', height: '22px', backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)', flexShrink: 0 }} />

            {/* Stat — sessions */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
              <GridIcon color={c.textSecondary} />
              <span style={{ fontSize: '13px', fontWeight: 600, color: c.textPrimary, transition: 'color 300ms ease' }}>
                {(profile as UserProfile & { sessions_count?: number }).sessions_count ?? 0}
              </span>
            </div>

            <div style={{ width: '1px', height: '22px', backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)', flexShrink: 0 }} />

            {/* Action button */}
            <div style={{ flex: 1.3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Link
                href={`/@${profile.username}/book`}
                onClick={() => trackClick(profile.username)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '6px 13px',
                  borderRadius: '100px',
                  border: `1.5px solid ${c.btnBorder}`,
                  backgroundColor: '#FFFFFF',
                  color: '#1A1A1A',
                  fontSize: '12px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                  transition: 'border-color 300ms ease',
                }}
              >
                <CalendarIcon />
                Book +
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Powered-by */}
      <p style={{ marginTop: '18px', fontSize: '11px', color: c.footerText, transition: 'color 300ms ease' }}>
        Powered by{' '}
        <span style={{ fontWeight: 600, color: c.footerBrand, transition: 'color 300ms ease' }}>HanerAI</span>
      </p>
    </div>
  );
}
