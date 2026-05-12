'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { UserProfile, Booking, CallRecord, AnalyticsSummary } from '@/lib/api';
import { updateBookingStatus, updateMyStatus } from '@/lib/api';
import EditProfileForm from './EditProfileForm';
import PhotoUpload from './PhotoUpload';
import AvailabilityEditor from './AvailabilityEditor';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function formatDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAY_NAMES[date.getDay()]}, ${MONTH_NAMES[date.getMonth()]} ${d}`;
}

function fmt12(time: string) {
  const [h, min] = time.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(min).padStart(2, '0')} ${ampm}`;
}

function formatDuration(seconds: number | null): string {
  if (!seconds || seconds < 1) return '< 1 sec';
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function formatCallTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) return `Today ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  if (diffDays === 1) return `Yesterday ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' +
         d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const CALL_STATUS_STYLE: Record<CallRecord['status'], string> = {
  pending:  'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  active:   'bg-blue-500/10  text-blue-400  border-blue-500/20',
  ended:    'bg-slate-500/10 text-slate-400 border-slate-500/20',
  declined: 'bg-red-500/10   text-red-400   border-red-500/20',
};

interface Props {
  user: UserProfile;
  bookings: Booking[];
  calls: CallRecord[];
  analytics: AnalyticsSummary | null;
}

const BOOKING_STATUS_STYLE: Record<string, string> = {
  confirmed: 'bg-green/10 text-green border-green/20',
  pending:   'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  cancelled: 'bg-red-500/10 text-red-400 border-red-500/20',
};

function StatCard({
  label, value, sub, icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-navy-surface border border-navy-border rounded-2xl p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-electric/10 border border-electric/20 flex items-center justify-center flex-shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-slate-500 text-xs font-medium">{label}</p>
        <p className="text-white text-xl font-bold leading-tight">{value}</p>
        {sub && <p className="text-slate-500 text-xs mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function DashboardClient({ user: initialUser, bookings: initialBookings, calls, analytics }: Props) {
  const [user, setUser]           = useState(initialUser);
  const [editing, setEditing]     = useState(false);
  const [bookings, setBookings]   = useState<Booking[]>(initialBookings);
  const [updating, setUpdating]   = useState<number | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [toast, setToast]         = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = useCallback((msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  }, []);

  async function handleStatusChange(newStatus: 'online' | 'offline' | 'busy') {
    setStatusLoading(true);
    try {
      await updateMyStatus(newStatus);
      setUser(prev => ({ ...prev, status: newStatus }));
    } catch {
      // silently ignore — UI stays in sync from last known state
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleBookingAction(id: number, status: 'confirmed' | 'cancelled') {
    setUpdating(id);
    setBookingError(null);
    try {
      const updated = await updateBookingStatus(id, status);
      setBookings(prev => prev.map(b => b.id === id ? { ...b, status: updated.status } : b));
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Failed to update booking');
    } finally {
      setUpdating(null);
    }
  }

  const statusDot =
    user.status === 'online'  ? 'bg-green'         :
    user.status === 'busy'    ? 'bg-amber-400'      :
                                'bg-slate-500';

  return (
    <div className="flex flex-col xl:flex-row gap-5 items-start">

      {/* ── Toast ── */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium shadow-xl border backdrop-blur-sm transition-all ${
          toast.ok ? 'bg-green/10 border-green/25 text-green' : 'bg-red-500/10 border-red-500/25 text-red-400'
        }`}>
          {toast.ok
            ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          }
          {toast.msg}
        </div>
      )}

      {/* ══════════════════════════════════════════
          LEFT — Bookings + Call history
      ══════════════════════════════════════════ */}
      <div className="w-full xl:w-[340px] flex-shrink-0 space-y-5">

        {/* Bookings */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-white font-semibold">Bookings</h3>
            <span className="text-slate-500 text-xs">{bookings.length} total</span>
          </div>
          {bookingError && <p className="text-red-400 text-xs mb-2 px-1">{bookingError}</p>}

          {bookings.length === 0 ? (
            <div className="bg-navy-surface border border-navy-border rounded-2xl p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-navy border border-navy-border flex items-center justify-center mx-auto mb-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-slate-400 text-sm">No bookings yet</p>
              <p className="text-slate-600 text-xs mt-1">Share your profile link to start receiving bookings</p>
            </div>
          ) : (
            <div className="bg-navy-surface border border-navy-border rounded-2xl overflow-hidden">
              <div className="divide-y divide-navy-border/50">
                {bookings.map(b => (
                  <div key={b.id} className="px-4 py-3 space-y-2 hover:bg-navy-light/20 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-white text-sm font-medium truncate">{b.visitor_name}</p>
                        <p className="text-slate-500 text-xs truncate">{b.visitor_email}</p>
                      </div>
                      <span className={`flex-shrink-0 px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${BOOKING_STATUS_STYLE[b.status] ?? 'bg-slate-500/10 text-slate-400 border-slate-500/20'}`}>
                        {b.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-slate-300 text-xs font-medium">{formatDate(b.date)}</p>
                        <p className="text-electric text-xs">{fmt12(b.time)}</p>
                      </div>
                      <div className="flex gap-1.5">
                        {b.status !== 'confirmed' && b.status !== 'cancelled' && (
                          <button onClick={() => handleBookingAction(b.id, 'confirmed')} disabled={updating === b.id}
                            className="px-2.5 py-1 rounded-lg bg-green/10 hover:bg-green/20 text-green text-xs font-medium border border-green/20 transition-colors disabled:opacity-50">
                            {updating === b.id ? '…' : 'Confirm'}
                          </button>
                        )}
                        {b.status !== 'cancelled' && (
                          <button onClick={() => handleBookingAction(b.id, 'cancelled')} disabled={updating === b.id}
                            className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-medium border border-red-500/20 transition-colors disabled:opacity-50">
                            {updating === b.id ? '…' : 'Cancel'}
                          </button>
                        )}
                        {b.status === 'cancelled' && <span className="text-slate-600 text-xs self-center">—</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Call history */}
        <div>
          <h3 className="text-white font-semibold mb-3">Call history</h3>
          {calls.length === 0 ? (
            <div className="bg-navy-surface border border-navy-border rounded-2xl p-6 text-center">
              <div className="w-10 h-10 rounded-full bg-navy border border-navy-border flex items-center justify-center mx-auto mb-3">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
                </svg>
              </div>
              <p className="text-slate-400 text-sm">No calls yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {calls.map(call => (
                <div key={call.id} className="bg-navy-surface border border-navy-border rounded-xl px-4 py-3 flex items-center gap-3">
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center border ${
                    call.status === 'ended'    ? 'bg-slate-500/10 border-slate-500/20' :
                    call.status === 'declined' ? 'bg-red-500/10   border-red-500/20'   :
                    call.status === 'active'   ? 'bg-blue-500/10  border-blue-500/20'  :
                                                 'bg-yellow-500/10 border-yellow-500/20'
                  }`}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                      stroke={call.status === 'ended' ? '#94a3b8' : call.status === 'declined' ? '#f87171' : call.status === 'active' ? '#60a5fa' : '#facc15'}
                      strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-xs font-medium truncate">{call.caller_name}</p>
                    {call.caller_email && <p className="text-slate-500 text-xs truncate">{call.caller_email}</p>}
                  </div>
                  {call.duration_seconds != null && (
                    <span className="flex-shrink-0 text-slate-400 text-xs tabular-nums">{formatDuration(call.duration_seconds)}</span>
                  )}
                  <span className={`flex-shrink-0 px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${CALL_STATUS_STYLE[call.status]}`}>
                    {call.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════
          MIDDLE — Analytics + Schedule
      ══════════════════════════════════════════ */}
      <div className="flex-1 min-w-0 space-y-5">

        {/* Stat cards */}
        {analytics && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                label="Card visits"
                value={analytics.total_visits.toLocaleString()}
                sub="All time"
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                  </svg>
                }
              />
              <StatCard
                label="Book clicks"
                value={analytics.total_clicks.toLocaleString()}
                sub="All time"
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                }
              />
              <StatCard
                label="Conversion"
                value={`${analytics.conversion_rate}%`}
                sub="Clicks / visits"
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
                  </svg>
                }
              />
              <StatCard
                label="Upcoming"
                value={analytics.upcoming_bookings.toLocaleString()}
                sub="Bookings"
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                }
              />
            </div>

            {/* Visit chart */}
            <div className="bg-navy-surface border border-navy-border rounded-2xl p-5">
              <p className="text-white text-sm font-semibold mb-4">Visits — last 7 days</p>
              <ResponsiveContainer width="100%" height={140}>
                <AreaChart data={analytics.daily_visits} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                  <defs>
                    <linearGradient id="visitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#4A90D9" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4A90D9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false}
                    tickFormatter={(v: string) => { const d = new Date(v + 'T00:00:00'); return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`; }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', fontSize: '12px', color: '#fff' }}
                    labelFormatter={(v) => { const d = new Date(String(v) + 'T00:00:00'); return `${DAY_NAMES[d.getDay()]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`; }}
                    formatter={(value) => [value ?? 0, 'Visits']}
                  />
                  <Area type="monotone" dataKey="visits" stroke="#4A90D9" strokeWidth={2} fill="url(#visitGrad)" dot={false} activeDot={{ r: 4, fill: '#4A90D9', strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* Availability schedule */}
        <AvailabilityEditor
          onSaved={() => showToast('Schedule saved!')}
          onError={msg => showToast(msg, false)}
        />
      </div>

      {/* ══════════════════════════════════════════
          RIGHT — Profile
      ══════════════════════════════════════════ */}
      <div className="w-full xl:w-64 2xl:w-72 flex-shrink-0 space-y-4">

        {!editing ? (
          <div className="bg-navy-surface border border-navy-border rounded-2xl overflow-hidden">
            {/* Header band */}
            <div className="h-14 bg-gradient-to-br from-electric/20 via-navy-light to-navy-surface" />

            {/* Avatar overlapping band */}
            <div className="px-5 pb-5 -mt-7">
              <div className="relative inline-block mb-3">
                <PhotoUpload
                  photoUrl={user.photo ?? null}
                  name={user.name}
                  onUploadComplete={(relPath) => {
                    setUser(prev => ({ ...prev, photo: relPath }));
                    showToast('Profile photo updated!');
                  }}
                  onError={(msg) => showToast(msg, false)}
                />
                <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-navy-surface ${statusDot}`} />
              </div>

              <h2 className="text-white font-bold text-sm leading-tight">{user.name}</h2>
              {user.title && <p className="text-electric text-xs font-medium mt-0.5">{user.title}</p>}
              {user.bio && <p className="text-slate-400 text-xs mt-2 leading-relaxed line-clamp-3">{user.bio}</p>}

              {/* Status */}
              <div className="border-t border-navy-border mt-4 pt-4">
                <p className="text-slate-600 text-[10px] uppercase tracking-widest font-semibold mb-2">Status</p>
                <div className="flex gap-1.5 flex-wrap">
                  {(['online', 'busy', 'offline'] as const).map(s => {
                    const isActive = (user.status ?? 'offline') === s;
                    const activeStyle =
                      s === 'online'  ? 'bg-green/15 text-green border-green/30' :
                      s === 'busy'    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30' :
                                        'bg-slate-600/20 text-slate-400 border-slate-500/30';
                    return (
                      <button key={s} onClick={() => handleStatusChange(s)} disabled={statusLoading || isActive}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all disabled:cursor-not-allowed ${
                          isActive ? activeStyle : 'text-slate-600 border-transparent hover:text-slate-400 hover:border-navy-border'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${s === 'online' ? 'bg-green' : s === 'busy' ? 'bg-amber-400' : 'bg-slate-500'}`} />
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Links */}
              <div className="border-t border-navy-border mt-4 pt-4 space-y-2">
                <Link href={`/@${user.username}`} target="_blank"
                  className="flex items-center gap-2 px-3 py-2 bg-electric/8 hover:bg-electric/15 border border-electric/20 text-electric rounded-xl text-xs font-medium transition-colors group">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  <span className="flex-1">Public profile</span>
                  <span className="text-electric/40 group-hover:text-electric/70">↗</span>
                </Link>
                <Link href={`/@${user.username}/book`} target="_blank"
                  className="flex items-center gap-2 px-3 py-2 bg-navy hover:bg-navy-light border border-navy-border text-slate-400 hover:text-white rounded-xl text-xs font-medium transition-colors group">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="flex-1">Booking page</span>
                  <span className="text-slate-600 group-hover:text-slate-400">↗</span>
                </Link>
              </div>

              <button onClick={() => setEditing(true)}
                className="mt-4 w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-navy hover:bg-navy-light border border-navy-border text-slate-400 hover:text-white rounded-xl text-xs font-medium transition-colors">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit Profile
              </button>
            </div>
          </div>
        ) : (
          <EditProfileForm
            profile={user}
            onSaved={updated => { setUser(updated); setEditing(false); }}
            onCancel={() => setEditing(false)}
          />
        )}
      </div>

    </div>
  );
}
