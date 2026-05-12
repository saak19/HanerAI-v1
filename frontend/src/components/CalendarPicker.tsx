'use client';

import { useState } from 'react';
import { AvailabilitySlot } from '@/lib/api';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const DOW_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface Props {
  availability: AvailabilitySlot[];
  selectedDate: string;
  onSelect: (date: string) => void;
}

export default function CalendarPicker({ availability, selectedDate, onSelect }: Props) {
  if (availability.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-3 text-center">
        <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <div>
          <p className="text-white text-sm font-medium">No availability set</p>
          <p className="text-slate-500 text-xs mt-1">This person hasn&apos;t configured their schedule yet.</p>
        </div>
      </div>
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split('T')[0];

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const availableDows = new Set(availability.map(a => a.day_of_week));

  const isAfterCurrentMonth =
    year > today.getFullYear() ||
    (year === today.getFullYear() && month > today.getMonth());

  const goBack = () => {
    if (!isAfterCurrentMonth) return;
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };

  const goForward = () => {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();

  // leading empty cells + day numbers, padded to full weeks
  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div>
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-5">
        <button
          onClick={goBack}
          disabled={!isAfterCurrentMonth}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
            isAfterCurrentMonth
              ? 'text-slate-400 hover:bg-navy-light hover:text-white'
              : 'text-white/10 cursor-not-allowed'
          }`}
          aria-label="Previous month"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="text-white font-semibold text-sm tracking-wide">
          {MONTHS[month]} {year}
        </span>
        <button
          onClick={goForward}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-navy-light hover:text-white transition-colors"
          aria-label="Next month"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 mb-1">
        {DOW_HEADERS.map(d => (
          <div key={d} className="text-center text-xs font-semibold text-slate-600 py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((day, idx) => {
          if (!day) return <div key={`e-${idx}`} />;

          const d = new Date(year, month, day);
          d.setHours(0, 0, 0, 0);
          const dateStr = d.toISOString().split('T')[0];
          const dow = d.getDay();
          const isPast = d < today;
          const isAvailable = availableDows.has(dow) && !isPast;
          const isSelected = selectedDate === dateStr;
          const isToday = dateStr === todayStr;

          return (
            <button
              key={day}
              onClick={() => isAvailable && onSelect(dateStr)}
              disabled={!isAvailable}
              className={`
                h-9 rounded-lg text-sm font-medium transition-all mx-px
                ${isSelected
                  ? 'bg-electric text-white shadow-glow'
                  : isAvailable
                    ? `text-white hover:bg-electric/20 hover:text-electric ${isToday ? 'ring-1 ring-electric/50' : ''}`
                    : 'text-white/15 cursor-not-allowed'
                }
              `}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
