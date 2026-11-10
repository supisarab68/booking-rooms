import React, { useState } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon,
  Clock,
  Check,
  X,
  CalendarRange
} from 'lucide-react';

export type CalendarSelectionMode = 'multiple' | 'range' | 'single';

export interface CalendarPickerProps {
  selectedDates?: string[]; // Array of 'YYYY-MM-DD'
  selectedDate?: string; // Fallback single 'YYYY-MM-DD'
  onSelectDates?: (dates: string[], displayLabel: string) => void;
  onSelectDate?: (dateStr: string, displayLabel: string) => void;
  minDateStr?: string; // Format: 'YYYY-MM-DD'
  minAdvanceDays?: number; // Minimum days required in advance (default: 2)
  allowMultiple?: boolean;
  defaultMode?: CalendarSelectionMode; // Default: 'single'
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Helper to format a Date into 'YYYY-MM-DD'
export const formatDateISO = (d: Date): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Helper to format a single date into human friendly string
export const formatDisplayDate = (d: Date): string => {
  const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
  const month = d.toLocaleDateString('en-US', { month: 'short' });
  const day = d.getDate();
  const year = d.getFullYear();
  return `${weekday}, ${month} ${day}, ${year}`;
};

// Helper to format multiple dates into human friendly summary string
export const formatMultipleDatesDisplay = (dates: string[]): string => {
  if (!dates || dates.length === 0) return 'ยังไม่ได้เลือกวันที่';
  if (dates.length === 1) {
    const d = new Date(dates[0] + 'T00:00:00');
    return formatDisplayDate(d);
  }

  const sorted = [...dates].sort();
  const first = new Date(sorted[0] + 'T00:00:00');
  const last = new Date(sorted[sorted.length - 1] + 'T00:00:00');

  // Check if consecutive
  const isConsecutive = sorted.every((curr, i) => {
    if (i === 0) return true;
    const prevDate = new Date(sorted[i - 1] + 'T00:00:00');
    const currDate = new Date(curr + 'T00:00:00');
    const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays === 1;
  });

  const firstMonth = first.toLocaleDateString('en-US', { month: 'short' });
  const firstDay = first.getDate();
  const lastMonth = last.toLocaleDateString('en-US', { month: 'short' });
  const lastDay = last.getDate();
  const year = last.getFullYear();

  if (isConsecutive) {
    if (firstMonth === lastMonth) {
      return `${firstMonth} ${firstDay} – ${lastDay}, ${year} (${sorted.length} วัน)`;
    }
    return `${firstMonth} ${firstDay} – ${lastMonth} ${lastDay}, ${year} (${sorted.length} วัน)`;
  }

  if (sorted.length <= 3) {
    const list = sorted.map((dStr) => {
      const d = new Date(dStr + 'T00:00:00');
      return `${d.toLocaleDateString('en-US', { month: 'short' })} ${d.getDate()}`;
    }).join(', ');
    return `${list} (${sorted.length} วัน)`;
  }

  return `${sorted.length} วัน (${firstMonth} ${firstDay} – ${lastMonth} ${lastDay}, ${year})`;
};

export const CalendarPicker: React.FC<CalendarPickerProps> = ({
  selectedDates: propSelectedDates,
  selectedDate: propSelectedDate,
  onSelectDates,
  onSelectDate,
  minDateStr,
  minAdvanceDays = 2,
  allowMultiple = true,
  defaultMode = 'single',
}) => {
  // Earliest bookable date: today + minAdvanceDays (e.g. 2 days from today)
  const today = new Date();
  const minAllowedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + minAdvanceDays);
  const minAllowedDateStr = formatDateISO(minAllowedDate);
  const effectiveMinDate = minDateStr || minAllowedDateStr;

  // Active selection mode: default is 'single' (เลือกวันเดียว)
  const [mode, setMode] = useState<CalendarSelectionMode>(defaultMode);
  const [rangeStart, setRangeStart] = useState<string | null>(null);

  // Manage selected dates internal state if not strictly controlled
  const [internalSelectedDates, setInternalSelectedDates] = useState<string[]>(() => {
    if (propSelectedDates && propSelectedDates.length > 0) return propSelectedDates;
    if (propSelectedDate) return [propSelectedDate];
    return [minAllowedDateStr];
  });

  const activeSelectedDates = propSelectedDates !== undefined ? propSelectedDates : internalSelectedDates;

  // Parse view month from earliest selected date or minAllowedDate
  const initialDateStr = activeSelectedDates[0] || minAllowedDateStr;
  const initialDate = new Date(initialDateStr + 'T00:00:00');
  const [viewDate, setViewDate] = useState<Date>(
    new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
  );

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  // Navigation handlers
  const handlePrevMonth = () => {
    setViewDate(new Date(viewYear, viewMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(viewYear, viewMonth + 1, 1));
  };

  const notifyChange = (newDates: string[]) => {
    const sorted = [...newDates].sort();
    setInternalSelectedDates(sorted);
    const label = formatMultipleDatesDisplay(sorted);
    if (onSelectDates) {
      onSelectDates(sorted, label);
    }
    if (onSelectDate && sorted.length > 0) {
      onSelectDate(sorted[0], label);
    }
  };

  // Date selection logic
  const handleDateClick = (dateStr: string) => {
    if (dateStr < effectiveMinDate) return;

    if (mode === 'single') {
      notifyChange([dateStr]);
      return;
    }

    if (mode === 'range') {
      if (!rangeStart) {
        // Start new range
        setRangeStart(dateStr);
        notifyChange([dateStr]);
      } else {
        // Complete range
        const start = rangeStart < dateStr ? rangeStart : dateStr;
        const end = rangeStart < dateStr ? dateStr : rangeStart;

        const rangeDates: string[] = [];
        const curr = new Date(start + 'T00:00:00');
        const endDate = new Date(end + 'T00:00:00');

        while (curr <= endDate) {
          const iso = formatDateISO(curr);
          if (iso >= effectiveMinDate) {
            rangeDates.push(iso);
          }
          curr.setDate(curr.getDate() + 1);
        }

        setRangeStart(null);
        notifyChange(rangeDates);
      }
      return;
    }

    // Default single mode: select clicked date
    notifyChange([dateStr]);
  };

  const handleRemoveSingleDate = (dateToRemove: string) => {
    if (activeSelectedDates.length > 1) {
      notifyChange(activeSelectedDates.filter((d) => d !== dateToRemove));
    }
  };



  // Calendar matrix math
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
  const todayStr = formatDateISO(today);

  const calendarCells = [];

  // 1. Previous month trailing days
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const dayNum = daysInPrevMonth - i;
    const prevDate = new Date(viewYear, viewMonth - 1, dayNum);
    const dateStr = formatDateISO(prevDate);
    calendarCells.push({
      dateStr,
      dayNum,
      isCurrentMonth: false,
      isDisabled: dateStr < effectiveMinDate,
      isToday: dateStr === todayStr,
      isSelected: activeSelectedDates.includes(dateStr),
    });
  }

  // 2. Current month days
  for (let dayNum = 1; dayNum <= daysInCurrentMonth; dayNum++) {
    const dateObj = new Date(viewYear, viewMonth, dayNum);
    const dateStr = formatDateISO(dateObj);
    calendarCells.push({
      dateStr,
      dayNum,
      isCurrentMonth: true,
      isDisabled: dateStr < effectiveMinDate,
      isToday: dateStr === todayStr,
      isSelected: activeSelectedDates.includes(dateStr),
    });
  }

  // 3. Next month leading days (42 cells = 6 weeks)
  const remainingCells = 42 - calendarCells.length;
  for (let dayNum = 1; dayNum <= remainingCells; dayNum++) {
    const nextDate = new Date(viewYear, viewMonth + 1, dayNum);
    const dateStr = formatDateISO(nextDate);
    calendarCells.push({
      dateStr,
      dayNum,
      isCurrentMonth: false,
      isDisabled: dateStr < effectiveMinDate,
      isToday: dateStr === todayStr,
      isSelected: activeSelectedDates.includes(dateStr),
    });
  }

  return (
    <div className="w-full bg-white rounded-2xl border border-gray-200/90 p-3 sm:p-5 shadow-xs transition-all">
      
      {/* Advance Booking Policy Notice */}
      <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 rounded-xl bg-amber-50/80 border border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-amber-900 gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 shrink-0" />
          <span className="text-[11px] sm:text-xs">
            <strong>เงื่อนไขการจอง:</strong> ต้องจองล่วงหน้าอย่างน้อย <strong>{minAdvanceDays} วัน</strong>
          </span>
        </div>
        <span className="text-[10px] sm:text-[11px] font-bold text-orange-700 bg-white/90 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg border border-amber-200 self-start sm:self-auto shrink-0">
          จองได้เร็วสุด: {formatDisplayDate(minAllowedDate).split('(')[0]}
        </span>
      </div>

      {/* Header: Month & Year + Controls */}
      <div className="flex flex-col gap-2.5 sm:gap-3 pb-3 sm:pb-4 border-b border-gray-100">
        {/* Top Row: Month Name & Prev/Next Arrows */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-orange-50 text-orange-600 shrink-0">
              <CalendarIcon className="w-4 h-4" />
            </span>
            <span className="font-extrabold text-gray-900 text-sm sm:text-base">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
          </div>

          {/* Month Navigation Prev / Next */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="p-1.5 sm:p-2 rounded-lg border border-gray-200 hover:bg-gray-100 active:bg-gray-200 text-gray-600 hover:text-gray-900 transition-colors touch-manipulation"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="p-1.5 sm:p-2 rounded-lg border border-gray-200 hover:bg-gray-100 active:bg-gray-200 text-gray-600 hover:text-gray-900 transition-colors touch-manipulation"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher: Full-width segmented toggle on mobile, compact on desktop */}
        {allowMultiple && (
          <div className="grid grid-cols-2 sm:inline-flex sm:w-auto p-0.5 rounded-xl bg-gray-100/90 border border-gray-200/80 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('single');
                setRangeStart(null);
                if (activeSelectedDates.length > 1) {
                  notifyChange([activeSelectedDates[0]]);
                }
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 sm:py-1 px-3 rounded-lg transition-all touch-manipulation ${
                mode === 'single'
                  ? 'bg-white text-orange-600 shadow-xs font-bold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              title="คลิกเลือกวันเดียว"
            >
              <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
              <span>วันเดียว</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('range');
                setRangeStart(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 sm:py-1 px-3 rounded-lg transition-all touch-manipulation ${
                mode === 'range'
                  ? 'bg-white text-orange-600 shadow-xs font-bold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              title="คลิกวันเริ่มต้นและวันสิ้นสุดเพื่อเลือกเป็นช่วงวัน"
            >
              <CalendarRange className="w-3.5 h-3.5 shrink-0" />
              <span>ช่วงวัน</span>
            </button>
          </div>
        )}
      </div>

      {/* Mode hint if Range mode active */}
      {mode === 'range' && (
        <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-orange-50/70 border border-orange-200/60 text-[11px] sm:text-xs text-orange-800 flex items-center justify-between gap-2">
          <span className="leading-snug">
            {rangeStart 
              ? `เริ่มแล้ว (${rangeStart}) → คลิกวันสิ้นสุด` 
              : 'โหมดช่วงวัน: คลิกวันเริ่มต้นที่ต้องการ'}
          </span>
          {rangeStart && (
            <button
              type="button"
              onClick={() => setRangeStart(null)}
              className="text-orange-600 hover:underline font-bold shrink-0 px-2 py-0.5 rounded bg-white/80 border border-orange-200 touch-manipulation"
            >
              ยกเลิก
            </button>
          )}
        </div>
      )}

      {/* Weekday Column Headers */}
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider py-1.5 sm:py-2">
        {DAYS_OF_WEEK.map((day, idx) => (
          <div 
            key={day} 
            className={`py-0.5 ${idx === 0 || idx === 6 ? 'text-gray-400' : 'text-gray-600'}`}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Day Cells Grid */}
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center">
        {calendarCells.map((cell) => {
          let btnClass = "relative h-9 sm:h-10 w-full rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold flex flex-col items-center justify-center transition-all select-none touch-manipulation ";

          const isRangeStart = rangeStart === cell.dateStr;

          if (cell.isSelected || isRangeStart) {
            btnClass += "bg-orange-600 text-white font-bold shadow-md shadow-orange-600/30 scale-[1.02] z-10 active:scale-95";
          } else if (cell.isDisabled) {
            btnClass += "text-gray-300 cursor-not-allowed bg-transparent opacity-50";
          } else if (!cell.isCurrentMonth) {
            btnClass += "text-gray-400 hover:bg-gray-100 hover:text-gray-700 active:bg-gray-100";
          } else if (cell.isToday) {
            btnClass += "text-gray-400 line-through cursor-not-allowed";
          } else {
            btnClass += "text-gray-800 hover:bg-orange-50 hover:text-orange-700 active:bg-orange-100";
          }

          return (
            <button
              key={cell.dateStr}
              type="button"
              disabled={cell.isDisabled}
              onClick={() => handleDateClick(cell.dateStr)}
              className={btnClass}
              title={cell.isDisabled ? `ไม่สามารถจองได้ (ต้องจองล่วงหน้าอย่างน้อย ${minAdvanceDays} วัน)` : cell.dateStr}
            >
              <span className={`leading-none ${(cell.isSelected || isRangeStart) ? 'pb-1 sm:pb-1.5' : ''}`}>
                {cell.dayNum}
              </span>

              {/* Check indicator on selected days */}
              {(cell.isSelected || isRangeStart) && (
                <span className="absolute bottom-0.5 sm:bottom-1">
                  <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white stroke-[3]" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Dates Badges List (Tags) */}
      <div className="pt-3 sm:pt-3.5 mt-2.5 sm:mt-3 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] sm:text-xs font-bold text-gray-700 uppercase tracking-wider">
            วันที่เลือกไว้ ({activeSelectedDates.length} วัน)
          </span>
          {activeSelectedDates.length > 1 && (
            <button
              type="button"
              onClick={() => notifyChange([activeSelectedDates[0]])}
              className="text-[11px] sm:text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline touch-manipulation"
            >
              เลือกแค่วันแรก
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1 sm:gap-1.5 max-h-24 overflow-y-auto pr-1">
          {activeSelectedDates.map((dateStr) => {
            const d = new Date(dateStr + 'T00:00:00');
            const display = formatDisplayDate(d);
            return (
              <span
                key={dateStr}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-orange-50 border border-orange-200/80 text-orange-800 text-[11px] sm:text-xs font-semibold shadow-2xs"
              >
                <span>{display}</span>
                {activeSelectedDates.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSingleDate(dateStr)}
                    className="p-0.5 text-orange-400 hover:text-orange-700 touch-manipulation"
                    title="ลบวันนี้ออก"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default CalendarPicker;
