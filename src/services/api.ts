import { Room, Booking } from '../types';

export const LOCAL_STORAGE_KEY_API_URL = 'roomreserve_server_api_url';
export const KEY_CACHED_ROOMS = 'roomreserve_cached_rooms';
export const KEY_CACHED_BOOKINGS = 'roomreserve_cached_bookings';

/**
 * ดึงข้อมูลห้องจาก Local Cache เพื่อให้หน้าเว็บแสดงผลได้ทันที
 */
export function getCachedRooms(): Room[] {
  try {
    const raw = localStorage.getItem(KEY_CACHED_ROOMS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [];
}

/**
 * บันทึกข้อมูลห้องลง Local Cache
 */
export function setCachedRooms(rooms: Room[]): void {
  try {
    localStorage.setItem(KEY_CACHED_ROOMS, JSON.stringify(rooms));
  } catch {}
}

/**
 * ดึงข้อมูลการจองจาก Local Cache
 */
export function getCachedBookings(): Booking[] {
  try {
    const raw = localStorage.getItem(KEY_CACHED_BOOKINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

/**
 * บันทึกข้อมูลการจองลง Local Cache
 */
export function setCachedBookings(bookings: Booking[]): void {
  try {
    localStorage.setItem(KEY_CACHED_BOOKINGS, JSON.stringify(bookings));
  } catch {}
}

/**
 * ดึง Base URL ของ Server REST API จาก LocalStorage หรือ Environment Variable (VITE_API_BASE_URL)
 */
export function getApiBaseUrl(): string {
  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY_API_URL);
    if (stored && stored.trim()) {
      return stored.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }

  const envApi = (import.meta as any).env?.VITE_API_BASE_URL;
  if (typeof envApi === 'string' && envApi.trim()) {
    return envApi.trim().replace(/\/+$/, '');
  }

  return '';
}

/**
 * บันทึก Base URL ของ Server REST API
 */
export function setApiBaseUrl(url: string): void {
  try {
    if (url && url.trim()) {
      localStorage.setItem(LOCAL_STORAGE_KEY_API_URL, url.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem(LOCAL_STORAGE_KEY_API_URL);
    }
  } catch {
    // ignore
  }
}

/**
 * ทดสอบการเชื่อมต่อ Server REST API (/health)
 */
export async function testServerConnection(urlOverride?: string): Promise<{
  ok: boolean;
  status: 'online' | 'offline';
  statusCode?: number;
  message: string;
  data?: any;
  latencyMs?: number;
}> {
  const baseUrl = (urlOverride ?? getApiBaseUrl()).trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return {
      ok: false,
      status: 'offline',
      message: 'ยังไม่ได้ระบุ Server API URL (เช่น https://api.your-server.com/api หรือ /api)',
    };
  }

  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const latencyMs = Date.now() - startTime;
    let json: any = null;
    try {
      json = await res.json();
    } catch {}

    return {
      ok: res.ok,
      status: res.ok ? 'online' : 'offline',
      statusCode: res.status,
      message: json?.message || (res.ok ? 'เชื่อมต่อ Server API สำเร็จ' : `HTTP ${res.status}`),
      data: json,
      latencyMs,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 'offline',
      message: err?.name === 'AbortError'
        ? 'การเชื่อมต่อหมดเวลา (Timeout 8s)'
        : `ไม่สามารถเชื่อมต่อได้: ${err?.message || 'Network Error'}`,
    };
  }
}

/**
 * แปลงข้อมูลห้องจาก Server ให้อยู่ในฟอร์แมต Room ที่ถูกต้องสมบูรณ์
 */
export function normalizeRoomRecord(raw: any, index = 0): Room {
  if (!raw || typeof raw !== 'object') {
    return {
      id: `room-${index + 1}`,
      name: `ห้องประชุม ${index + 1}`,
      location: 'อาคารสำนักงาน',
      status: 'available',
      amenities: [],
      image: '',
      description: '',
    };
  }

  const id = String(
    raw.id || raw.ID || raw.Id || raw.code || `room-${index + 1}`
  ).trim();

  const name = String(
    raw.name || raw.Name || raw.roomName || raw.RoomName || `ห้องประชุม ${index + 1}`
  ).trim();

  const location = String(
    raw.location || raw.Location || ''
  ).trim();

  let status: 'available' | 'occupied' | 'maintenance' = 'available';
  const rawStatus = String(raw.status || raw.Status || '').toLowerCase();
  if (rawStatus === 'maintenance' || rawStatus.includes('ปรับปรุง') || rawStatus.includes('ซ่อม')) {
    status = 'maintenance';
  } else if (rawStatus === 'occupied' || rawStatus.includes('ใช้งาน') || rawStatus.includes('ไม่ว่าง')) {
    status = 'occupied';
  }

  let amenities: string[] = [];
  const rawAmenities = raw.amenities || raw.Amenities;
  if (Array.isArray(rawAmenities)) {
    amenities = rawAmenities.map((s) => String(s).trim()).filter(Boolean);
  } else if (typeof rawAmenities === 'string' && rawAmenities.trim()) {
    try {
      if (rawAmenities.trim().startsWith('[')) {
        const parsed = JSON.parse(rawAmenities);
        if (Array.isArray(parsed)) amenities = parsed.map((s) => String(s).trim()).filter(Boolean);
      } else {
        amenities = rawAmenities.split(',').map((s) => s.trim()).filter(Boolean);
      }
    } catch {
      amenities = rawAmenities.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }

  const image = String(
    raw.image || raw.Image || raw.imageUrl || raw.photo || ''
  ).trim();

  const description = String(
    raw.description || raw.Description || raw.desc || ''
  ).trim();

  let capacity: number | undefined = undefined;
  const rawCapacity = raw.capacity || raw.Capacity;
  if (rawCapacity) {
    const num = parseInt(String(rawCapacity).replace(/\D/g, ''), 10);
    if (!isNaN(num) && num > 0) capacity = num;
  }

  return {
    id,
    name,
    location,
    status,
    amenities,
    image,
    description,
    capacity,
  };
}

/**
 * ดึงข้อมูลห้องประชุมทั้งหมดจาก Server REST API
 */
export async function fetchRooms(): Promise<Room[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return getCachedRooms();
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${baseUrl}/rooms`, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      const rawList: any[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.rooms)
          ? data.rooms
          : Array.isArray(data?.data)
            ? data.data
            : [];
      const normalized = rawList.map((r, i) => normalizeRoomRecord(r, i));
      setCachedRooms(normalized);
      return normalized;
    }
  } catch (err) {
    console.warn('Server Rooms API error:', err);
  }

  return getCachedRooms();
}

/**
 * ปรับปรุงสตริงเวลาให้เป็นรูปแบบมาตรฐาน "HH:MM AM/PM"
 */
export function normalizeTimeString(timeStr?: string | null): string {
  if (!timeStr) return '';
  const str = String(timeStr).trim();
  if (!str) return '';

  const ampmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    const h = ampmMatch[1].padStart(2, '0');
    const m = ampmMatch[2];
    const period = ampmMatch[3].toUpperCase();
    return `${h}:${m} ${period}`;
  }

  const match = str.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);
  if (match) {
    let hours = parseInt(match[1], 10);
    const mins = match[2];

    const isPM = /pm/i.test(str);
    const isAM = /am/i.test(str);

    if (isPM && hours !== 12) hours += 12;
    if (isAM && hours === 12) hours = 0;

    const period = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours % 12 === 0 ? 12 : hours % 12;
    const hStr = String(hours12).padStart(2, '0');
    return `${hStr}:${mins} ${period}`;
  }

  return str;
}

/**
 * ปรับปรุงสตริงวันที่ให้เรียบร้อย
 */
export function normalizeDateString(dateStr?: string | null): string {
  if (!dateStr) return '';
  const str = String(dateStr).trim();
  if (!str) return '';

  if (str.includes('GMT')) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }

  return str;
}

/**
 * ตรวจสอบว่าวันที่ของการจองเป็นวันที่ผ่านมาแล้วหรือไม่
 */
export function isBookingInPast(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  const raw = String(dateStr).trim();
  if (!raw) return false;

  if (/tomorrow/i.test(raw)) return false;
  if (/today/i.test(raw)) return false;

  let checkDate = raw;
  if (raw.includes(' – ')) {
    const parts = raw.split(' – ');
    checkDate = parts[parts.length - 1].replace(/\(.*?\)/g, '').trim();
  } else if (raw.includes(' - ')) {
    const parts = raw.split(' - ');
    checkDate = parts[parts.length - 1].replace(/\(.*?\)/g, '').trim();
  }

  const d = new Date(checkDate);
  if (!isNaN(d.getTime())) {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const targetMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return targetMidnight < todayMidnight;
  }

  const isoMatch = raw.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (isoMatch) {
    const now = new Date();
    const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return isoMatch[0] < todayISO;
  }

  return false;
}

/**
 * แปลงสตริงเวลาเป็นจำนวนนาทีจากเที่ยงคืน (0 - 1439)
 */
export function parseTimeToMinutes(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const str = String(timeStr).trim();
  if (!str) return 0;

  const ampmMatch = str.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])/);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const m = parseInt(ampmMatch[2], 10);
    const period = ampmMatch[3].toUpperCase();
    if (period === 'PM' && h !== 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return (h * 60 + m) % (24 * 60);
  }

  const isoMatch = str.match(/T(\d{2}):(\d{2})/);
  if (isoMatch) {
    const h = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    return (h * 60 + m) % (24 * 60);
  }

  const standard24Match = str.match(/(\d{1,2}):(\d{2})/);
  if (standard24Match) {
    const h = parseInt(standard24Match[1], 10);
    const m = parseInt(standard24Match[2], 10);
    return (h * 60 + m) % (24 * 60);
  }

  return 0;
}

/**
 * คืนค่าสตริงวันเวลาปัจจุบันในรูปแบบที่เก็บในฐานข้อมูล (YYYY-MM-DD HH:mm:ss)
 */
export function getCurrentSubmissionTimestamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${h}:${min}:${s}`;
}

/**
 * จัดรูปแบบวันเวลาที่กดทำรายการให้อ่านง่ายในรูปแบบภาษาไทย
 * เช่น "17 พ.ย. 2569 เวลา 11:29 น."
 */
export function formatCreatedAtThai(
  createdAtStr?: string | null,
  fallbackDate?: string | null,
  fallbackTime?: string | null
): string {
  const thaiMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];

  const formatParts = (y: number, mIdx: number, day: number, h: string, min: string) => {
    const yearBe = y > 2400 ? y : y + 543;
    const month = thaiMonths[mIdx] || String(mIdx + 1);
    const hourStr = h ? String(h).padStart(2, '0') : '00';
    const minStr = min ? String(min).padStart(2, '0') : '00';
    return `${day} ${month} ${yearBe} เวลา ${hourStr}:${minStr} น.`;
  };

  const raw = String(createdAtStr || '').trim();
  const isInvalidTimestamp = !raw || /just\s*now/i.test(raw) || /เมื่อสักครู่/i.test(raw) || /ไม่ระบุ/i.test(raw);

  if (!isInvalidTimestamp) {
    const match = raw.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (match) {
      const y = parseInt(match[1], 10);
      const mIdx = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      const h = match[4] || '00';
      const min = match[5] || '00';
      return formatParts(y, mIdx, day, h, min);
    }

    try {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        return formatParts(
          d.getFullYear(),
          d.getMonth(),
          d.getDate(),
          String(d.getHours()),
          String(d.getMinutes())
        );
      }
    } catch {}
  }

  if (fallbackDate || fallbackTime) {
    const fTime = fallbackTime ? normalizeTimeString(fallbackTime).replace(/\s*น\.?$/i, '').trim() : '';
    const fDate = fallbackDate ? normalizeDateString(fallbackDate).trim() : '';

    let timeH = '00';
    let timeMin = '00';
    if (fTime) {
      const minutes = parseTimeToMinutes(fTime);
      timeH = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
      timeMin = String(minutes % 60).padStart(2, '0');
    }

    const dateMatch = fDate.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (dateMatch) {
      const y = parseInt(dateMatch[1], 10);
      const mIdx = parseInt(dateMatch[2], 10) - 1;
      const day = parseInt(dateMatch[3], 10);
      return formatParts(y, mIdx, day, timeH, timeMin);
    }

    const parsedD = new Date(fDate);
    if (!isNaN(parsedD.getTime())) {
      return formatParts(
        parsedD.getFullYear(),
        parsedD.getMonth(),
        parsedD.getDate(),
        timeH,
        timeMin
      );
    }

    if (fDate && fTime) {
      return `${fDate} เวลา ${timeH}:${timeMin} น.`;
    }
    if (fDate) return fDate;
    if (fTime) return `เวลา ${timeH}:${timeMin} น.`;
  }

  const now = new Date();
  return formatParts(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    String(now.getHours()),
    String(now.getMinutes())
  );
}

/**
 * แปลงสตริงวันที่ของการจองเป็น timestamp เพื่อการจัดเรียงลำดับ (Sorting)
 */
export function parseBookingDateToTimestamp(dateStr?: string | null): number {
  if (!dateStr) return 0;
  const raw = String(dateStr).trim();
  if (!raw) return 0;

  const isoMatch = raw.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10) - 1;
    const d = parseInt(isoMatch[3], 10);
    return new Date(y, m, d).getTime();
  }

  let cleanDate = raw;
  if (cleanDate.includes(' – ')) {
    cleanDate = cleanDate.split(' – ')[0].replace(/\(.*?\)/g, '').trim();
  } else if (cleanDate.includes(' - ')) {
    cleanDate = cleanDate.split(' - ')[0].replace(/\(.*?\)/g, '').trim();
  }

  const parsed = new Date(cleanDate);
  if (!isNaN(parsed.getTime())) {
    return parsed.getTime();
  }

  const now = new Date();
  if (/today/i.test(raw)) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }
  if (/tomorrow/i.test(raw)) {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate()).getTime();
  }

  return 0;
}

/**
 * สกัดแยก วัน เดือน ปี (เป็นตัวเลข) ออกจากสตริงวันที่ของการจอง
 */
export function extractBookingDateParts(dateStr?: string | null): { year: number; month: number; day: number } | null {
  if (!dateStr) return null;
  const raw = String(dateStr).trim();
  if (!raw) return null;

  const isoMatch = raw.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    return {
      year: parseInt(isoMatch[1], 10),
      month: parseInt(isoMatch[2], 10),
      day: parseInt(isoMatch[3], 10),
    };
  }

  const now = new Date();
  if (/today/i.test(raw)) {
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
    };
  }
  if (/tomorrow/i.test(raw)) {
    const tm = new Date(now);
    tm.setDate(tm.getDate() + 1);
    return {
      year: tm.getFullYear(),
      month: tm.getMonth() + 1,
      day: tm.getDate(),
    };
  }

  const ts = parseBookingDateToTimestamp(raw);
  if (ts > 0) {
    const d = new Date(ts);
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
    };
  }

  return null;
}

export function normalizeBookingRecord(b: any): Booking {
  const extractedTag = b.notes ? b.notes.match(/^\[(.*?)\]/)?.[1] : '';
  let title = (b.meetingTitle || extractedTag || `${b.roomName || 'ห้องประชุม'}`)
    .replace(/\s*Reservation\b/gi, '')
    .trim();
  const genericTitles = [
    'หัวข้อการประชุม',
    'ชื่อหัวข้อการประชุม',
    'การจองห้องประชุม',
    'การจองห้อง',
    'reservation',
    'meeting title',
    'general meeting'
  ];
  if (!title || genericTitles.includes(title.toLowerCase())) {
    title = `${b.roomName || 'ห้องประชุม'}`;
  }

  const parseStringArray = (val: any): string[] => {
    if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
    if (typeof val === 'string' && val.trim()) {
      try {
        if (val.trim().startsWith('[')) {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim()).filter(Boolean);
        }
      } catch {}
      return val.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  };

  return {
    ...b,
    addOns: parseStringArray(b.addOns),
    attendeeEmails: parseStringArray(b.attendeeEmails),
    meetingTitle: title,
    date: normalizeDateString(b.date),
    startTime: normalizeTimeString(b.startTime),
    endTime: normalizeTimeString(b.endTime),
    createdAt: (b.createdAt && !/just\s*now/i.test(String(b.createdAt)) && !/เมื่อสักครู่/i.test(String(b.createdAt)))
      ? String(b.createdAt).trim()
      : '',
  };
}

/**
 * ดึงข้อมูลรายการจองทั้งหมดจาก Server REST API
 */
export async function fetchBookings(): Promise<Booking[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return getCachedBookings();
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${baseUrl}/bookings`, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      const rawList: any[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.bookings)
          ? data.bookings
          : Array.isArray(data?.data)
            ? data.data
            : [];
      const normalized = rawList.map(normalizeBookingRecord);
      setCachedBookings(normalized);
      return normalized;
    }
  } catch (err) {
    console.warn('Server Bookings API error:', err);
  }

  return getCachedBookings();
}

/**
 * บันทึกการจองใหม่ไปยัง Server REST API
 */
export async function saveBooking(newBooking: Booking): Promise<Booking> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return newBooking;
  }

  try {
    const res = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(newBooking),
    });

    if (res.ok) {
      const data = await res.json();
      return normalizeBookingRecord(data?.booking || data?.data || data || newBooking);
    }
  } catch (err) {
    console.warn('Save booking to Server API failed:', err);
  }

  return newBooking;
}

/**
 * อัปเดตสถานะการจองบน Server REST API
 */
export async function updateBookingStatus(
  bookingId: string,
  status: 'confirmed' | 'cancelled' | 'pending'
): Promise<boolean> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return true;

  try {
    const res = await fetch(`${baseUrl}/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = await res.json();
      return data?.success !== false;
    }
  } catch (err) {
    console.warn('Update booking status on Server API failed:', err);
  }

  return false;
}

/**
 * ลบการจองบน Server REST API
 */
export async function deleteBooking(bookingId: string): Promise<boolean> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return true;

  try {
    const res = await fetch(`${baseUrl}/bookings/${encodeURIComponent(bookingId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = await res.json();
      return data?.success !== false;
    }
  } catch (err) {
    console.warn('Delete booking on Server API failed:', err);
  }

  return false;
}

/**
 * บันทึกห้องประชุมใหม่ไปยัง Server REST API
 */
export async function saveRoom(newRoom: Room): Promise<Room> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return newRoom;

  try {
    const res = await fetch(`${baseUrl}/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(newRoom),
    });
    if (res.ok) {
      const data = await res.json();
      return normalizeRoomRecord(data?.room || data?.data || data || newRoom);
    }
  } catch (err) {
    console.warn('Save room to Server API failed:', err);
  }

  return newRoom;
}

/**
 * อัปเดตรายละเอียดห้องประชุมบน Server REST API
 */
export async function updateRoom(
  updatedRoom: Room
): Promise<{ success: boolean; room: Room; error?: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { success: true, room: updatedRoom };

  try {
    const res = await fetch(`${baseUrl}/rooms/${encodeURIComponent(updatedRoom.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatedRoom),
    });
    if (res.ok) {
      const data = await res.json();
      return {
        success: data?.success !== false,
        room: normalizeRoomRecord(data?.room || data?.data || updatedRoom),
      };
    }
    return {
      success: false,
      room: updatedRoom,
      error: `HTTP ${res.status}`,
    };
  } catch (err: any) {
    return {
      success: false,
      room: updatedRoom,
      error: err?.message || 'เชื่อมต่อ Server API ไม่สำเร็จ',
    };
  }
}

/**
 * ลบสถานที่ / ห้องประชุมบน Server REST API
 */
export async function deleteRoom(
  roomId: string
): Promise<{ success: boolean; error?: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { success: true };

  try {
    const res = await fetch(`${baseUrl}/rooms/${encodeURIComponent(roomId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = await res.json();
      return { success: data?.success !== false };
    }
    return {
      success: false,
      error: `HTTP ${res.status}`,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'เชื่อมต่อ Server API ไม่สำเร็จ',
    };
  }
}
