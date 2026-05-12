'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSocket } from '@/lib/socket';

// ── Toast types ───────────────────────────────────────────────────────────────
interface BookingToast {
  id:           number;
  visitorName:  string;
  date:         string;
  time:         string;
}

function fmt12(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

function fmtToastDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Soft single-ping for booking notifications — uses its own lazy AudioContext
let _pingCtx: AudioContext | null = null;
function pingNotification() {
  try {
    if (!_pingCtx) _pingCtx = new AudioContext();
    const ctx = _pingCtx;
    if (ctx.state === 'suspended') { ctx.resume().then(() => ping(ctx)).catch(() => null); return; }
    ping(ctx);
  } catch { /* blocked */ }
}
function ping(ctx: AudioContext) {
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 1047; // C6 — bright, pleasant
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.6);
}

interface IncomingCall {
  roomId: string;
  callerName: string;
  callerEmail?: string;
}

// ── Ringtone ──────────────────────────────────────────────────────────────────
// Web Audio API oscillator-based beep loop.
//
// CRITICAL: start() must NEVER be called inside a React state updater function.
// State updaters run twice in StrictMode — calling start() twice creates two
// setInterval loops but only the second ID is stored in timerRef, so the first
// interval leaks and beeps forever even after stop() is called.
//
// activeRef is the intent flag that guards the async resume() path: if stop()
// fires while AudioContext.resume() is still pending, the .then() sees
// activeRef===false and aborts before creating the interval.
function useRingtone() {
  const ctxRef    = useRef<AudioContext | null>(null);
  const timerRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRef = useRef(false);

  // Warm up AudioContext on first user gesture (browser autoplay policy).
  useEffect(() => {
    function warmUp() {
      try {
        if (!ctxRef.current) ctxRef.current = new AudioContext();
        else if (ctxRef.current.state === 'suspended') ctxRef.current.resume();
      } catch { /* blocked */ }
    }
    document.addEventListener('click',      warmUp, { once: true });
    document.addEventListener('keydown',    warmUp, { once: true });
    document.addEventListener('touchstart', warmUp, { once: true });
    return () => {
      document.removeEventListener('click',      warmUp);
      document.removeEventListener('keydown',    warmUp);
      document.removeEventListener('touchstart', warmUp);
    };
  }, []);

  function beep() {
    const ctx = ctxRef.current;
    if (!ctx || ctx.state !== 'running') return;
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.45);
  }

  function start() {
    activeRef.current = true;
    try {
      if (!ctxRef.current) ctxRef.current = new AudioContext();
      if (ctxRef.current.state === 'suspended') {
        ctxRef.current.resume().then(() => {
          if (!activeRef.current) return; // stop() was called while resume() was pending
          beep();
          timerRef.current = setInterval(beep, 1600);
        }).catch(() => null);
      } else {
        beep();
        timerRef.current = setInterval(beep, 1600);
      }
    } catch { /* audio unavailable */ }
  }

  function stop() {
    // Set intent flag FIRST so any in-flight .then() sees it before running
    activeRef.current = false;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  return { start, stop };
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function GlobalCallListener() {
  const router   = useRouter();
  const ringtone = useRingtone();

  const [username, setUsername] = useState<string | null>(null);
  const [call,     setCall]     = useState<IncomingCall | null>(null);
  const [toasts,   setToasts]   = useState<BookingToast[]>([]);

  // callRef mirrors call state for synchronous reads inside socket handlers
  const callRef  = useRef<IncomingCall | null>(null);
  const queueRef = useRef<IncomingCall[]>([]);

  useEffect(() => { callRef.current = call; }, [call]);

  // ── Ringtone lifecycle — owned entirely by this effect ────────────────────
  // start() is ONLY ever called here, never inside a state updater.
  // The effect re-runs when call?.roomId changes (new call or queue advance),
  // and the cleanup always runs stop() before the next start().
  useEffect(() => {
    if (!call) return;
    ringtone.start();
    return () => ringtone.stop();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.roomId]);

  // ── 1. Identify who is logged in ──────────────────────────────────────────
  useEffect(() => {
    const url = `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/auth/me`;
    fetch(url, { credentials: 'include', cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then((user: { username?: string } | null) => {
        if (user?.username) setUsername(user.username);
      })
      .catch(() => null);
  }, []);

  // ── 2. Socket listeners ───────────────────────────────────────────────────
  useEffect(() => {
    if (!username) return;

    const socket = getSocket();
    socket.emit('join-dashboard', username);

    socket.on('incoming-call', (data: IncomingCall) => {
      if (callRef.current) {
        // Modal already showing — queue, don't touch ringtone state
        queueRef.current.push(data);
      } else {
        // Pure state update — no audio side effects here
        setCall(data);
      }
    });

    socket.on('call-cancelled', (cancelledRoomId: string) => {
      queueRef.current = queueRef.current.filter(c => c.roomId !== cancelledRoomId);
      if (callRef.current?.roomId === cancelledRoomId) {
        setCall(queueRef.current.shift() ?? null);
      }
    });

    socket.on('new-booking', (data: { id: number; visitorName: string; date: string; time: string }) => {
      pingNotification();
      setToasts(prev => [...prev, { id: data.id, visitorName: data.visitorName, date: data.date, time: data.time }]);
    });

    return () => {
      socket.off('incoming-call');
      socket.off('call-cancelled');
      socket.off('new-booking');
    };
  }, [username]);

  // ── 3. Auto-dismiss after 30 s if not answered ───────────────────────────
  useEffect(() => {
    if (!call) return;
    const t = setTimeout(() => {
      getSocket().emit('call-declined', call.roomId);
      fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/calls/${call.roomId}`,
        { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'declined' }) },
      ).catch(() => null);
      // State change triggers ringtone effect cleanup → stop()
      setCall(queueRef.current.shift() ?? null);
    }, 30_000);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.roomId]);

  // ── Action handlers ───────────────────────────────────────────────────────
  function accept() {
    if (!call || !username) return;
    const { roomId, callerName } = call;
    // Explicit immediate stop — the ringtone effect cleanup also fires when
    // call state changes, but that's async; this ensures silence right away.
    ringtone.stop();
    setCall(queueRef.current.shift() ?? null);
    getSocket().emit('call-accepted', roomId);
    router.push(
      `/call/${roomId}?username=${encodeURIComponent(username)}&caller=${encodeURIComponent(callerName)}&role=callee`,
    );
  }

  function decline() {
    if (!call) return;
    const { roomId } = call;
    ringtone.stop(); // immediate stop
    setCall(queueRef.current.shift() ?? null);
    getSocket().emit('call-declined', roomId);
    fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/calls/${roomId}`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'declined' }) },
    ).catch(() => null);
  }

  // ── Toast auto-dismiss after 5 s ─────────────────────────────────────────
  useEffect(() => {
    if (toasts.length === 0) return;
    const t = setTimeout(() => setToasts(prev => prev.slice(1)), 5000);
    return () => clearTimeout(t);
  }, [toasts]);

  const dismissToast = (id: number) => setToasts(prev => prev.filter(t => t.id !== id));

  // ── Render ────────────────────────────────────────────────────────────────
  if (!call && toasts.length === 0) return null;

  // ── Modal + Toasts ────────────────────────────────────────────────────────
  return (
    <>
    {call && <div
      role="dialog"
      aria-modal="true"
      aria-label="Incoming call"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-navy-dark/90 backdrop-blur-md"
    >
      <div className="relative text-center px-8 py-10 max-w-sm w-full mx-4 bg-navy-surface border border-navy-border rounded-3xl shadow-2xl">

        {/* Dismiss */}
        <button
          onClick={decline}
          className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 transition-colors"
          aria-label="Decline and close"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Pulsing ring */}
        <div className="relative w-28 h-28 mx-auto mb-6">
          <span className="absolute inset-0 rounded-full bg-green/15 animate-ping" />
          <span className="absolute inset-3 rounded-full bg-green/20 animate-ping [animation-delay:400ms]" />
          <div className="absolute inset-0 rounded-full bg-green/10 border-2 border-green flex items-center justify-center">
            <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#25D366" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
            </svg>
          </div>
        </div>

        {/* Labels */}
        <p className="text-slate-400 text-xs uppercase tracking-widest font-semibold mb-2">
          Incoming call
        </p>
        <h2 className="text-white text-3xl font-bold leading-tight mb-1">
          {call.callerName}
        </h2>
        {call.callerEmail ? (
          <p className="text-slate-400 text-sm mb-8">{call.callerEmail}</p>
        ) : (
          <div className="mb-8" />
        )}

        {/* Buttons */}
        <div className="flex items-center justify-center gap-8">
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={decline}
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-500 active:scale-95 flex items-center justify-center transition-all shadow-lg"
              aria-label="Decline"
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <span className="text-slate-400 text-xs">Decline</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              onClick={accept}
              className="w-16 h-16 rounded-full bg-green hover:bg-green-dark active:scale-95 flex items-center justify-center transition-all shadow-lg shadow-green/20 animate-pulse-green"
              aria-label="Accept"
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
              </svg>
            </button>
            <span className="text-green text-xs font-medium">Accept</span>
          </div>
        </div>

        {queueRef.current.length > 0 && (
          <p className="text-slate-500 text-xs mt-6">
            +{queueRef.current.length} more call{queueRef.current.length > 1 ? 's' : ''} waiting
          </p>
        )}
      </div>
    </div>}

    {/* ── Booking toast notifications (top-right) ──────────────────────── */}
    {toasts.length > 0 && (
      <div className="fixed top-4 right-4 z-[9998] flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => (
          <div
            key={`${toast.id}-${toast.date}`}
            className="pointer-events-auto flex items-start gap-3 bg-green/90 backdrop-blur-sm text-white px-4 py-3 rounded-2xl shadow-lg shadow-green/20 max-w-xs animate-in slide-in-from-right-4 duration-300"
          >
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center mt-0.5">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm leading-tight">New booking!</p>
              <p className="text-white/85 text-xs mt-0.5 leading-snug">
                {toast.visitorName} on {fmtToastDate(toast.date)} at {fmt12(toast.time)}
              </p>
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="flex-shrink-0 text-white/60 hover:text-white transition-colors ml-1"
              aria-label="Dismiss"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    )}
    </>
  );
}
