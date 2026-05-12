'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { UserProfile, AvailabilitySlot, Booking, createBooking, getBookedSlots, resolvePhotoUrl } from '@/lib/api';
import CalendarPicker from './CalendarPicker';

// ── helpers ───────────────────────────────────────────────────────────────────

function generateTimeSlots(startTime: string, endTime: string, interval = 30): string[] {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const slots: string[] = [];
  let cur = sh * 60 + sm;
  const end = eh * 60 + em;
  while (cur < end) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    cur += interval;
  }
  return slots;
}

function fmt12(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

function fmtDate(dateStr: string): string {
  if (!dateStr) return '';
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric',
  });
}

function fmtDateLong(dateStr: string): string {
  if (!dateStr) return '';
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

// ── ICS download ──────────────────────────────────────────────────────────────

function downloadICS(date: string, time: string, ownerName: string, visitorName: string) {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi]    = time.split(':').map(Number);
  const pad        = (n: number) => String(n).padStart(2, '0');
  const dtStart    = `${y}${pad(mo)}${pad(d)}T${pad(h)}${pad(mi)}00`;
  const endTotal   = h * 60 + mi + 30;
  const dtEnd      = `${y}${pad(mo)}${pad(d)}T${pad(Math.floor(endTotal / 60) % 24)}${pad(endTotal % 60)}00`;
  const uid        = `booking-${date}-${time.replace(':', '')}-${Date.now()}@hanerai.app`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HanerAI//HanerAI//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:Meeting with ${ownerName}`,
    `DESCRIPTION:Booking confirmed with ${ownerName} via HanerAI. Attendee: ${visitorName}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `meeting-${date}.ics`; a.click();
  URL.revokeObjectURL(url);
}

// ── step indicator ────────────────────────────────────────────────────────────

function StepIndicator({ current }: { current: 1 | 2 | 3 }) {
  const steps = [
    { n: 1, label: 'Date & Time' },
    { n: 2, label: 'Details'    },
    { n: 3, label: 'Confirmed'  },
  ] as const;
  return (
    <div className="flex items-start justify-center gap-0 mb-7">
      {steps.map((s, i) => (
        <div key={s.n} className="flex items-start">
          <div className="flex flex-col items-center w-16">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
              s.n < current  ? 'bg-electric text-white' :
              s.n === current ? 'bg-electric text-white ring-4 ring-electric/20' :
                               'bg-navy-light text-slate-600 border border-navy-border'
            }`}>
              {s.n < current
                ? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                : s.n}
            </div>
            <span className={`text-xs mt-1.5 text-center leading-none ${s.n === current ? 'text-electric' : 'text-slate-600'}`}>
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`w-8 h-px mt-3.5 ${s.n < current ? 'bg-electric' : 'bg-navy-border'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ── main ──────────────────────────────────────────────────────────────────────

interface Props {
  profile:      UserProfile;
  availability: AvailabilitySlot[];
}

export default function BookingFlow({ profile, availability }: Props) {
  const [step,         setStep]        = useState<1 | 2 | 3>(1);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [name,         setName]         = useState('');
  const [email,        setEmail]        = useState('');
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState('');
  const [booking,      setBooking]      = useState<Booking | null>(null);
  const [bookedSlots,  setBookedSlots]  = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  useEffect(() => {
    if (!selectedDate) { setBookedSlots([]); return; }
    setSlotsLoading(true);
    getBookedSlots(profile.id, selectedDate)
      .then(setBookedSlots)
      .catch(() => setBookedSlots([]))
      .finally(() => setSlotsLoading(false));
  }, [selectedDate, profile.id]);

  const handleDateSelect = (date: string) => { setSelectedDate(date); setSelectedTime(''); };

  const allSlots = (() => {
    if (!selectedDate) return [];
    const dow = new Date(`${selectedDate}T00:00:00`).getDay();
    return availability
      .filter(a => a.day_of_week === dow)
      .flatMap(a => generateTimeSlots(a.start_time, a.end_time));
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const result = await createBooking({
        username: profile.username, visitor_name: name,
        visitor_email: email, date: selectedDate, time: selectedTime,
      });
      setBooking(result);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-dark to-navy px-4 py-6">
      <div className="max-w-md mx-auto">

        {/* Header */}
        <div className="flex items-center gap-3 mb-7 px-1">
          <Link href={`/@${profile.username}`}
            className="text-slate-500 hover:text-white transition-colors flex-shrink-0" aria-label="Back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <div className="relative w-9 h-9 rounded-full overflow-hidden ring-2 ring-electric/30 flex-shrink-0">
            {resolvePhotoUrl(profile.photo)
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={resolvePhotoUrl(profile.photo)!} alt={profile.name} className="w-full h-full object-cover" />
              : <div className="w-full h-full bg-electric/10 flex items-center justify-center text-electric font-bold text-sm">{profile.name[0]}</div>
            }
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-white font-semibold text-sm leading-tight truncate">{profile.name}</p>
            {profile.title && <p className="text-electric text-xs truncate">{profile.title}</p>}
          </div>
        </div>

        <StepIndicator current={step} />

        {/* ── Step 1: Calendar + time slots ── */}
        {step === 1 && (
          <div className="bg-navy-surface rounded-2xl border border-navy-border p-5">
            <CalendarPicker availability={availability} selectedDate={selectedDate} onSelect={handleDateSelect} />

            {selectedDate && (
              <div className="mt-5 pt-5 border-t border-navy-border">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                  {fmtDate(selectedDate)}
                </p>
                {slotsLoading ? (
                  <div className="flex items-center gap-2 text-slate-500 text-sm py-2">
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" strokeLinecap="round" />
                    </svg>
                    Checking availability…
                  </div>
                ) : allSlots.length === 0 ? (
                  <p className="text-slate-500 text-sm py-2">No available slots for this day.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {allSlots.map(slot => {
                      const isBooked   = bookedSlots.includes(slot);
                      const isSelected = selectedTime === slot;
                      return (
                        <button key={slot} onClick={() => !isBooked && setSelectedTime(slot)}
                          disabled={isBooked}
                          className={`py-2.5 rounded-xl text-xs font-medium border transition-all ${
                            isBooked   ? 'border-navy-border text-slate-700 bg-navy/40 cursor-not-allowed' :
                            isSelected ? 'bg-electric border-electric text-white shadow-glow' :
                                         'border-navy-border text-slate-300 hover:border-electric/50 hover:text-electric bg-transparent'
                          }`}>
                          {fmt12(slot)}
                          {isBooked && <span className="block text-[10px] text-slate-700 mt-0.5">Booked</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {selectedDate && selectedTime && (
              <button onClick={() => setStep(2)}
                className="mt-5 w-full py-3.5 bg-electric hover:bg-electric-dark text-white font-semibold rounded-xl transition-colors text-sm">
                Continue →
              </button>
            )}
          </div>
        )}

        {/* ── Step 2: Details form ── */}
        {step === 2 && (
          <div className="bg-navy-surface rounded-2xl border border-navy-border p-5">
            <div className="flex items-center gap-3 mb-5 p-3 bg-electric/5 rounded-xl border border-electric/20">
              <div className="w-8 h-8 rounded-lg bg-electric/15 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-electric" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <p className="text-white text-sm font-medium">{fmtDate(selectedDate)}</p>
                <p className="text-electric text-xs mt-0.5">{fmt12(selectedTime)}</p>
              </div>
            </div>

            <h2 className="text-white font-semibold mb-4 text-sm">Your Details</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">Your Name</label>
                <input type="text" required value={name} onChange={e => setName(e.target.value)}
                  placeholder="Jane Smith"
                  className="w-full px-4 py-3 rounded-xl bg-navy border border-navy-border text-white placeholder-slate-700 focus:outline-none focus:border-electric/60 focus:ring-1 focus:ring-electric/20 text-sm transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">Email Address</label>
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="jane@example.com"
                  className="w-full px-4 py-3 rounded-xl bg-navy border border-navy-border text-white placeholder-slate-700 focus:outline-none focus:border-electric/60 focus:ring-1 focus:ring-electric/20 text-sm transition-colors" />
              </div>
              {error && (
                <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
                  <svg className="flex-shrink-0 mt-0.5" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" /><path strokeLinecap="round" d="M12 8v4M12 16h.01" />
                  </svg>
                  <p className="text-red-400 text-sm leading-snug">{error}</p>
                </div>
              )}
              <button type="submit" disabled={loading}
                className="w-full py-3.5 bg-electric hover:bg-electric-dark text-white font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm mt-1">
                {loading ? 'Confirming…' : 'Confirm Booking'}
              </button>
            </form>
            <button onClick={() => setStep(1)}
              className="mt-3 w-full py-2 text-xs text-slate-600 hover:text-slate-400 transition-colors">
              ← Change date or time
            </button>
          </div>
        )}

        {/* ── Step 3: Success screen ── */}
        {step === 3 && (
          <div className="bg-navy-surface rounded-2xl border border-navy-border p-8 text-center">
            <div className="flex justify-center mb-5">
              <div className="w-20 h-20 rounded-full bg-green/10 border-2 border-green/50 flex items-center justify-center">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#25D366" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>

            <h2 className="text-2xl font-bold text-white mb-1">Booking Confirmed!</h2>
            <p className="text-slate-400 text-sm mb-6">
              Confirmation sent to <span className="text-slate-300">{email}</span>
            </p>

            {/* Confirmation details card */}
            <div className="bg-navy border border-navy-border rounded-2xl p-5 mb-6 text-left space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-electric/10 flex items-center justify-center flex-shrink-0">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#4a90d9" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round"
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-white font-semibold text-sm">{fmtDateLong(selectedDate)}</p>
                  <p className="text-electric text-xs">{fmt12(selectedTime)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 pt-3 border-t border-navy-border">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-green/10 flex items-center justify-center">
                  {resolvePhotoUrl(profile.photo)
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={resolvePhotoUrl(profile.photo)!} alt={profile.name} className="w-full h-full object-cover" />
                    : <span className="text-green text-sm font-bold">{profile.name[0]}</span>
                  }
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Meeting with</p>
                  <p className="text-white text-sm font-semibold">{profile.name}</p>
                </div>
              </div>
              {booking && (
                <div className="flex items-center justify-between pt-3 border-t border-navy-border">
                  <span className="text-slate-500 text-xs">Booking ID</span>
                  <span className="text-slate-400 text-xs font-mono">#{booking.id}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => downloadICS(selectedDate, selectedTime, profile.name, name)}
                className="w-full py-3 bg-electric/10 hover:bg-electric/20 border border-electric/30 text-electric font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Add to Calendar (.ics)
              </button>
              <Link href={`/@${profile.username}`}
                className="w-full py-3 border border-navy-border text-slate-400 hover:text-white hover:border-slate-500 rounded-xl transition-colors text-sm text-center">
                Back to profile
              </Link>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
