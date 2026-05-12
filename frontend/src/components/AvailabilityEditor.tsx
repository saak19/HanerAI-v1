'use client';

import { useEffect, useState } from 'react';
import { getMyAvailability, updateMyAvailability } from '@/lib/api';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DEFAULT_START = '09:00';
const DEFAULT_END   = '17:00';

interface DaySlot {
  enabled:    boolean;
  start_time: string;
  end_time:   string;
}

interface Props {
  onSaved?: () => void;
  onError?: (msg: string) => void;
}

export default function AvailabilityEditor({ onSaved, onError }: Props) {
  const [slots, setSlots] = useState<DaySlot[]>(
    Array.from({ length: 7 }, () => ({ enabled: false, start_time: DEFAULT_START, end_time: DEFAULT_END })),
  );
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);

  useEffect(() => {
    getMyAvailability().then(rows => {
      setSlots(prev => prev.map((s, dow) => {
        const match = rows.find(r => r.day_of_week === dow);
        return match
          ? { enabled: true, start_time: match.start_time.slice(0, 5), end_time: match.end_time.slice(0, 5) }
          : s;
      }));
    }).finally(() => setLoading(false));
  }, []);

  function toggle(dow: number) {
    setSlots(prev => prev.map((s, i) => i === dow ? { ...s, enabled: !s.enabled } : s));
  }

  function setTime(dow: number, field: 'start_time' | 'end_time', value: string) {
    setSlots(prev => prev.map((s, i) => i === dow ? { ...s, [field]: value } : s));
  }

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    try {
      const payload = slots
        .map((s, i) => ({ ...s, day_of_week: i }))
        .filter(s => s.enabled)
        .map(({ day_of_week, start_time, end_time }) => ({ day_of_week, start_time, end_time }));
      await updateMyAvailability(payload);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      onSaved?.();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Failed to save schedule');
    } finally {
      setSaving(false);
    }
  }

  const enabledCount = slots.filter(s => s.enabled).length;

  return (
    <div className="bg-navy-surface border border-navy-border rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-navy-border">
        <div>
          <h3 className="text-white font-semibold text-sm">Availability Schedule</h3>
          <p className="text-slate-500 text-xs mt-0.5">
            {loading ? 'Loading…' : enabledCount === 0 ? 'No days enabled — visitors cannot book' : `${enabledCount} day${enabledCount !== 1 ? 's' : ''} available`}
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || loading}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-50 ${
            saved
              ? 'bg-green/15 border border-green/30 text-green'
              : 'bg-electric/15 hover:bg-electric/25 border border-electric/30 text-electric'
          }`}
        >
          {saving ? (
            <>
              <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" strokeLinecap="round" />
              </svg>
              Saving…
            </>
          ) : saved ? (
            <>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Saved
            </>
          ) : (
            'Save Schedule'
          )}
        </button>
      </div>

      {/* Day rows */}
      {loading ? (
        <div className="flex items-center justify-center py-10">
          <svg className="animate-spin w-5 h-5 text-electric/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" strokeLinecap="round" />
          </svg>
        </div>
      ) : (
        <div className="divide-y divide-navy-border/60">
          {slots.map((slot, dow) => (
            <div
              key={dow}
              className={`flex items-center gap-3 px-5 py-3.5 transition-colors ${slot.enabled ? '' : 'opacity-50'}`}
            >
              {/* Toggle */}
              <button
                onClick={() => toggle(dow)}
                className={`relative flex-shrink-0 w-9 h-5 rounded-full transition-colors ${
                  slot.enabled ? 'bg-electric' : 'bg-navy-border'
                }`}
                aria-label={`Toggle ${DAYS[dow]}`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    slot.enabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>

              {/* Day name */}
              <span className={`w-10 text-xs font-semibold flex-shrink-0 ${slot.enabled ? 'text-white' : 'text-slate-600'}`}>
                <span className="hidden sm:inline">{DAYS[dow].slice(0, 3)}</span>
                <span className="sm:hidden">{DAY_SHORT[dow]}</span>
              </span>

              {/* Time range */}
              {slot.enabled ? (
                <div className="flex items-center gap-2 flex-1 flex-wrap">
                  <input
                    type="time"
                    value={slot.start_time}
                    onChange={e => setTime(dow, 'start_time', e.target.value)}
                    className="bg-navy border border-navy-border text-white text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-electric/60 transition-colors"
                  />
                  <span className="text-slate-600 text-xs">to</span>
                  <input
                    type="time"
                    value={slot.end_time}
                    onChange={e => setTime(dow, 'end_time', e.target.value)}
                    className="bg-navy border border-navy-border text-white text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-electric/60 transition-colors"
                  />
                  <span className="text-slate-600 text-xs hidden sm:inline">
                    {(() => {
                      const [sh, sm] = slot.start_time.split(':').map(Number);
                      const [eh, em] = slot.end_time.split(':').map(Number);
                      const mins = (eh * 60 + em) - (sh * 60 + sm);
                      if (mins <= 0) return '';
                      const h = Math.floor(mins / 60), m = mins % 60;
                      return `· ${h > 0 ? `${h}h ` : ''}${m > 0 ? `${m}m` : ''}`;
                    })()}
                  </span>
                </div>
              ) : (
                <span className="text-slate-700 text-xs">Unavailable</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Empty state hint */}
      {!loading && enabledCount === 0 && (
        <div className="px-5 pb-4 pt-1">
          <p className="text-amber-500/70 text-xs">
            ⚠ Enable at least one day so visitors can book meetings with you.
          </p>
        </div>
      )}
    </div>
  );
}
