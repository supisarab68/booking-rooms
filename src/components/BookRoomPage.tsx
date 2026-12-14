import React, { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  Calendar,
  Clock,
  Users,
  MapPin,
  Check,
  Tv,
  Wifi,
  Coffee,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Plus,
  PlusCircle,
  X,
  FileText,
  ArrowLeft,
  CalendarCheck,
  Share2,
  Tag,
  ChevronDown,
  User,
  Briefcase,
  Lock,
  Armchair,
  Minus,
  ArrowRight,
  Laptop,
  Table
} from 'lucide-react';
import { Room, Booking } from '../types';
import CalendarPicker, { formatDateISO, formatDisplayDate } from './CalendarPicker';
import { saveBookingToSheet, parseTimeToMinutes, normalizeTimeString, getCurrentSubmissionTimestamp, formatCreatedAtThai } from '../services/googleSheetsApi';

interface BookRoomPageProps {
  rooms: Room[];
  bookings?: Booking[];
  selectedRoomId?: string;
  onBackToRooms: () => void;
  onBookingSuccess: (booking: Booking) => void;
  onViewSchedule?: () => void;
}

// All 30-minute intervals from 08:00 AM to 06:00 PM (18:00)
export const TIME_SLOTS = [
  '08:00', '08:30',
  '09:00', '09:30',
  '10:00', '10:30',
  '11:00', '11:30',
  '12:00', '12:30',
  '13:00', '13:30',
  '14:00', '14:30',
  '15:00', '15:30',
  '16:00', '16:30',
  '17:00', '17:30',
  '18:00',
];

// Helper: Convert time string like '09:30 AM', '09:00', ISO or Google 1899 date to minutes from midnight
export const timeToMinutes = (timeStr?: string | null): number => {
  return parseTimeToMinutes(timeStr);
};

// Helper: Convert minutes from midnight to '09:30 AM'
export const minutesToTime = (totalMinutes: number): string => {
  const normalized = ((totalMinutes % (24 * 60)) + (24 * 60)) % (24 * 60);
  const endHours24 = Math.floor(normalized / 60);
  const endMins = normalized % 60;
  const endPeriod = endHours24 >= 12 ? 'PM' : 'AM';
  const endHours12 = endHours24 % 12 === 0 ? 12 : endHours24 % 12;
  const formattedHours = endHours12 < 10 ? `0${endHours12}` : `${endHours12}`;
  const formattedMins = endMins < 10 ? `0${endMins}` : `${endMins}`;
  return `${formattedHours}:${formattedMins} ${endPeriod}`;
};

// Helper: Convert minutes from midnight to 24-hour 'HH:MM' (e.g. '09:00', '14:30')
export const minutesToTime24 = (totalMinutes: number): string => {
  const normalized = ((totalMinutes % (24 * 60)) + (24 * 60)) % (24 * 60);
  const endHours24 = Math.floor(normalized / 60);
  const endMins = normalized % 60;
  return `${String(endHours24).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`;
};

// Helper: Format time string to 'HH:MM น.' (24h)
export const formatDisplayTime24 = (timeStr?: string | null): string => {
  if (!timeStr || !String(timeStr).trim()) return '--:-- น.';
  const m = parseTimeToMinutes(timeStr);
  const h24 = Math.floor(m / 60) % 24;
  const mins = m % 60;
  return `${String(h24).padStart(2, '0')}:${String(mins).padStart(2, '0')} น.`;
};

// Helper: Format time string to 'HH:MM AM/PM'
export const formatDisplayTime = (timeStr?: string | null): string => {
  if (!timeStr || !String(timeStr).trim()) return '--:--';
  return normalizeTimeString(timeStr);
};

// Helper: Get duration calculation and human-readable label
export const getDurationInfo = (start: string, end: string) => {
  const startM = parseTimeToMinutes(start);
  const endM = parseTimeToMinutes(end);
  const diff = Math.max(0, endM - startM);
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  let text = '';
  if (hours > 0 && mins > 0) {
    text = `${hours} ชม. ${mins} นาที`;
  } else if (hours > 0) {
    text = `${hours} ชั่วโมง`;
  } else {
    text = `${mins} นาที`;
  }
  return { minutes: diff, text };
};

// Helper: ตรวจสอบว่ารายการจองตรงกับวันที่ที่กำหนด (ISO string 'YYYY-MM-DD') หรือไม่
export const isBookingOnDateISO = (b: Booking, targetISO: string): boolean => {
  if (!b.date) return false;
  const raw = b.date.trim();

  // 1. Direct match with targetISO (e.g. '2026-11-04')
  if (raw.includes(targetISO)) return true;

  try {
    const parts = targetISO.split('-').map((v) => parseInt(v, 10));
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      const targetDate = new Date(parts[0], parts[1] - 1, parts[2]);

      const monthShort = targetDate.toLocaleDateString('en-US', { month: 'short' });
      const monthLong = targetDate.toLocaleDateString('en-US', { month: 'long' });
      const dayNum = targetDate.getDate();

      const regexShort = new RegExp(`\\b${monthShort}\\s*0?${dayNum}\\b`, 'i');
      if (regexShort.test(raw)) return true;

      const regexLong = new RegExp(`\\b${monthLong}\\s*0?${dayNum}\\b`, 'i');
      if (regexLong.test(raw)) return true;

      // Handle "Today" / "Tomorrow"
      const now = new Date();
      const todayISO = formatDateISO(now);
      if (targetISO === todayISO && /today/i.test(raw)) return true;

      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowISO = formatDateISO(tomorrow);
      if (targetISO === tomorrowISO && /tomorrow/i.test(raw)) return true;

      // Handle Range format "YYYY-MM-DD - YYYY-MM-DD"
      if (raw.includes(' - ')) {
        const rangeParts = raw.split(' - ');
        if (rangeParts.length === 2) {
          const d1 = new Date(rangeParts[0].trim());
          const d2 = new Date(rangeParts[1].replace(/\(.*?\)/g, '').trim());
          if (!isNaN(d1.getTime()) && !isNaN(d2.getTime())) {
            const targetTime = targetDate.getTime();
            if (targetTime >= d1.getTime() && targetTime <= d2.getTime()) {
              return true;
            }
          }
        }
      }
    }
  } catch {
    // fallback
  }

  return false;
};

// Helper: ตรวจสอบว่าช่วงเวลา 30 นาทีนี้ ถูกจองไปแล้วหรือไม่
export const checkSlotOccupied = (
  slot: string,
  roomId: string,
  dates: string[],
  allBookings: Booking[],
  customVenueName?: string
): { isOccupied: boolean; booking?: Booking; conflictDate?: string } => {
  const slotStartM = parseTimeToMinutes(slot);
  const slotEndM = slotStartM + 30;

  for (const b of allBookings) {
    if (b.status === 'cancelled') continue;
    if (roomId === 'other') {
      if (b.roomId !== 'other') continue;
      if (customVenueName && customVenueName.trim() && b.roomName.trim().toLowerCase() !== customVenueName.trim().toLowerCase()) {
        continue;
      }
    } else if (b.roomId !== roomId) {
      continue;
    }

    for (const d of dates) {
      if (isBookingOnDateISO(b, d)) {
        const bStartM = parseTimeToMinutes(b.startTime);
        const bEndM = parseTimeToMinutes(b.endTime);

        // Overlap: slotStart < bEnd && slotEnd > bStart
        if (slotStartM < bEndM && slotEndM > bStartM) {
          return { isOccupied: true, booking: b, conflictDate: d };
        }
      }
    }
  }

  return { isOccupied: false };
};

// Helper: ตรวจสอบว่าช่วงเวลา [startM, endM) มีการจองที่ชนอยู่หรือไม่
export const hasOccupiedBetween = (
  startM: number,
  endM: number,
  roomId: string,
  dates: string[],
  allBookings: Booking[],
  customVenueName?: string
): boolean => {
  if (endM <= startM) return false;
  for (const b of allBookings) {
    if (b.status === 'cancelled') continue;
    if (roomId === 'other') {
      if (b.roomId !== 'other') continue;
      if (customVenueName && customVenueName.trim() && b.roomName.trim().toLowerCase() !== customVenueName.trim().toLowerCase()) {
        continue;
      }
    } else if (b.roomId !== roomId) {
      continue;
    }

    for (const d of dates) {
      if (isBookingOnDateISO(b, d)) {
        const bStartM = parseTimeToMinutes(b.startTime);
        const bEndM = parseTimeToMinutes(b.endTime);

        // Overlap: startM < bEndM && endM > bStartM
        if (startM < bEndM && endM > bStartM) {
          return true;
        }
      }
    }
  }
  return false;
};

// Helper: หาช่วงเวลาว่างต่อเนื่อง (Available Time Blocks)
export const getAvailableBlocks = (
  roomId: string,
  dates: string[],
  allBookings: Booking[],
  customVenueName?: string
): { start: string; end: string; durationText: string; minutes: number }[] => {
  const blocks: { start: string; end: string; durationText: string; minutes: number }[] = [];
  let currentStart: string | null = null;
  let currentLastSlot: string | null = null;

  for (let i = 0; i < TIME_SLOTS.length; i++) {
    const slot = TIME_SLOTS[i];
    const isOccupied = checkSlotOccupied(slot, roomId, dates, allBookings, customVenueName).isOccupied;

    if (!isOccupied) {
      if (!currentStart) {
        currentStart = slot;
      }
      currentLastSlot = slot;
    } else {
      if (currentStart && currentLastSlot) {
        const startM = parseTimeToMinutes(currentStart);
        const endM = parseTimeToMinutes(currentLastSlot) + 30;
        const endStr = minutesToTime24(endM);
        const diffM = endM - startM;
        const info = getDurationInfo(currentStart, endStr);
        blocks.push({
          start: currentStart,
          end: endStr,
          durationText: info.text,
          minutes: diffM,
        });
        currentStart = null;
        currentLastSlot = null;
      }
    }
  }

  if (currentStart && currentLastSlot) {
    const startM = parseTimeToMinutes(currentStart);
    const endM = parseTimeToMinutes(currentLastSlot) + 30;
    const endStr = minutesToTime24(endM);
    const diffM = endM - startM;
    const info = getDurationInfo(currentStart, endStr);
    blocks.push({
      start: currentStart,
      end: endStr,
      durationText: info.text,
      minutes: diffM,
    });
  }

  return blocks;
};


export interface FacilityOption {
  id: 'want' | 'unwanted';
  name: 'Want Facility' | 'Unwanted Facility';
  thaiLabel: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const FACILITY_OPTIONS: FacilityOption[] = [
  {
    id: 'want',
    name: 'Want Facility',
    thaiLabel: 'ต้องการอุปกรณ์และสิ่งอำนวยความสะดวก',
    desc: 'จัดเตรียมอุปกรณ์โสตทัศนูปกรณ์สำหรับการใช้งานห้องประชุม',
    icon: CheckCircle2,
  },
  {
    id: 'unwanted',
    name: 'Unwanted Facility',
    thaiLabel: 'ไม่ต้องการสิ่งอำนวยความสะดวกเพิ่มเติม',
    desc: 'ใช้งานเฉพาะห้องตามสภาพมาตรฐาน',
    icon: XCircle,
  },
];

export interface FacilityItem {
  id: string;
  name: string;
  thaiLabel: string;
  desc?: string;
  icon: React.ComponentType<{ className?: string }>;
  hasQuantity?: boolean;
  unit?: string;
  defaultQty?: number;
}

export const FACILITY_ITEMS: FacilityItem[] = [
  {
    id: 'sound-mic',
    name: 'ระบบเครื่องเสียงสำหรับกิจกรรมกลางแจ้ง หรือ ติดตั้งในห้องกิจกรรม',
    thaiLabel: 'Audio Systems for Outdoor Events or Indoor Activity Rooms',
    icon: Sparkles,
  },
  {
    id: 'projector',
    name: 'โปรเจคเตอร์',
    thaiLabel: 'Projector',
    icon: Tv,
  },
  {
    id: 'cables',
    name: 'สายต่อจอ HDMI / ปลั๊กพ่วง',
    thaiLabel: 'HDMI Cable & Power Extension',
    icon: Wifi,
  },
  {
    id: 'laptop-pc',
    name: 'โน้ตบุ๊ก / คอมพิวเตอร์ตั้งโต๊ะ',
    thaiLabel: 'Laptop / Desktop PC',
    icon: Laptop,
  },
  {
    id: 'white-tables',
    name: 'โต๊ะหน้าขาว',
    thaiLabel: 'Folding White Tables',
    icon: Table,
    hasQuantity: true,
    unit: 'ตัว',
    defaultQty: 1,

  },
  {
    id: 'extra-chairs',
    name: 'เก้าอี้เสริม (Extra Chairs)',
    thaiLabel: 'ระบุจำนวนเก้าอี้ที่ต้องการเพิ่มเติม',
    icon: Armchair,
    hasQuantity: true,
    unit: 'ตัว',
    defaultQty: 5,
  },
  {
    id: 'other',
    name: 'อุปกรณ์อื่นๆ (ระบุเพิ่มเติม)',
    thaiLabel: 'Other Equipment',
    desc: 'ระบุอุปกรณ์ที่ต้องการใช้งานเพิ่มเติม',
    icon: PlusCircle,
  },
];

export const NAME_PREFIXES = [
  'นาย',
  'นาง',
  'นางสาว',
  'ดร.',
  'Mr.',
  'Mrs.',
  'Ms.',
];

export const BOOKER_POSITIONS = [
  'ครู (Teacher)',
  'เจ้าหน้าที่ / บุคลากร (Staff / Personnel)',

  'ผู้บริหาร (Executive)',
  'Other / อื่นๆ'
];

export const OTHER_PURPOSE_TAG = 'วัตถุประสงค์อื่นๆ';

export const MEETING_TAGS = [
  'การประชุมงาน / วางแผน',
  'การเรียนการสอน / อบรม',
  'จัดกิจกรรม / สัมมนา',
  'การนำเสนองาน / ตรวจประเมิน',
  OTHER_PURPOSE_TAG,
];

export const BookRoomPage: React.FC<BookRoomPageProps> = ({
  rooms,
  bookings = [],
  selectedRoomId,
  onBackToRooms,
  onBookingSuccess,
  onViewSchedule,
}) => {
  // Sync selected room with props and active room selection
  const [currentRoomId, setCurrentRoomId] = useState<string>(() => {
    return selectedRoomId || (rooms.length > 0 ? rooms[0].id : '1');
  });

  // สถานที่อื่นๆ ที่ผู้ใช้ระบุเอง (Custom Room / Venue)
  const [customRoomName, setCustomRoomName] = useState('');
  const [customRoomLocation, setCustomRoomLocation] = useState('');

  React.useEffect(() => {
    if (selectedRoomId) {
      setCurrentRoomId(selectedRoomId);
    } else if (rooms.length > 0 && !currentRoomId) {
      setCurrentRoomId(rooms[0].id);
    }
  }, [selectedRoomId, rooms, currentRoomId]);

  const selectedRoom: Room = useMemo(() => {
    if (currentRoomId === 'other') {
      return {
        id: 'other',
        name: customRoomName.trim() || 'สถานที่อื่นๆ (ระบุเอง)',
        location: customRoomLocation.trim() || 'สถานที่อื่นๆ',
        status: 'available',
        amenities: [],
        image: '',
        description: 'สถานที่อื่นๆ ที่ระบุโดยผู้ขอจอง',
      };
    }
    return (
      rooms.find((r) => r.id === currentRoomId) ||
   
      rooms[0] || {
        id: '1',
        name: 'ห้องประชุม',
        location: 'คชาธาร1',
        status: 'available',
        amenities: [],
        image: '',
      }
    );
  }, [currentRoomId, customRoomName, customRoomLocation, rooms]);

  const getEarliestDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d;
  };

  // Booking Form State
  const [meetingTitle, setMeetingTitle] = useState('');
  const [prefix, setPrefix] = useState('นาย');
  const [organizer, setOrganizer] = useState('');
  const [position, setPosition] = useState('');
  const [customPosition, setCustomPosition] = useState('');
  const [selectedDates, setSelectedDates] = useState<string[]>(() => [formatDateISO(getEarliestDate())]);
  const [quickDateLabel, setQuickDateLabel] = useState(() => formatDisplayDate(getEarliestDate()));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [activeTimeField, setActiveTimeField] = useState<'start' | 'end'>('start');
  const [facilityOption, setFacilityOption] = useState<'Want Facility' | 'Unwanted Facility' | ''>('');
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [customFacility, setCustomFacility] = useState('');
  const [facilityQuantities, setFacilityQuantities] = useState<Record<string, number>>({
    'extra-chairs': 5,
    'white-tables': 1,
  });
  const [notes, setNotes] = useState('');

  const toggleFacility = (id: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (errorMsg) setErrorMsg('');
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setFacilityQuantities((prev) => {
      const current = prev[id] || 1;
      const next = Math.max(1, Math.min(200, current + delta));
      return { ...prev, [id]: next };
    });
  };

  const handleSetQty = (id: string, val: number) => {
    const clamped = isNaN(val) ? 1 : Math.max(1, Math.min(200, val));
    setFacilityQuantities((prev) => ({ ...prev, [id]: clamped }));
  };

  // Single-Selector State: Meeting Category / Purpose
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [customPurpose, setCustomPurpose] = useState<string>('');
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

  const resolvedPurpose = selectedTag === OTHER_PURPOSE_TAG ? customPurpose.trim() : selectedTag;

  const handleSelectTag = (tag: string) => {
    setSelectedTag(tag);
    if (errorMsg) setErrorMsg('');
  };

  // Submission / confirmation states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Calculated duration information
  const durationInfo = getDurationInfo(startTime, endTime);

  // Check if selected time range [startTime, endTime) conflicts with existing bookings
  const timeConflict = useMemo(() => {
    const startM = parseTimeToMinutes(startTime);
    const endM = parseTimeToMinutes(endTime);

    if (endM <= startM) {
      return { hasConflict: true, reason: 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น', booking: null };
    }

    for (const b of bookings) {
      if (b.status === 'cancelled') continue;
      if (selectedRoom.id === 'other') {
        if (b.roomId !== 'other') continue;
        if (customRoomName.trim() && b.roomName.trim().toLowerCase() !== customRoomName.trim().toLowerCase()) {
          continue;
        }
      } else if (b.roomId !== selectedRoom.id) {
        continue;
      }

      for (const d of selectedDates) {
        if (isBookingOnDateISO(b, d)) {
          const bStartM = parseTimeToMinutes(b.startTime);
          const bEndM = parseTimeToMinutes(b.endTime);

          if (startM < bEndM && endM > bStartM) {
            return {
              hasConflict: true,
              reason: `ช่วงเวลานี้ชนกับการจอง "${b.meetingTitle}" (${formatDisplayTime(b.startTime)} - ${formatDisplayTime(b.endTime)})`,
              booking: b,
            };
          }
        }
      }
    }
    return { hasConflict: false, reason: '', booking: null };
  }, [startTime, endTime, selectedDates, selectedRoom.id, customRoomName, bookings]);

  // Calculated available blocks and count for selected room & dates
  const availableBlocks = useMemo(() => {
    return getAvailableBlocks(selectedRoom.id, selectedDates, bookings, customRoomName);
  }, [selectedRoom.id, selectedDates, bookings, customRoomName]);

  const availableSlotsCount = useMemo(() => {
    return TIME_SLOTS.filter(
      (s) => !checkSlotOccupied(s, selectedRoom.id, selectedDates, bookings, customRoomName).isOccupied
    ).length;
  }, [selectedRoom.id, selectedDates, bookings, customRoomName]);

  // When selectedDates or room changes, check if the current range is occupied, find next available if so
  useEffect(() => {
    const isStartOccupied = checkSlotOccupied(startTime, selectedRoom.id, selectedDates, bookings, customRoomName).isOccupied;
    const isConflict = hasOccupiedBetween(
      parseTimeToMinutes(startTime),
      parseTimeToMinutes(endTime),
      selectedRoom.id,
      selectedDates,
      bookings,
      customRoomName
    );

    if (isStartOccupied || isConflict) {
      const firstAvail = TIME_SLOTS.find(
        (s) => !checkSlotOccupied(s, selectedRoom.id, selectedDates, bookings, customRoomName).isOccupied
      );
      if (firstAvail) {
        setStartTime(firstAvail);
        const availM = parseTimeToMinutes(firstAvail);
        const maxEndM = parseTimeToMinutes(TIME_SLOTS[TIME_SLOTS.length - 1]);
        const preferEndM = Math.min(maxEndM, availM + 60);
        const minEndM = Math.min(maxEndM, availM + 30);

        if (!hasOccupiedBetween(availM, preferEndM, selectedRoom.id, selectedDates, bookings, customRoomName)) {
          setEndTime(minutesToTime24(preferEndM));
        } else {
          setEndTime(minutesToTime24(minEndM));
        }
        setActiveTimeField('start');
      }
    }
  }, [selectedDates, selectedRoom.id, customRoomName, bookings]);

  // Handle slot clicking (Start to End range selection)
  const handleSlotClick = (slot: string) => {
    const occ = checkSlotOccupied(slot, selectedRoom.id, selectedDates, bookings, customRoomName);
    const slotM = parseTimeToMinutes(slot);
    const startM = parseTimeToMinutes(startTime);
    const maxEndM = parseTimeToMinutes(TIME_SLOTS[TIME_SLOTS.length - 1]);

    // Mode: When selecting End Time
    if (activeTimeField === 'end') {
      if (slotM > startM) {
        if (!hasOccupiedBetween(startM, slotM, selectedRoom.id, selectedDates, bookings, customRoomName)) {
          setEndTime(slot);
          setActiveTimeField('start'); // Completed selection cycle
          if (errorMsg) setErrorMsg('');
          return;
        } else {
          setErrorMsg('ไม่สามารถเลือกช่วงเวลานี้ได้ เนื่องจากมีรายการจองอื่นคั่นอยู่');
          return;
        }
      } else if (slotM === startM) {
        // Clicked same slot -> 30-minute booking
        const end30M = Math.min(maxEndM, startM + 30);
        const end30Str = minutesToTime24(end30M);
        if (!hasOccupiedBetween(startM, end30M, selectedRoom.id, selectedDates, bookings, customRoomName)) {
          setEndTime(end30Str);
          setActiveTimeField('start');
          if (errorMsg) setErrorMsg('');
          return;
        }
      } else {
        // Clicked time earlier than current start -> start new selection from here
        if (!occ.isOccupied) {
          setStartTime(slot);
          const preferEndM = Math.min(maxEndM, slotM + 60);
          const minEndM = Math.min(maxEndM, slotM + 30);
          if (!hasOccupiedBetween(slotM, preferEndM, selectedRoom.id, selectedDates, bookings, customRoomName)) {
            setEndTime(minutesToTime24(preferEndM));
          } else {
            setEndTime(minutesToTime24(minEndM));
          }
          setActiveTimeField('end');
          if (errorMsg) setErrorMsg('');
          return;
        }
      }
    }

    // Default: Starting fresh (activeTimeField === 'start')
    if (occ.isOccupied) return;

    if (slotM === startM) {
      // Toggle to selecting end time
      setActiveTimeField('end');
      return;
    }

    setStartTime(slot);
    const preferEndM = Math.min(maxEndM, slotM + 60);
    const minEndM = Math.min(maxEndM, slotM + 30);
    if (!hasOccupiedBetween(slotM, preferEndM, selectedRoom.id, selectedDates, bookings)) {
      setEndTime(minutesToTime24(preferEndM));
    } else {
      setEndTime(minutesToTime24(minEndM));
    }
    setActiveTimeField('end');
    if (errorMsg) setErrorMsg('');
  };

  const handleRequestConfirm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setHasAttemptedSubmit(true);

    // Venue / Room validation (ถ้าเลือกสถานที่อื่นๆ ต้องระบุชื่อสถานที่)
    if (currentRoomId === 'other' && !customRoomName.trim()) {
      setErrorMsg('กรุณาระบุชื่อสถานที่ที่ต้องการจองใช้งาน');
      document.getElementById('section-venue')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // Section 1: Booker Information validation
    if (!organizer.trim()) {
      setErrorMsg('กรุณากรอกชื่อผู้จองใน Section 1');
      document.getElementById('section-1')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!position || (position === 'Other / อื่นๆ' && !customPosition.trim())) {
      setErrorMsg('กรุณาเลือกหรือระบุตำแหน่งผู้จองใน Section 1');
      document.getElementById('section-1')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // Section 2: Time Schedule validation
    if (timeConflict.hasConflict) {
      setErrorMsg(timeConflict.reason || 'ช่วงเวลาที่เลือกมีการจองแล้ว กรุณาเลือกช่วงเวลาอื่น');
      document.getElementById('section-2')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // Section 3: Meeting Category & Purpose validation (บังคับให้เลือก option)
    if (!selectedTag) {
      setErrorMsg('กรุณาเลือกประเภทวัตถุประสงค์การประชุมในหัวข้อ 4 (จำเป็นต้องเลือก)');
      document.getElementById('section-3')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (selectedTag === OTHER_PURPOSE_TAG && !customPurpose.trim()) {
      setErrorMsg('กรุณาระบุวัตถุประสงค์อื่นๆ ที่ต้องการใช้งานในหัวข้อ 4');
      document.getElementById('section-3')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // Section 4: Facility & Equipment validation (บังคับให้เลือก option)
    if (!facilityOption) {
      setErrorMsg('กรุณาเลือกความต้องการอุปกรณ์ใน Section 4 (Want Facility หรือ Unwanted Facility)');
      document.getElementById('section-4')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (facilityOption === 'Want Facility' && selectedFacilities.length === 0) {
      setErrorMsg('กรุณาเลือกอุปกรณ์ที่ต้องการใช้งานอย่างน้อย 1 รายการใน Section 4');
      document.getElementById('section-4')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (facilityOption === 'Want Facility' && selectedFacilities.includes('other') && !customFacility.trim()) {
      setErrorMsg('กรุณาระบุรายละเอียดอุปกรณ์อื่นๆ ที่ต้องการใน Section 4');
      document.getElementById('section-4')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setErrorMsg('');
    setShowConfirmModal(true);
  };

  const handleFinalConfirm = async () => {
    setIsSubmitting(true);

    const finalPosition = position === 'Other / อื่นๆ' ? customPosition.trim() : position;
    const cleanName = organizer.trim() || 'ผู้จองทั่วไป';
    const fullNameWithPrefix = prefix ? `${prefix} ${cleanName}` : cleanName;
    const finalOrganizer = finalPosition ? `${fullNameWithPrefix} (${finalPosition})` : fullNameWithPrefix;

    const newBooking: Booking = {
      id: `RES-${Math.floor(10000 + Math.random() * 90000)}`,
      roomId: selectedRoom.id,
      roomName: selectedRoom.name,
      roomLocation: selectedRoom.location,
      meetingTitle: meetingTitle.trim() || selectedRoom.name,
      meetingPurpose: resolvedPurpose || 'การประชุมทั่วไป',
      prefix: prefix || '',
      organizer: finalPosition ? `${cleanName} (${finalPosition})` : cleanName,
      bookerPosition: finalPosition,
      date: quickDateLabel,
      startTime: normalizeTimeString(startTime),
      endTime: normalizeTimeString(endTime),
      duration: `${durationInfo.text}${selectedDates.length > 1 ? ` × ${selectedDates.length} วัน` : ''}`,
      attendeesCount: 1,
      attendeeEmails: [],
      addOns: facilityOption === 'Want Facility'
        ? (selectedFacilities.length > 0
            ? selectedFacilities.map((id) => {
                if (id === 'other') {
                  return customFacility.trim()
                    ? `อุปกรณ์อื่นๆ: ${customFacility.trim()}`
                    : 'อุปกรณ์อื่นๆ';
                }
                const match = FACILITY_ITEMS.find((f) => f.id === id);
                if (match && match.hasQuantity) {
                  const qty = facilityQuantities[id] || match.defaultQty || 1;
                  return `${match.name} (${qty} ${match.unit || 'ตัว'})`;
                }
                return match ? match.name : id;
              })
            : ['ต้องการอุปกรณ์มาตรฐาน'])
        : ['ไม่ต้องการอุปกรณ์เสริม'],
      notes: notes.trim(),
      status: 'pending',
      createdAt: getCurrentSubmissionTimestamp(),
    };

    try {
      const savedBooking = await saveBookingToSheet(newBooking);
      if (savedBooking && savedBooking.id) {
        newBooking.id = savedBooking.id;
      }
    } catch (err) {
      console.warn('Google Sheets booking save notice:', err);
    }

    setIsSubmitting(false);
    setShowConfirmModal(false);
    setConfirmedBooking(newBooking);
    onBookingSuccess(newBooking);
  };

  // Success Confirmation View
  if (confirmedBooking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xl overflow-hidden">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 p-8 text-white text-center">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/30 shadow-inner">
              <CheckCircle2 className="w-9 h-9 text-white" />
            </div>
            <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-semibold uppercase tracking-wider mb-2">
              Reservation Submitted (ส่งคำขอจองแล้ว)
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight">
              ส่งคำขอจองห้องประชุมเรียบร้อยแล้ว
            </h2>
            <p className="text-orange-100 text-sm mt-1">
              คำขอของคุณถูกบันทึกเข้าระบบเรียบร้อยแล้ว อยู่ระหว่างรอผู้ดูแลระบบตรวจสอบและอนุมัติ
            </p>
          </div>

          {/* Details Card */}
          <div className="p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-gray-100 gap-4">
              <div>
                <span className="text-xs uppercase font-bold text-gray-400 tracking-wider">
                  Reservation Reference (รหัสอ้างอิง)
                </span>
                <div className="text-2xl font-black text-orange-600 tracking-mono mt-0.5">
                  {confirmedBooking.id}
                </div>
                <div className="mt-1 text-xs text-gray-600 flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span>กดจองสถานที่เมื่อ:</span>
                  <span className="font-bold text-gray-900 bg-orange-50/80 px-2 py-0.5 rounded-md border border-orange-200">
                    {formatCreatedAtThai(confirmedBooking.createdAt, confirmedBooking.date, confirmedBooking.startTime)}
                  </span>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-300 self-start sm:self-auto">
                <Clock className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                <span>รอการอนุมัติ (Pending Approval)</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 font-medium">Room & Wing</div>
                    <div className="font-bold text-gray-900">{confirmedBooking.roomName}</div>
                    <div className="text-xs text-gray-500">{confirmedBooking.roomLocation}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 font-medium">Date & Time</div>
                    <div className="font-bold text-gray-900">
                      {confirmedBooking.date}
                    </div>
                    <div className="text-xs text-gray-600 font-medium">
                      {confirmedBooking.startTime} – {confirmedBooking.endTime} ({confirmedBooking.duration})
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 font-medium">หัวข้อการประชุม & วัตถุประสงค์</div>
                    <div className="font-bold text-gray-900">{confirmedBooking.meetingTitle}</div>
                    {confirmedBooking.meetingPurpose && (
                      <span className="inline-block text-xs font-semibold text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200 mt-1">
                        {confirmedBooking.meetingPurpose}
                      </span>
                    )}
                    <div className="text-xs text-gray-500 mt-1">ผู้จอง: {confirmedBooking.organizer}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Confirmed Facilities */}
            {confirmedBooking.addOns && confirmedBooking.addOns.length > 0 && (
              <div className="pt-4 border-t border-gray-100">
                <span className="text-xs uppercase font-bold text-gray-400 tracking-wider">
                  Facilities & Services Requested
                </span>
                <div className="flex flex-wrap gap-2 mt-2">
                  {confirmedBooking.addOns.map((item, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-orange-50 text-orange-800 text-xs font-semibold border border-orange-200"
                    >
                      <Check className="w-3.5 h-3.5 text-orange-600" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Actions */}
            <div className="pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={onViewSchedule || onBackToRooms}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-orange-600 text-white font-semibold text-sm hover:bg-orange-700 shadow-md shadow-orange-600/20 active:scale-98 transition-all cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4" />
                <span>ดูตารางห้องประชุม (View Schedule)</span>
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setMeetingTitle('');
                    setOrganizer('');
                    setSelectedTag('');
                    setNotes('');
                    setSelectedFacilities([]);
                  }}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Book Another Room</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToRooms}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold text-sm transition-colors"
                >
                  <span>Explore Rooms</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-150">

      {/* Top Breadcrumb & Title */}
      <div className="mb-8">
        <button
          type="button"
          onClick={onBackToRooms}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-orange-600 mb-3 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span>Back to Rooms Catalog</span>
        </button>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
              Reserve a Conference Room
            </h1>
            <div className="flex items-center gap-2 text-gray-500 text-sm mt-1.5 flex-wrap">
              <span>สถานที่ที่เลือก:</span>
              <span className="inline-flex items-center gap-1.5 font-bold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-lg border border-orange-200">
                <Building2 className="w-3.5 h-3.5" />
                {selectedRoom.name}
                {selectedRoom.location && selectedRoom.location !== selectedRoom.name ? ` (${selectedRoom.location})` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Instant Room Reservation</span>
          </div>
        </div>
      </div>

      {/* Booking Form Details */}
      <form onSubmit={handleRequestConfirm} className="space-y-8">

        {/* Section 1: Venue Selector (เลือกห้องประชุมหรือสถานที่) */}
        <div id="section-venue" className="bg-white rounded-2xl border border-gray-200/90 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">1</span>
                <span>เลือกสถานที่ / ห้องประชุม (Select Room / Venue)</span>
                <span className="text-rose-500 font-bold">*</span>
              </h2>
              <p className="text-xs text-gray-500 ml-8">
                เลือกห้องประชุมที่มีในระบบ หรือเลือก "สถานที่อื่นๆ" เพื่อระบุสถานที่ที่ต้องการใช้งานได้เอง
              </p>
            </div>

            {currentRoomId === 'other' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-300 self-start sm:self-auto">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>ระบุสถานที่เอง</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 text-orange-800 text-xs font-semibold border border-orange-200 self-start sm:self-auto">
                <Building2 className="w-3.5 h-3.5 text-orange-600" />
                <span>{selectedRoom.name}</span>
              </span>
            )}
          </div>

          <div className="space-y-4">
            {/* Room Selector Dropdown */}
            <div>
              <label htmlFor="venue-select" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-orange-600" />
                <span>เลือกสถานที่ / ห้องประชุม <span className="text-rose-500">*</span></span>
              </label>
              <div className="relative">
                <select
                  id="venue-select"
                  value={currentRoomId}
                  onChange={(e) => {
                    setCurrentRoomId(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm bg-white text-gray-900 font-semibold appearance-none cursor-pointer pr-10 shadow-2xs"
                >
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} {room.location ? `— ${room.location}` : ''}
                    </option>
                  ))}
                  <option value="other">
                    สถานที่อื่นๆ (ระบุสถานที่เอง / Other Venue)
                  </option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-orange-600">
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Custom Venue Name & Location Input (Shows when 'other' is selected) */}
            {currentRoomId === 'other' && (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-50/70 to-orange-50/50 border border-orange-200 space-y-3.5 animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center gap-2 text-orange-950 font-bold text-xs">
                  <MapPin className="w-4 h-4 text-orange-600" />
                  <span>ระบุข้อมูลสถานที่ที่ต้องการจองใช้งาน</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1 flex items-center gap-1">
                      <span>ชื่อสถานที่ / ห้อง (Venue Name)</span>
                      <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customRoomName}
                      onChange={(e) => {
                        setCustomRoomName(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="เช่น ลานกิจกรรมกลางแจ้ง, อาคารอเนกประสงค์..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-orange-300 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs text-gray-900 placeholder:text-gray-400 font-medium shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1 flex items-center gap-1">
                      <span>บริเวณ / ชั้น / ตำแหน่งที่ตั้ง (Location Details)</span>
                      <span className="text-gray-400 font-normal">(ไม่บังคับ)</span>
                    </label>
                    <input
                      type="text"
                      value={customRoomLocation}
                      onChange={(e) => setCustomRoomLocation(e.target.value)}
                      placeholder="เช่น บริเวณหน้าเสาธง, ชั้น 2 อาคาร 1..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-orange-300 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs text-gray-900 placeholder:text-gray-400 font-medium shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

          {/* Section 2: Booker Information (ใส่ชื่อผู้จอง) */}
          <div id="section-1" className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">2</span>
                Booker Information
              </h2>
              <p className="text-xs text-gray-500 ml-8">
                ระบุชื่อและข้อมูลผู้ทำการจองห้องประชุม
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 pt-1">
              {/* Field 1: คำนำหน้า (Title / Prefix) */}
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-orange-600" />
                  <span>คำนำหน้า <span className="text-rose-500">*</span></span>
                </label>
                <div className="relative">
                  <select
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm bg-white transition-all text-gray-900 font-medium appearance-none cursor-pointer pr-8"
                  >
                    {NAME_PREFIXES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Field 2: ชื่อผู้จอง (Booker Name) */}
              <div className="sm:col-span-5">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-orange-600" />
                  <span>ชื่อผู้จอง (Booker Name) <span className="text-rose-500">*</span></span>
                </label>
                <input
                  type="text"
                  required
                  value={organizer}
                  onChange={(e) => setOrganizer(e.target.value)}
                  placeholder="กรอกชื่อ-นามสกุลผู้จอง..."
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm placeholder:text-gray-400 bg-white transition-all text-gray-900 font-medium"
                />
              </div>

              {/* Field 3: ตัวเลือกตำแหน่ง (Position / Role) */}
              <div className="sm:col-span-4">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-orange-600" />
                  <span>ตำแหน่ง (Position) <span className="text-rose-500">*</span></span>
                </label>
                <div className="relative">
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm bg-white transition-all text-gray-900 font-medium appearance-none cursor-pointer pr-10"
                  >
                    <option value="">-- เลือกตำแหน่ง --</option>
                    {BOOKER_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-gray-400">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>

                {/* If Other is selected, show custom position text input */}
                {position === 'Other / อื่นๆ' && (
                  <div className="mt-2 animate-in fade-in duration-150">
                    <input
                      type="text"
                      value={customPosition}
                      onChange={(e) => setCustomPosition(e.target.value)}
                      placeholder="ระบุตำแหน่งของคุณ..."
                      className="w-full px-3.5 py-2 rounded-lg border border-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs placeholder:text-gray-400 bg-orange-50/30 text-gray-900"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Date & Schedule */} 
          <div id="section-2" className="bg-white rounded-2xl border border-gray-200/90 p-4 sm:p-6 shadow-xs space-y-5 sm:space-y-6">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">3</span>
                Date & Schedule
              </h2>
              <p className="text-xs text-gray-500 ml-8">
                Select reservation date, start time, and duration
              </p>
            </div>

            {/* Interactive Calendar Date Picker */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Select Reservation Date
              </label>
              <CalendarPicker
                selectedDates={selectedDates}
                minAdvanceDays={2}
                allowMultiple={true}
                onSelectDates={(newDates, label) => {
                  setSelectedDates(newDates);
                  setQuickDateLabel(label);
                }}
              />
            </div>

            {/* Time Slot Selection (Shows below calendar when a date is selected) */}
            {selectedDates.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-gray-100 animate-in fade-in duration-200">
                {/* Header & Quick Summary */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-orange-50/50 p-4 rounded-xl border border-orange-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-orange-600" />
                      <span className="text-sm font-bold text-gray-900">
                        เลือกเวลาการใช้งานห้อง ({quickDateLabel})
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {activeTimeField === 'end' ? (
                        <span className="text-amber-700 font-semibold">
                          ● กำลังเลือกเวลาสิ้นสุด: คลิกเวลาสิ้นสุดที่ต้องการ (เริ่ม: {startTime} น.)
                        </span>
                      ) : (
                        <span>
                          คลิกเลือกเวลาเริ่มต้น แล้วคลิกเวลาสิ้นสุด (ช่องที่จองแล้วจะไม่สามารถคลิกได้)
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Current Selection summary badge / clickable toggles */}
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <button
                      type="button"
                      onClick={() => setActiveTimeField('start')}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        activeTimeField === 'start'
                          ? 'bg-orange-600 text-white border-orange-600 shadow-xs ring-2 ring-orange-500/20'
                          : 'bg-white text-orange-700 border-orange-200 hover:bg-orange-50'
                      }`}
                      title="คลิกเพื่อเลือกเวลาเริ่มต้นใหม่"
                    >
                      <span className="w-2 h-2 rounded-full bg-current" />
                      <span>เริ่ม: {startTime} น.</span>
                    </button>

                    <span className="text-gray-400 text-xs font-bold">–</span>

                    <button
                      type="button"
                      onClick={() => setActiveTimeField('end')}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        activeTimeField === 'end'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs ring-2 ring-amber-500/20'
                          : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'
                      }`}
                      title="คลิกเพื่อเลือกเวลาสิ้นสุด"
                    >
                      <span className="w-2 h-2 rounded-full bg-current" />
                      <span>สิ้นสุด: {endTime} น.</span>
                    </button>

                    <span className="px-2.5 py-1.5 rounded-xl bg-white border border-orange-200 text-xs font-bold text-orange-700 shadow-2xs">
                      {durationInfo.text}
                    </span>
                  </div>
                </div>

                {/* Conflict Alert if any */}
                {timeConflict.hasConflict && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-700 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-rose-800">เวลาที่เลือกไม่สามารถจองได้: </span>
                      <span>{timeConflict.reason}</span>
                    </div>
                  </div>
                )}

                {/* Interactive Time Slots Grid (List of all time slots) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      ผังช่วงเวลาทั้งหมด (30 นาที / ช่อง)
                    </label>
                    <div className="text-xs text-gray-400">
                      คลิกเพื่อเลือกเวลาเริ่ม / สิ้นสุด
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2">
                    {TIME_SLOTS.map((slot) => {
                      const occ = checkSlotOccupied(slot, selectedRoom.id, selectedDates, bookings);
                      const isOccupied = occ.isOccupied;
                      const slotM = parseTimeToMinutes(slot);
                      const startM = parseTimeToMinutes(startTime);
                      const endM = parseTimeToMinutes(endTime);

                      const isStart = slotM === startM;
                      const isEnd = slotM === endM;
                      const isInRange = slotM > startM && slotM < endM;

                      // Check if this slot can be selected as end time
                      const canBeEndTime =
                        activeTimeField === 'end' &&
                        slotM > startM &&
                        !hasOccupiedBetween(startM, slotM, selectedRoom.id, selectedDates, bookings);

                      const isDisabled = isOccupied && !canBeEndTime && !isEnd;

                      let btnStyle = '';
                      if (isStart) {
                        btnStyle = 'bg-orange-600 text-white border-orange-600 shadow-sm font-bold ring-2 ring-orange-500/40 z-10';
                      } else if (isEnd) {
                        btnStyle = 'bg-amber-600 text-white border-amber-600 shadow-sm font-bold ring-2 ring-amber-500/40 z-10';
                      } else if (isInRange) {
                        btnStyle = 'bg-orange-50 text-orange-950 border-orange-300 font-semibold ring-1 ring-orange-200';
                      } else if (isOccupied) {
                        btnStyle = 'bg-red-500 text-white border-red-600 cursor-not-allowed shadow-xs opacity-95';
                      } else if (activeTimeField === 'end' && canBeEndTime) {
                        btnStyle = 'bg-white hover:bg-amber-50 hover:border-amber-400 hover:text-amber-900 text-gray-700 border-gray-200 cursor-pointer';
                      } else {
                        btnStyle = 'bg-white hover:bg-orange-50 hover:border-orange-300 text-gray-700 border-gray-200 cursor-pointer';
                      }

                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => handleSlotClick(slot)}
                          title={
                            isStart
                              ? `เวลาเริ่มต้น: ${slot} น.`
                              : isEnd
                              ? `เวลาสิ้นสุด: ${slot} น.`
                              : isOccupied
                              ? `จองแล้ว (${occ.booking?.meetingTitle || 'ไม่ว่าง'})`
                              : activeTimeField === 'end' && canBeEndTime
                              ? `เลือกเป็นเวลาสิ้นสุด: ${slot} น.`
                              : `เลือกเวลา ${slot} น.`
                          }
                          className={`relative py-2.5 px-2 rounded-xl border text-xs text-center transition-all flex flex-col items-center justify-center gap-1 select-none min-h-[52px] ${btnStyle}`}
                        >
                          <span
                            className={`font-semibold ${
                              isOccupied && !isStart && !isEnd ? 'line-through decoration-white/80 text-white' : ''
                            }`}
                          >
                            {slot}
                          </span>
                          {isOccupied && !isStart && !isEnd && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-white font-bold bg-black/25 px-1.5 py-0.5 rounded">
                              <Lock className="w-2.5 h-2.5 shrink-0 text-white" />
                              <span>จองแล้ว</span>
                            </span>
                          )}
                          {isStart && (
                            <span className="text-[10px] bg-white text-orange-600 font-bold px-1.5 py-0.5 rounded shadow-2xs">
                              เริ่ม
                            </span>
                          )}
                          {isEnd && (
                            <span className="text-[10px] bg-white text-amber-700 font-bold px-1.5 py-0.5 rounded shadow-2xs">
                              สิ้นสุด
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Status Legend */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 pt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded bg-orange-600 inline-block shrink-0 shadow-2xs" />
                    <span>เวลาเริ่มต้น (เริ่ม)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded bg-amber-600 inline-block shrink-0 shadow-2xs" />
                    <span>เวลาสิ้นสุด (สิ้นสุด)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded bg-orange-50 border border-orange-300 inline-block shrink-0" />
                    <span>ช่วงเวลาที่เลือก</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded bg-white border border-gray-300 inline-flex items-center justify-center shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    </span>
                    <span className="text-gray-700 font-medium">เวลาที่เปิดให้จอง (คลิกเพื่อเลือก)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded bg-red-500 border border-red-600 inline-flex items-center justify-center shrink-0">
                      <Lock className="w-2.5 h-2.5 text-white" />
                    </span>
                    <span className="text-gray-700 font-medium">จองแล้ว (ไม่สามารถเลือกได้)</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Meeting Category & Purpose */}
          <div
            id="section-3"
            className={`bg-white rounded-2xl border p-6 shadow-xs space-y-4 transition-all ${
              hasAttemptedSubmit && (!selectedTag || (selectedTag === OTHER_PURPOSE_TAG && !customPurpose.trim()))
                ? 'border-rose-400 ring-2 ring-rose-500/20'
                : 'border-gray-200/90'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">4</span>
                  <span>หัวข้อและวัตถุประสงค์การประชุม (Meeting Title & Category)</span>
                  <span className="text-rose-500 font-bold">*</span>
                </h2>
                <p className="text-xs text-gray-500 ml-8">
                  ระบุหัวข้อและเลือกประเภทกิจกรรมการใช้งานห้อง (บังคับให้เลือก 1 ตัวเลือก)
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-orange-600" />
                <span>ชื่อหัวข้อการประชุม / กิจกรรม (Optional)</span>
              </label>
              <input
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="เช่น การประชุมประจำเดือน, อบรมเชิงปฏิบัติการ..."
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm placeholder:text-gray-400 bg-white transition-all text-gray-900 font-medium"
              />
            </div>

            {/* Single Select Options (Column Layout) */}
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1">
                <span>เลือกประเภทวัตถุประสงค์การประชุม</span>
                <span className="text-rose-500">*</span>
              </label>

              {hasAttemptedSubmit && (!selectedTag || (selectedTag === OTHER_PURPOSE_TAG && !customPurpose.trim())) && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>
                    {!selectedTag
                      ? 'กรุณาเลือกประเภทวัตถุประสงค์การประชุม 1 รายการเพื่อดำเนินการต่อ'
                      : 'กรุณาระบุวัตถุประสงค์อื่นๆ ที่ต้องการ'}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-2">
                {MEETING_TAGS.map((tag) => {
                  const isSelected = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleSelectTag(tag)}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between text-left cursor-pointer ${
                        isSelected
                          ? 'bg-orange-600 border-orange-600 text-white shadow-xs font-bold ring-2 ring-orange-500/20'
                          : hasAttemptedSubmit && !selectedTag
                          ? 'bg-white border-rose-300 text-gray-700 hover:border-orange-300 hover:bg-orange-50/50'
                          : 'bg-white border-gray-200 text-gray-700 hover:border-orange-300 hover:bg-orange-50/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                            isSelected ? 'border-white bg-white' : 'border-gray-300 bg-white'
                          }`}
                        >
                          {isSelected && <span className="w-2 h-2 rounded-full bg-orange-600" />}
                        </span>
                        <span className="text-xs font-semibold">{tag}</span>
                      </div>

                      {isSelected && (
                        <Check className="w-3.5 h-3.5 stroke-[3] text-white" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedTag === OTHER_PURPOSE_TAG && (
                <div className="mt-2 p-3.5 rounded-xl bg-orange-50/70 border border-orange-200 space-y-2 animate-in fade-in duration-150">
                  <label className="block text-xs font-bold text-gray-800">
                    ระบุวัตถุประสงค์อื่นๆ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customPurpose}
                    onChange={(e) => {
                      setCustomPurpose(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="เช่น จัดสอบ, รับรองแขก, ประชุมผู้ปกครอง, บันทึกเทป..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium text-gray-900 ${
                      hasAttemptedSubmit && !customPurpose.trim()
                        ? 'border-rose-400 ring-2 ring-rose-500/20'
                        : 'border-orange-200'
                    }`}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Facility & Equipment (Single Option: Want & Unwanted Facility) */}
          <div
            id="section-4"
            className={`bg-white rounded-2xl border p-6 shadow-xs space-y-4 transition-all ${
              hasAttemptedSubmit && (!facilityOption || (facilityOption === 'Want Facility' && selectedFacilities.length === 0))
                ? 'border-rose-400 ring-2 ring-rose-500/20'
                : 'border-gray-200/90'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">5</span>
                  <span>Facility & Equipment</span>
                  <span className="text-rose-500 font-bold">*</span>
                </h2>
                <p className="text-xs text-gray-500 ml-8">
                  เลือกความต้องการใช้งานอุปกรณ์และสิ่งอำนวยความสะดวก (บังคับให้เลือก 1 ตัวเลือก)
                </p>
              </div>
            </div>

            {hasAttemptedSubmit && !facilityOption && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>กรุณาเลือกว่าต้องการอุปกรณ์หรือไม่ (Want Facility หรือ Unwanted Facility)</span>
              </div>
            )}

            {/* Single Select Options with Expandable Slide-Down Sub-options */}
            <div className="space-y-3 pt-1">
              {/* Option 1: Want Facility Container (Slides open sub-options directly attached) */}
              <div
                className={`rounded-2xl border transition-all overflow-hidden ${
                  facilityOption === 'Want Facility'
                    ? 'border-orange-500 bg-orange-50/25 shadow-xs ring-2 ring-orange-500/20'
                    : hasAttemptedSubmit && !facilityOption
                    ? 'border-rose-300 bg-white hover:border-orange-300 hover:bg-gray-50/80'
                    : 'border-gray-200 bg-white hover:border-orange-300 hover:bg-gray-50/80'
                }`}
              >
                {/* Header Button */}
                <button
                  type="button"
                  onClick={() => {
                    setFacilityOption('Want Facility');
                    if (errorMsg) setErrorMsg('');
                  }}
                  className="w-full p-4 text-left flex items-start gap-3.5 transition-colors cursor-pointer"
                >
                  <div
                    className={`p-2.5 rounded-xl shrink-0 transition-colors ${
                      facilityOption === 'Want Facility'
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-gray-900">
                        Want Facility
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                            facilityOption === 'Want Facility'
                              ? 'border-orange-600 bg-orange-600'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          {facilityOption === 'Want Facility' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs font-medium text-orange-700/90 mt-0.5">
                      ต้องการอุปกรณ์และสิ่งอำนวยความสะดวก
                    </div>
                  </div>
                </button>

                {/* Sub-panel: Slides smoothly directly out of Want Facility button */}
                <div
                  className={`grid transition-all duration-300 ease-in-out ${
                    facilityOption === 'Want Facility'
                      ? 'grid-rows-[1fr] opacity-100 border-t border-orange-200/80'
                      : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="p-4 sm:p-5 bg-white/95 space-y-3.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-1 border-b border-gray-100">
                        <div>
                          <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-2">
                            <span>Select Equipment & Amenities</span>
                            <span className="text-rose-500 font-bold">*</span>
                          </h3>
                        </div> 
                      </div>

                      {hasAttemptedSubmit && facilityOption === 'Want Facility' && selectedFacilities.length === 0 && (
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2 animate-in fade-in">
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                          <span>กรุณาเลือกอุปกรณ์ที่ต้องการใช้งานอย่างน้อย 1 รายการ</span>
                        </div>
                      )}

                      {/* Multi Options Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {FACILITY_ITEMS.map((item) => {
                          const isChecked = selectedFacilities.includes(item.id);
                          const Icon = item.icon;
                          const currentQty = facilityQuantities[item.id] ?? item.defaultQty ?? 1;

                          return (
                            <div
                              key={item.id}
                              onClick={() => toggleFacility(item.id)}
                              className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                                isChecked
                                  ? 'border-orange-500 bg-orange-50/60 ring-1 ring-orange-500/20 shadow-xs'
                                  : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/60'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                {/* Custom Checkbox indicator */}
                                <div
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                    isChecked
                                      ? 'border-orange-600 bg-orange-600 text-white'
                                      : 'border-gray-300 bg-white'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </div>

                                <div
                                  className={`p-2 rounded-lg shrink-0 ${
                                    isChecked ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
                                  }`}
                                >
                                  <Icon className="w-4 h-4" />
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="text-xs font-bold text-gray-900 truncate flex items-center justify-between gap-1">
                                    <span>{item.name}</span>
                                    {item.hasQuantity && isChecked && (
                                      <span className="text-[10px] bg-orange-600 text-white font-bold px-1.5 py-0.5 rounded shadow-2xs shrink-0">
                                        {currentQty} {item.unit || 'ตัว'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-medium text-orange-700/80">
                                    {item.thaiLabel}
                                  </div>
                                  {item.desc && (
                                    <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">
                                      {item.desc}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Quantity Stepper Control (when item has quantity and is checked) */}
                              {item.hasQuantity && isChecked && (
                                <div
                                  className="mt-3 pt-2.5 border-t border-orange-200/80 flex items-center justify-between gap-2 animate-in fade-in duration-150"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <span className="text-xs font-bold text-gray-700 flex items-center gap-1">
                                    <span>ระบุจำนวน ({item.unit || 'ตัว'}):</span>
                                  </span>

                                  <div className="flex items-center gap-1.5 bg-white rounded-lg border border-orange-200 p-0.5 shadow-2xs">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleUpdateQty(item.id, -1);
                                      }}
                                      disabled={currentQty <= 1}
                                      className="w-7 h-7 rounded-md bg-gray-100 hover:bg-orange-100 text-gray-700 hover:text-orange-700 disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                                      title="ลดจำนวน"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>

                                    <input
                                      type="number"
                                      min={1}
                                      max={200}
                                      value={currentQty}
                                      onChange={(e) => {
                                        e.stopPropagation();
                                        handleSetQty(item.id, parseInt(e.target.value, 10));
                                      }}
                                      onClick={(e) => e.stopPropagation()}
                                      className="w-14 text-center text-xs font-bold text-orange-700 focus:outline-hidden py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    />

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleUpdateQty(item.id, 1);
                                      }}
                                      className="w-7 h-7 rounded-md bg-gray-100 hover:bg-orange-100 text-gray-700 hover:text-orange-700 flex items-center justify-center transition-colors cursor-pointer"
                                      title="เพิ่มจำนวน"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>

                                    <span className="text-xs text-gray-500 pr-2 font-medium">
                                      {item.unit || 'ตัว'}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Other Facility Custom Text Input (Opens when 'other' is checked) */}
                      {selectedFacilities.includes('other') && (
                        <div className="mt-3 p-3.5 rounded-xl bg-orange-50/70 border border-orange-200/90 space-y-2 animate-in fade-in duration-200">
                          <label
                            htmlFor="custom-facility-input"
                            className="block text-xs font-bold text-gray-800 flex items-center gap-1.5"
                          >
                            <PlusCircle className="w-3.5 h-3.5 text-orange-600" />
                            <span>ระบุอุปกรณ์และสิ่งอำนวยความสะดวกอื่นๆ (Specify Other Equipment):</span>
                            <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="custom-facility-input"
                            type="text"
                            value={customFacility}
                            onChange={(e) => {
                              setCustomFacility(e.target.value);
                              if (errorMsg) setErrorMsg('');
                            }}
                            placeholder="เช่น สายแปลงสัญญาณ, ปลั๊กพ่วง..."
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-orange-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-gray-900 placeholder:text-gray-400 shadow-2xs transition-all"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Option 2: Unwanted Facility */}
              <button
                type="button"
                onClick={() => {
                  setFacilityOption('Unwanted Facility');
                  setSelectedFacilities([]);
                  setCustomFacility('');
                  if (errorMsg) setErrorMsg('');
                }}
                className={`w-full p-4 rounded-2xl border transition-all text-left flex items-start gap-3.5 cursor-pointer ${
                  facilityOption === 'Unwanted Facility'
                    ? 'border-orange-600 bg-orange-50/70 shadow-sm ring-2 ring-orange-500/20'
                    : hasAttemptedSubmit && !facilityOption
                    ? 'border-rose-300 bg-white hover:border-orange-300 hover:bg-gray-50/80'
                    : 'border-gray-200 bg-white hover:border-orange-300 hover:bg-gray-50/80'
                }`}
              >
                <div
                  className={`p-2.5 rounded-xl shrink-0 transition-colors ${
                    facilityOption === 'Unwanted Facility'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  <XCircle className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-900">
                      Unwanted Facility
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                        facilityOption === 'Unwanted Facility' ? 'border-orange-600 bg-orange-600' : 'border-gray-300 bg-white'
                      }`}
                    >
                      {facilityOption === 'Unwanted Facility' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-orange-700/90 mt-0.5">
                    ไม่ต้องการสิ่งอำนวยความสะดวกเพิ่มเติม
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                    Use room with default standard layout and facilities only.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Section 6: Special Requests / Facility Notes */}
          <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-xs space-y-3">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">6</span>
                ข้อความหรือคำขอพิเศษเพิ่มเติม (Special Instructions)
              </h2>
              <p className="text-xs text-gray-500 ml-8">
                ระบุคำขอเพิ่มเติมสำหรับการใช้งานห้องประชุม (ถ้ามี)
              </p>
            </div>

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ระบุข้อความหรือคำขอพิเศษเพิ่มเติม เช่น ขอจัดโต๊ะแบบตัว U, ขอเปิดแอร์ล่วงหน้า..."
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm placeholder:text-gray-400 bg-white resize-none"
            />
          </div>

          {/* Confirm Button (Under Section 5) */}
          <div className="pt-2">
            {timeConflict.hasConflict && (
              <div className="mb-3 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-700 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>ไม่สามารถทำการจองได้: {timeConflict.reason}</span>
              </div>
            )}
            {errorMsg && (
              <div className="mb-3 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-700 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting || timeConflict.hasConflict}
              className="w-full py-4 px-6 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-base shadow-lg shadow-orange-600/25 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Confirming Reservation...</span>
                </div>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Confirm</span>
                </>
              )}
            </button>
          </div>

        </form>

      {/* Pre-Confirmation Review Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => !isSubmitting && setShowConfirmModal(false)}
          />
          <div className="relative bg-white rounded-3xl border border-gray-100 shadow-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 z-10 animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 shadow-inner">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-extrabold text-gray-900">
                  ยืนยันการจองห้องประชุม
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  กรุณาตรวจสอบข้อมูลการจองห้องประชุมของคุณก่อนดำเนินการ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isSubmitting}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                title="ปิด"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Summary Details Card inside Modal */}
            <div className="p-4 rounded-2xl bg-orange-50/40 border border-orange-100 space-y-3 text-xs">
              <div className="flex items-center justify-between pb-2.5 border-b border-orange-100/70">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-orange-600" />
                  ห้องประชุม
                </span>
                <span className="font-bold text-gray-900 text-right">
                  {selectedRoom.name} <span className="text-gray-500 font-normal">({selectedRoom.location})</span>
                </span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-orange-100/70">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <User className="w-4 h-4 text-orange-600" />
                  ชื่อผู้จอง
                </span>
                <span className="font-bold text-gray-900">
                  {organizer.trim() ? (prefix ? `${prefix} ${organizer.trim()}` : organizer.trim()) : '-'}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-orange-100/70">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-orange-600" />
                  ตำแหน่ง
                </span>
                <span className="font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-100 text-[11px]">
                  {position === 'Other / อื่นๆ' ? (customPosition.trim() || 'Staff') : (position || '-')}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-orange-100/70">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-orange-600" />
                  วันที่จอง
                </span>
                <span className="font-bold text-gray-900">
                  {quickDateLabel}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-orange-100/70">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-orange-600" />
                  ช่วงเวลา
                </span>
                <span className="font-bold text-orange-600">
                  {startTime} – {endTime} น. ({durationInfo.text})
                </span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-orange-100/70">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-orange-600" />
                  หัวข้อ / ประเภท
                </span>
                <span className="font-bold text-gray-900">
                  {meetingTitle.trim() || resolvedPurpose || 'การจองห้อง'}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2.5 border-b border-orange-100/70">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-orange-600" />
                  เวลาส่งคำขอจอง
                </span>
                <span className="font-semibold text-gray-800 bg-white px-2 py-0.5 rounded border border-orange-200">
                  {formatCreatedAtThai(new Date().toISOString(), quickDateLabel, startTime)}
                </span>
              </div>

              {/* Facility Details */}
              <div className="pt-2 border-t border-orange-100/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 font-medium flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-orange-600" />
                    อุปกรณ์ / สิ่งอำนวยความสะดวก
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-semibold text-[11px] ${
                      facilityOption === 'Want Facility'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-gray-200 text-gray-700'
                    }`}
                  >
                    {facilityOption === 'Want Facility' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-gray-500" />
                    )}
                    {facilityOption}
                  </span>
                </div>

                {/* Show Selected Facility Items in detail */}
                {facilityOption === 'Want Facility' && (
                  <div className="bg-white/90 rounded-xl p-3 border border-orange-200/70 space-y-2">
                    <div className="text-[11px] font-bold text-gray-800 flex items-center justify-between">
                      <span>รายการอุปกรณ์ที่เลือก ({selectedFacilities.length} รายการ):</span>
                    </div>

                    {selectedFacilities.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                        {selectedFacilities.map((id) => {
                          if (id === 'other') {
                            return (
                              <div
                                key="other"
                                className="flex items-center gap-2 p-2 rounded-lg bg-orange-50/70 border border-orange-200/80 text-orange-950 text-xs sm:col-span-2"
                              >
                                <div className="w-6 h-6 rounded-md bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                                  <PlusCircle className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold text-[11px] truncate">
                                    {customFacility.trim() ? `อุปกรณ์อื่นๆ: ${customFacility.trim()}` : 'อุปกรณ์อื่นๆ (ระบุเพิ่มเติม)'}
                                  </div>
                                  <div className="text-[10px] text-orange-700/80 truncate">
                                    {customFacility.trim() ? customFacility.trim() : 'Other Equipment / Facility'}
                                  </div>
                                </div>
                              </div>
                            );
                          }
                          const item = FACILITY_ITEMS.find((f) => f.id === id);
                          if (!item) return null;
                          const Icon = item.icon;
                          const qty = item.hasQuantity ? (facilityQuantities[item.id] ?? item.defaultQty ?? 1) : null;
                          return (
                            <div
                              key={id}
                              className="flex items-center gap-2 p-2 rounded-lg bg-orange-50/70 border border-orange-200/80 text-orange-950 text-xs"
                            >
                              <div className="w-6 h-6 rounded-md bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-[11px] truncate flex items-center gap-1.5">
                                  <span>{item.name}</span>
                                  {qty !== null && (
                                    <span className="text-[10px] text-orange-700 font-semibold bg-orange-100 px-1.5 py-0.5 rounded">
                                      {qty} {item.unit || 'ตัว'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-orange-700/80 truncate">{item.thaiLabel}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-gray-400 italic">
                        (ยังไม่ได้เลือกอุปกรณ์เสริม — จัดเตรียมตามอุปกรณ์มาตรฐานในห้อง)
                      </p>
                    )}
                  </div>
                )}

                {/* Unwanted Facility Notice */}
                {facilityOption === 'Unwanted Facility' && (
                  <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-200 text-[11px] text-gray-600 flex items-center gap-2">
                    <XCircle className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span>ไม่ต้องการอุปกรณ์เสริม — จัดเตรียมเฉพาะห้องเปล่ามาตรฐานสำหรับการประชุม</span>
                  </div>
                )}
              </div>

              {/* Special Instructions Notes if filled */}
              {notes.trim() && (
                <div className="pt-2 border-t border-orange-100/70">
                  <div className="text-gray-500 font-medium flex items-center gap-1.5 mb-1">
                    <FileText className="w-3.5 h-3.5 text-orange-600" />
                    <span>คำขอพิเศษเพิ่มเติม (Special Instructions):</span>
                  </div>
                  <p className="text-[11px] text-gray-700 bg-white/90 p-2.5 rounded-xl border border-orange-100 leading-relaxed italic">
                    "{notes.trim()}"
                  </p>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isSubmitting}
                className="flex-1 py-3 px-4 rounded-xl border border-gray-200 text-gray-700 font-semibold text-xs hover:bg-gray-100 transition-colors"
              >
                กลับไปแก้ไข
              </button>
              <button
                type="button"
                onClick={handleFinalConfirm}
                disabled={isSubmitting}
                className="flex-1 py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md shadow-orange-600/20 active:scale-98 transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <div className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>กำลังยืนยัน...</span>
                  </div>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ยืนยันการจอง</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default BookRoomPage;
