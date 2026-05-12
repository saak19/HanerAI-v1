'use client';

import { useState } from 'react';
import { AvailabilitySlot } from '@/lib/api';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function generateTimeSlots(startTime: string, endTime: string, interval = 30): string[] {
  const slots: string[] = [];
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  let cur = sh * 60 + sm;
  const end = eh * 60 + em;

  while (cur < end) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    const period = h >= 12 ? 'PM' : 'AM';
    const display = `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
    slots.push(display);
    cur += interval;
  }

  return slots;
}

function getNext14Days() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const dow = d.getDay();
    const dateStr = d.toISOString().split('T')[0];
    const label =
      i === 0 ? 'Today'
      : i === 1 ? 'Tomorrow'
      : `${DAY_NAMES[dow]}, ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    return { date: dateStr, dayOfWeek: dow, label };
  });
}

interface Props {
  availability: AvailabilitySlot[];
  onSelect: (date: string, time: string) => void;
  selectedDate?: string;
  selectedTime?: string;
}

export default function TimeSlotPicker({ availability, onSelect, selectedDate, selectedTime }: Props) {
  const [activeDate, setActiveDate] = useState(selectedDate ?? '');
  const days = getNext14Days();

  const slotsForDate = (date: string, dow: number) => {
    const daySlots = availability.filter(a => a.day_of_week === dow);
    return daySlots.flatMap(a => generateTimeSlots(a.start_time, a.end_time));
  };

  const activeDow = days.find(d => d.date === activeDate)?.dayOfWeek ?? -1;
  const timeSlots = activeDate ? slotsForDate(activeDate, activeDow) : [];

  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Pick a date</p>
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
        {days.map(({ date, dayOfWeek, label }) => {
          const hasSlots = availability.some(a => a.day_of_week === dayOfWeek);
          const isActive = activeDate === date;
          return (
            <button
              key={date}
              onClick={() => { setActiveDate(date); onSelect(date, ''); }}
              disabled={!hasSlots}
              className={`flex-shrink-0 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                isActive
                  ? 'bg-primary-600 text-white shadow-md'
                  : hasSlots
                  ? 'bg-white border border-gray-200 text-gray-700 hover:border-primary-400 hover:text-primary-600'
                  : 'bg-gray-50 text-gray-300 cursor-not-allowed border border-gray-100'
              }`}
            >
              <span className="block">{label.split(',')[0]}</span>
              <span className="block opacity-70">{date.slice(5).replace('-', '/')}</span>
            </button>
          );
        })}
      </div>

      {activeDate && (
        <div className="mt-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Pick a time</p>
          {timeSlots.length === 0 ? (
            <p className="text-sm text-gray-400">No availability on this day</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {timeSlots.map(slot => (
                <button
                  key={slot}
                  onClick={() => onSelect(activeDate, slot)}
                  className={`py-2 rounded-xl text-xs font-medium border transition-all ${
                    selectedTime === slot && selectedDate === activeDate
                      ? 'bg-primary-600 text-white border-primary-600 shadow-md'
                      : 'bg-white border-gray-200 text-gray-700 hover:border-primary-400 hover:text-primary-600'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
