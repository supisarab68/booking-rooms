import React, { useState, useMemo, useRef } from 'react';
import { Room, Booking } from '../types';
import {
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  Users,
  MapPin,
  ArrowRight,
  PlusCircle,
  Building2,
  Tv,
  Wifi,
  Coffee,
  CheckCircle2,
  CalendarDays,
  LayoutGrid,
  Info,
  CalendarCheck,
  X,
  Check,
  FileText,
  AlertCircle,
  Timer
} from 'lucide-react';
import { formatCreatedAtThai } from '../services/googleSheetsApi';

export interface RoomScheduleCalendarProps {
  rooms: Room[];
  bookings: Booking[];
  onStartBooking: (roomId: string) => void;
  initialSelectedRoomId?: string;
}

/**
 * Robust parser: แปลงสตริงเวลาทุกรูปแบบเป็นจำนวนนาทีจากเที่ยงคืน (0 - 1439).
 * รองรับ:
 * - '09:00 AM', '9:00 AM', '9:00am', '01:30 PM', '1:30 pm'
 * - 24-hour strings: '14:30', '09:00', '14:30:00', '09:00:00'
 * - Google Sheets 1899 Date string: 'Sat Dec 30 1899 09:00:00 GMT+0642 (เวลาอินโดจีน)'
 * - ISO string: '2026-11-04T09:00:00'
 */
export const parseTimeToMinutes = (timeStr?: string | null): number => {
  if (!timeStr) return 0;
  const str = String(timeStr).trim();
  if (!str) return 0;

  // Case 1: 12-hour AM/PM (เช่น "09:00 AM", "1:30 PM", "9:00am")
  const ampmMatch = str.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])/);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const m = parseInt(ampmMatch[2], 10);
    const period = ampmMatch[3].toUpperCase();
    if (period === 'PM' && h !== 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return (h * 60 + m) % (24 * 60);
  }

  // Case 2: Full Date string จาก Google Sheets (เช่น "Sat Dec 30 1899 09:00:00 GMT+0642 (เวลาอินโดจีน)")
  const fullDateMatch = str.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (fullDateMatch && (str.includes('1899') || str.includes('GMT') || str.includes('Dec') || str.includes('อินโดจีน') || str.includes('Indochina'))) {
    const h = parseInt(fullDateMatch[1], 10);
    const m = parseInt(fullDateMatch[2], 10);
    return (h * 60 + m) % (24 * 60);
  }

  // Case 3: ISO timestamp (เช่น 2026-11-04T10:00:00)
  const isoMatch = str.match(/T(\d{2}):(\d{2})/);
  if (isoMatch) {
    const h = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    return (h * 60 + m) % (24 * 60);
  }

  // Case 4: 24-hour time "HH:MM" หรือ "HH:MM:SS" (เช่น "14:30", "09:00", "09:00:00")
  const standard24Match = str.match(/(\d{1,2}):(\d{2})/);
  if (standard24Match) {
    const h = parseInt(standard24Match[1], 10);
    const m = parseInt(standard24Match[2], 10);
    return (h * 60 + m) % (24 * 60);
  }

  return 0;
};

/**
 * จัดรูปแบบเวลาเป็น 12-hour 'HH:MM AM/PM' (เช่น "09:00 AM", "03:00 PM")
 */
export const formatDisplayTime = (timeStr?: string | null): string => {
  if (!timeStr || !String(timeStr).trim()) return '--:--';
  const minutes = parseTimeToMinutes(timeStr);
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const h12Str = String(h12).padStart(2, '0');
  const mStr = String(m).padStart(2, '0');
  return `${h12Str}:${mStr} ${period}`;
};

/**
 * จัดรูปแบบเวลาเป็น 24-hour 'HH:MM น.' (รูปแบบไทย เช่น "09:00 น.", "15:00 น.")
 */
export const formatDisplayTime24 = (timeStr?: string | null): string => {
  if (!timeStr || !String(timeStr).trim()) return '--:-- น.';
  const minutes = parseTimeToMinutes(timeStr);
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;
};

/**
 * คำนวณระยะเวลา (Duration) ระหว่างเวลาเริ่มต้นและสิ้นสุด
 */
export const formatDurationText = (startTime?: string, endTime?: string, defaultDuration?: string): string => {
  if (defaultDuration && defaultDuration.trim()) {
    return defaultDuration;
  }
  if (!startTime || !endTime) return '';
  const startM = parseTimeToMinutes(startTime);
  const endM = parseTimeToMinutes(endTime);
  const diff = endM >= startM ? endM - startM : (24 * 60 - startM + endM);
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  if (hours > 0 && mins > 0) {
    return `${hours} ชม. ${mins} นาที`;
  } else if (hours > 0) {
    return `${hours} ชั่วโมง`;
  } else if (mins > 0) {
    return `${mins} นาที`;
  }
  return '';
};

/**
 * เรียงลำดับรายการจองจากเช้าไปเย็น (StartTime Ascending)
 */
export const sortBookingsByTime = (list: Booking[]): Booking[] => {
  return [...list].sort((a, b) => {
    const aStart = parseTimeToMinutes(a.startTime);
    const bStart = parseTimeToMinutes(b.startTime);
    if (aStart !== bStart) {
      return aStart - bStart;
    }
    const aEnd = parseTimeToMinutes(a.endTime);
    const bEnd = parseTimeToMinutes(b.endTime);
    return aEnd - bEnd;
  });
};

// Helpers for Date & Time
export const formatDateISO = (d: Date): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatDisplayDate = (d: Date): string => {
  const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
  const month = d.toLocaleDateString('en-US', { month: 'short' });
  const day = d.getDate();
  const year = d.getFullYear();
  return `${weekday}, ${month} ${day}, ${year}`;
};

export const formatDisplayDateThai = (d: Date): string => {
  const thaiDays = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const thaiMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];
  return `วัน${thaiDays[d.getDay()]}ที่ ${d.getDate()} ${thaiMonths[d.getMonth()]} ${d.getFullYear() + 543}`;
};

const getAmenityIcon = (amenity: string) => {
  const lower = amenity.toLowerCase();
  if (lower.includes('display') || lower.includes('tv') || lower.includes('screen') || lower.includes('kit') || lower.includes('board')) {
    return <Tv className="w-3 h-3 text-gray-500" />;
  }
  if (lower.includes('wifi') || lower.includes('wireless') || lower.includes('cast')) {
    return <Wifi className="w-3 h-3 text-gray-500" />;
  }
  if (lower.includes('coffee') || lower.includes('espresso') || lower.includes('catering')) {
    return <Coffee className="w-3 h-3 text-gray-500" />;
  }
  return null;
};

// Check if a booking occurs on the target date
const isBookingOnDate = (booking: Booking, targetDate: Date): boolean => {
  if (!booking.date) return false;
  const iso = formatDateISO(targetDate);
  const raw = booking.date.trim();

  // 1. Direct match with target ISO (เช่น '2026-11-04')
  if (raw.includes(iso)) return true;

  // 2. Relative keywords
  const now = new Date();
  const isTargetToday = formatDateISO(now) === iso;
  if (isTargetToday && /today/i.test(raw)) return true;

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTargetTomorrow = formatDateISO(tomorrow) === iso;
  if (isTargetTomorrow && /tomorrow/i.test(raw)) return true;

  // 3. Month & day regex (ตรงกับ "Nov 4", "November 4", "Nov 04")
  const monthShort = targetDate.toLocaleDateString('en-US', { month: 'short' });
  const monthLong = targetDate.toLocaleDateString('en-US', { month: 'long' });
  const day = targetDate.getDate();

  const regexShort = new RegExp(`\\b${monthShort}\\s*0?${day}\\b`, 'i');
  if (regexShort.test(raw)) return true;

  const regexLong = new RegExp(`\\b${monthLong}\\s*0?${day}\\b`, 'i');
  if (regexLong.test(raw)) return true;

  // 4. Date range formats: "DateA - DateB" หรือ "DateA – DateB" (hyphen หรือ en-dash)
  const rangeSeparator = raw.includes(' – ') ? ' – ' : (raw.includes(' - ') ? ' - ' : null);
  if (rangeSeparator) {
    const parts = raw.split(rangeSeparator);
    if (parts.length === 2) {
      const cleanStart = parts[0].trim();
      const cleanEnd = parts[1].replace(/\(.*?\)/g, '').trim();

      const d1 = new Date(cleanStart);
      let d2 = new Date(cleanEnd);

      // Handle cases like "Nov 4 – 6, 2026" where cleanEnd is just "6, 2026"
      if (isNaN(d2.getTime()) && !isNaN(d1.getTime())) {
        const dayMatch = cleanEnd.match(/^(\d{1,2})/);
        if (dayMatch) {
          d2 = new Date(d1.getFullYear(), d1.getMonth(), parseInt(dayMatch[1], 10));
        }
      }

      if (!isNaN(d1.getTime()) && !isNaN(d2.getTime())) {
        const targetTime = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();
        const startDayTime = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate()).getTime();
        const endDayTime = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate()).getTime();
        if (targetTime >= startDayTime && targetTime <= endDayTime) {
          return true;
        }
      }
    }
  }

  // 5. Multiple comma-separated dates (เช่น "Nov 4, Nov 6, Nov 8")
  if (raw.includes(',')) {
    const items = raw.split(',');
    for (const item of items) {
      if (regexShort.test(item.trim()) || regexLong.test(item.trim())) {
        return true;
      }
    }
  }

  return false;
};

export const RoomScheduleCalendar: React.FC<RoomScheduleCalendarProps> = ({
  rooms,
  bookings,
  onStartBooking,
  initialSelectedRoomId = 'all',
}) => {
  // Selected room filter: 'all' or room.id
  const [selectedRoomId, setSelectedRoomId] = useState<string>(initialSelectedRoomId);

  // Selected date state (defaults to today)
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  // Month navigation state for month calendar view
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  // Slide down details panel state
  const [isDetailsOpen, setIsDetailsOpen] = useState<boolean>(true);
  const detailsRef = useRef<HTMLDivElement>(null);

  // Room lookup helper
  const selectedRoom = useMemo(() => {
    if (selectedRoomId === 'all') return null;
    return rooms.find((r) => r.id === selectedRoomId) || null;
  }, [rooms, selectedRoomId]);

  // Handle clicking a date on the calendar: updates selected date and slides down details
  const handleDateClick = (d: Date) => {
    setSelectedDate(d);
    setIsDetailsOpen(true);
    // Smooth scroll down to details field
    setTimeout(() => {
      detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  // Date navigation helpers
  const handlePrevDay = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() - 1);
    setSelectedDate(next);
    setCalendarMonth(next);
    setIsDetailsOpen(true);
  };

  const handleNextDay = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 1);
    setSelectedDate(next);
    setCalendarMonth(next);
    setIsDetailsOpen(true);
  };

  const handleToday = () => {
    const now = new Date();
    setSelectedDate(now);
    setCalendarMonth(now);
    setIsDetailsOpen(true);
  };

  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      const parts = e.target.value.split('-');
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      setSelectedDate(d);
      setCalendarMonth(d);
      setIsDetailsOpen(true);
    }
  };

  // Filter bookings for the selected date and selected room (sorted chronologically by startTime)
  const filteredBookingsForDate = useMemo(() => {
    const list = bookings.filter((b) => {
      if (b.status === 'cancelled') return false;
      if (selectedRoomId !== 'all' && b.roomId !== selectedRoomId) return false;
      return isBookingOnDate(b, selectedDate);
    });
    return sortBookingsByTime(list);
  }, [bookings, selectedDate, selectedRoomId]);

  // Monthly calendar days calculation
  const monthDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const days: { date: Date; isCurrentMonth: boolean }[] = [];

    // Leading days from previous month to align with Sunday
    const startDayOfWeek = firstDay.getDay();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      days.push({ date: d, isCurrentMonth: false });
    }

    // Days in current month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push({ date: new Date(year, month, i), isCurrentMonth: true });
    }

    // Trailing days to complete the grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
    }

    return days;
  }, [calendarMonth]);

  const handlePrevMonth = () => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Get bookings for a specific date in month calendar (sorted by start time)
  const getBookingsForMonthDate = (d: Date) => {
    const list = bookings.filter((b) => {
      if (b.status === 'cancelled') return false;
      if (selectedRoomId !== 'all') {
        if (selectedRoomId === 'other') {
          if (b.roomId !== 'other') return false;
        } else if (b.roomId !== selectedRoomId) {
          return false;
        }
      }
      return isBookingOnDate(b, d);
    });
    return sortBookingsByTime(list);
  };

  return (
    <div className="mt-4 sm:mt-8 space-y-4 sm:space-y-6">
      {/* Header: Room Dropdown Selector */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <label
            htmlFor="room-schedule-dropdown"
            className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5 shrink-0"
          >
            <Building2 className="w-4 h-4 text-orange-600" />
            <span>เลือกห้องประชุม (Select Room):</span>
          </label>

          <div className="relative flex-1 max-w-md">
            <select
              id="room-schedule-dropdown"
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full appearance-none bg-orange-50/50 hover:bg-orange-50 border border-orange-200 text-gray-900 font-semibold text-sm rounded-xl py-2.5 pl-3.5 pr-10 focus:outline-hidden focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all cursor-pointer shadow-xs"
            >
              <option value="all">
                ทุกห้องประชุม (All Conference Rooms)
              </option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} — {room.location}
                </option>
              ))}
              <option value="other">
                สถานที่อื่นๆ (Other Venues)
              </option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-orange-600">
              <ChevronRight className="w-4 h-4 rotate-90" />
            </div>
          </div>
        </div>
      </div>

      {/* MONTH CALENDAR VIEW */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-6 shadow-xs">
        {/* Month Header Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-orange-600 shrink-0" />
            <h3 className="font-bold text-gray-900 text-base sm:text-lg">
              {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              <span className="hidden sm:inline">
                {selectedRoomId === 'other' ? ' — สถานที่อื่นๆ' : selectedRoom ? ` — ${selectedRoom.name}` : ' — ทุกห้องประชุม'}
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-center">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 sm:p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors cursor-pointer touch-manipulation"
              title="เดือนก่อนหน้า"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold transition-colors border border-orange-200 cursor-pointer touch-manipulation"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 sm:p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors cursor-pointer touch-manipulation"
              title="เดือนถัดไป"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday Labels */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 text-center text-[11px] sm:text-xs font-bold text-gray-400">
          {[
            { th: 'อา.', en: 'Sun' },
            { th: 'จ.', en: 'Mon' },
            { th: 'อ.', en: 'Tue' },
            { th: 'พ.', en: 'Wed' },
            { th: 'พฤ.', en: 'Thu' },
            { th: 'ศ.', en: 'Fri' },
            { th: 'ส.', en: 'Sat' },
          ].map((day, i) => (
            <div key={i} className="py-1">
              <span>{day.th}</span>
              <span className="hidden sm:inline text-gray-400 font-normal ml-0.5">({day.en})</span>
            </div>
          ))}
        </div>

        {/* Month Calendar Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {monthDays.map((item, idx) => {
            const d = item.date;
            const dISO = formatDateISO(d);
            const todayISO = formatDateISO(new Date());
            const isSelected = dISO === formatDateISO(selectedDate);
            const isToday = dISO === todayISO;
            const isPast = dISO < todayISO;
            const dayBookings = getBookingsForMonthDate(d);

            return (
              <div
                key={idx}
                onClick={() => handleDateClick(d)}
                title="คลิกเพื่อสไลด์เปิดดูรายละเอียดตารางการจอง"
                className={`min-h-[52px] sm:min-h-[96px] p-1 sm:p-2 rounded-xl border cursor-pointer transition-all flex flex-col justify-between group active:scale-[0.98] select-none touch-manipulation ${
                  !item.isCurrentMonth
                    ? 'bg-gray-50/50 border-gray-100 text-gray-300'
                    : isSelected
                    ? 'bg-orange-50/90 border-orange-500 ring-2 ring-orange-500 shadow-xs'
                    : isToday
                    ? 'bg-amber-50/40 border-amber-300 hover:border-orange-400'
                    : isPast
                    ? 'bg-gray-50/40 border-gray-200/60 hover:border-gray-300 hover:bg-gray-100/40 text-gray-500'
                    : 'bg-white border-gray-200/70 hover:border-orange-400 hover:bg-orange-50/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold transition-colors ${
                      isSelected
                        ? 'text-orange-700 font-extrabold'
                        : isToday
                        ? 'text-amber-700 bg-amber-100 px-1 sm:px-1.5 py-0.2 sm:py-0.5 rounded-full'
                        : isPast
                        ? 'text-gray-400'
                        : item.isCurrentMonth
                        ? 'text-gray-700 group-hover:text-orange-600'
                        : 'text-gray-400'
                    }`}
                  >
                    {d.getDate()}
                  </span>

                  {dayBookings.length > 0 && (
                    <span
                      className={`text-[9px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0.2 rounded-full border leading-tight ${
                        isPast
                          ? 'bg-gray-100 text-gray-600 border-gray-200'
                          : 'bg-orange-100 text-orange-700 border-orange-200/60'
                      }`}
                    >
                      {dayBookings.length}
                    </span>
                  )}
                </div>

                {/* Mobile Dot Indicators (Shown only on small screens < sm) */}
                {dayBookings.length > 0 && (
                  <div className="flex sm:hidden items-center justify-center gap-0.5 mt-0.5">
                    {dayBookings.slice(0, 3).map((_, i) => (
                      <span
                        key={i}
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected
                            ? 'bg-orange-600'
                            : isPast
                            ? 'bg-gray-300'
                            : 'bg-orange-500'
                        }`}
                      />
                    ))}
                    {dayBookings.length > 3 && (
                      <span className="text-[8px] font-bold text-orange-600 leading-none">+</span>
                    )}
                  </div>
                )}

                {/* Desktop Booking Pills (Hidden on mobile, shown on sm+) */}
                <div className="hidden sm:block space-y-1 mt-1">
                  {dayBookings.slice(0, 2).map((b) => (
                    <div
                      key={b.id}
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md truncate border ${
                        isPast
                          ? 'bg-gray-100 text-gray-600 border-gray-200'
                          : 'bg-orange-100/90 text-orange-900 border-orange-200/50'
                      }`}
                      title={`${formatDisplayTime(b.startTime)} - ${formatDisplayTime(b.endTime)}: ${b.meetingTitle} (${b.roomName})${isPast ? ' [สิ้นสุดแล้ว]' : ''}`}
                    >
                      {formatDisplayTime(b.startTime)} - {formatDisplayTime(b.endTime)}
                    </div>
                  ))}
                  {dayBookings.length > 2 && (
                    <div className="text-[9px] text-gray-500 font-semibold pl-1">
                      +{dayBookings.length - 2} รายการเพิ่มเติม
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* INFO (Below Calendar) */}
        <div className="mt-3 sm:mt-4 p-2.5 sm:p-3 bg-gray-50 rounded-xl border border-gray-200/60 flex items-center justify-between text-[11px] sm:text-xs text-gray-500">
          <span className="flex items-center gap-1.5 leading-snug">
            <Info className="w-3.5 h-3.5 text-orange-600 shrink-0" />
            คลิกที่วันใดก็ได้บนปฏิทินเพื่อเปิดดูรายละเอียดตารางการจองของวันนั้น
          </span>
        </div>

        {/* SLIDE DOWN DETAILS FIELD (Below Calendar) */}
        <div
          ref={detailsRef}
          className={`grid transition-all duration-500 ease-in-out ${
            isDetailsOpen
              ? 'grid-rows-[1fr] opacity-100 mt-6 pt-6 border-t border-gray-200/90'
              : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
          }`}
        >
          {(() => {
            const isSelectedDatePast = formatDateISO(selectedDate) < formatDateISO(new Date());

            return (
              <div className="overflow-hidden space-y-5">
                {/* Details Field Header Banner */}
                <div
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelectedDatePast
                      ? 'bg-gradient-to-r from-gray-50 via-slate-50 to-gray-50/70 border-gray-200/90'
                      : 'bg-gradient-to-r from-orange-50 via-amber-50/50 to-orange-50/30 border-orange-200/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm ${
                        isSelectedDatePast
                          ? 'bg-slate-600 shadow-slate-600/30'
                          : 'bg-orange-600 shadow-orange-600/30'
                      }`}
                    >
                      <CalendarCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-extrabold text-gray-900 text-base">
                          รายละเอียดการจอง: {formatDisplayDate(selectedDate)}
                        </h4>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            filteredBookingsForDate.length > 0
                              ? isSelectedDatePast
                                ? 'bg-gray-100 text-gray-700 border-gray-300'
                                : 'bg-orange-100 text-orange-800 border-orange-200'
                              : isSelectedDatePast
                              ? 'bg-gray-100 text-gray-600 border-gray-200'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {filteredBookingsForDate.length > 0
                            ? `${filteredBookingsForDate.length} รายการจอง ${isSelectedDatePast ? '(สิ้นสุดแล้ว)' : ''}`
                            : isSelectedDatePast
                            ? 'ไม่มีประวัติการจอง'
                            : 'ห้องว่างตลอดวัน'}
                        </span>
                      </div>
                      <p
                        className={`text-xs font-medium mt-0.5 ${
                          isSelectedDatePast ? 'text-gray-500' : 'text-orange-900/80'
                        }`}
                      >
                        {formatDisplayDateThai(selectedDate)}{' '}
                        {selectedRoomId === 'other' ? '• สถานที่อื่นๆ' : selectedRoom ? `• ${selectedRoom.name}` : '• ทุกห้องประชุม (All Rooms)'}
                        {isSelectedDatePast && ' • ประวัติการจองย้อนหลัง (Past History)'}
                      </p>
                    </div>
                  </div>

                  {/* Day Switcher Controls inside Details Panel */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={handlePrevDay}
                      className="p-1.5 rounded-lg bg-white hover:bg-orange-100 text-gray-700 hover:text-orange-700 border border-orange-200 transition-colors shadow-2xs cursor-pointer"
                      title="วันก่อนหน้า"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleToday}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-orange-100 text-orange-700 font-bold text-xs border border-orange-200 transition-colors shadow-2xs cursor-pointer"
                    >
                      วันนี้
                    </button>
                    <button
                      type="button"
                      onClick={handleNextDay}
                      className="p-1.5 rounded-lg bg-white hover:bg-orange-100 text-gray-700 hover:text-orange-700 border border-orange-200 transition-colors shadow-2xs cursor-pointer"
                      title="วันถัดไป"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsDetailsOpen(false)}
                      className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-gray-400 hover:text-rose-600 border border-gray-200 hover:border-rose-200 transition-colors shadow-2xs ml-1 cursor-pointer"
                      title="พับเก็บ (Slide up)"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* List of Bookings on the Clicked Date (แสดงรูปภาพ, เวลาเริ่มต้นและสิ้นสุด และสถานที่) */}
                {filteredBookingsForDate.length > 0 ? (
                  <div className="space-y-3 pt-1">
                    {filteredBookingsForDate.map((booking) => {
                      const roomImg = booking.roomImage || rooms.find((r) => r.id === booking.roomId)?.image;

                      return (
                        <div
                          key={booking.id}
                          className="p-3.5 sm:p-4 rounded-2xl bg-white border border-orange-200/90 shadow-2xs flex items-center gap-4 hover:border-orange-300 hover:shadow-xs transition-all"
                        >
                          {/* รูปภาพห้องประชุม */}
                          {roomImg && (
                            <img
                              src={roomImg}
                              alt={booking.roomName}
                              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 border border-orange-200 shadow-2xs"
                            />
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 flex-1 min-w-0">
                            {/* เวลาเริ่มต้นและสิ้นสุด */}
                            <div className="shrink-0">
                              <div
                                className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl text-white shadow-sm ${
                                  isSelectedDatePast
                                    ? 'bg-gradient-to-r from-slate-600 to-gray-700 shadow-gray-600/20'
                                    : 'bg-gradient-to-r from-orange-600 to-amber-600 shadow-orange-600/30'
                                }`}
                              >
                                <Clock
                                  className={`w-5 h-5 shrink-0 ${
                                    isSelectedDatePast ? 'text-gray-200' : 'text-orange-100'
                                  }`}
                                />
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`text-[9px] font-bold uppercase tracking-wider leading-none ${
                                        isSelectedDatePast ? 'text-gray-200' : 'text-orange-100/90'
                                      }`}
                                    >
                                      {isSelectedDatePast ? 'เวลาที่ใช้งาน (สิ้นสุดแล้ว)' : 'เวลาเริ่มต้น - สิ้นสุด'}
                                    </span>
                                    {booking.status === 'pending' && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-950">
                                        รออนุมัติ
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-base sm:text-lg font-black tracking-tight mt-0.5 whitespace-nowrap">
                                    {formatDisplayTime(booking.startTime)} – {formatDisplayTime(booking.endTime)}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* สถานที่ */}
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                                  isSelectedDatePast
                                    ? 'bg-gray-100 text-gray-600 border-gray-200'
                                    : 'bg-orange-50 text-orange-600 border border-orange-100'
                                }`}
                              >
                                <MapPin className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                  สถานที่
                                </div>
                                <div className="text-sm sm:text-base font-bold text-gray-900 truncate">
                                  {booking.roomName}{' '}
                                  <span className="text-xs text-gray-500 font-medium">
                                    ({booking.roomLocation})
                                  </span>
                                </div>
                                <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <span>ผู้จอง: <strong className="text-gray-700 font-medium">{booking.organizer}</strong></span>
                                  <span className="text-[11px] text-gray-400">
                                    • ทำรายการ: <strong className="text-gray-600 font-medium">{formatCreatedAtThai(booking.createdAt, booking.date, booking.startTime)}</strong>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-10 px-4 bg-gray-50/80 rounded-2xl border border-dashed border-gray-200 space-y-2">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto border ${
                        isSelectedDatePast
                          ? 'bg-gray-100 text-gray-500 border-gray-200'
                          : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      }`}
                    >
                      {isSelectedDatePast ? (
                        <Clock className="w-6 h-6" />
                      ) : (
                        <CheckCircle2 className="w-6 h-6" />
                      )}
                    </div>
                    <h4 className="font-bold text-gray-800 text-sm">
                      {isSelectedDatePast ? 'ไม่มีประวัติการจองในวันที่เลือก' : 'ไม่มีรายการจองในวันที่เลือก'}
                    </h4>
                    <p className="text-xs text-gray-500 max-w-md mx-auto">
                      {isSelectedDatePast
                        ? `วันที่ ${formatDisplayDate(selectedDate)} เป็นวันที่ผ่านมาแล้ว และไม่มีประวัติการใช้งานห้องประชุม`
                        : selectedRoom
                        ? `ห้อง ${selectedRoom.name} ว่างตลอดทั้งวันสำหรับวันที่ ${formatDisplayDate(selectedDate)} พร้อมให้คุณจองใช้งานได้ทันที`
                        : `ห้องประชุมทุกห้องว่างตลอดทั้งวันสำหรับวันที่ ${formatDisplayDate(selectedDate)}`}
                    </p>
                    <div className="pt-2">
                      {isSelectedDatePast ? (
                        <button
                          type="button"
                          onClick={handleToday}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gray-700 text-white hover:bg-gray-800 transition-all shadow-xs active:scale-95 cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>กลับมาดูตารางวันนี้ (View Today)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedRoom) {
                              onStartBooking(selectedRoom.id);
                            } else {
                              onStartBooking(rooms[0].id);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-orange-600 text-white hover:bg-orange-700 transition-all shadow-xs active:scale-95 cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>+ จองห้องประชุมสำหรับวันนี้</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default RoomScheduleCalendar;
