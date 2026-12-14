import { Room, Booking } from '../types';

export const LOCAL_STORAGE_KEY_URL = 'roomreserve_google_script_url';
export const KEY_CACHED_ROOMS = 'roomreserve_cached_rooms';
export const KEY_CACHED_BOOKINGS = 'roomreserve_cached_bookings';

/**
 * ดึงข้อมูลห้องจาก Local Cache เพื่อให้หน้าเว็บแสดงผลได้ทันทีใน 0 วินาที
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


export const getRelativeDateISO = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const DEFAULT_FALLBACK_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzELLBNstSrHwinwWDxw7I7oqEWgIjbKk5WUdh5A2U39pvH4eQvU-JSHWrA3UxQidpC/exec';

/**
 * ดึง URL ของ Google Apps Script Web App จาก LocalStorage หรือ Environment Variable
 */
export function getGoogleScriptUrl(): string {
  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY_URL);
    if (stored && stored.trim()) {
      return stored.trim();
    }
  } catch {
    // ignore
  }

  // fallback to env
  const envUrl = (import.meta as any).env?.VITE_GOOGLE_SCRIPT_URL;
  if (typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim();
  }

  return DEFAULT_FALLBACK_SCRIPT_URL;
}

/**
 * บันทึก URL ของ Google Apps Script Web App
 */
export function setGoogleScriptUrl(url: string): void {
  try {
    if (url && url.trim()) {
      localStorage.setItem(LOCAL_STORAGE_KEY_URL, url.trim());
    } else {
      localStorage.removeItem(LOCAL_STORAGE_KEY_URL);
    }
  } catch {
    // ignore
  }
}

/**
 * ตรวจสอบว่ามีการตั้งค่า Google Script URL หรือยัง
 */
export function isGoogleScriptConfigured(): boolean {
  return Boolean(getGoogleScriptUrl());
}

/**
 * ทดสอบการเชื่อมต่อ Google Sheets Web App
 */
export async function testGoogleSheetsConnection(urlOverride?: string): Promise<{
  ok: boolean;
  status: 'online' | 'offline';
  statusCode?: number;
  message: string;
  data?: any;
  latencyMs?: number;
}> {
  const url = (urlOverride ?? getGoogleScriptUrl()).trim();
  if (!url) {
    return {
      ok: false,
      status: 'offline',
      message: 'ยังไม่ได้ระบุ Google Apps Script Web App URL',
    };
  }

  const startTime = Date.now();
  try {
    const separator = url.includes('?') ? '&' : '?';
    const pingUrl = `${url}${separator}action=ping&_t=${Date.now()}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(pingUrl, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const latencyMs = Date.now() - startTime;
    const json = await res.json();

    return {
      ok: res.ok,
      status: res.ok ? 'online' : 'offline',
      statusCode: res.status,
      message: json?.message || 'เชื่อมต่อ Google Sheets สำเร็จ',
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
 * แปลงข้อมูลห้องจาก Google Sheets ให้อยู่ในฟอร์แมต Room ที่ถูกต้องสมบูรณ์
 * รองรับทั้งหัวตารางภาษาอังกฤษ ตัวพิมพ์ใหญ่/เล็ก และภาษาไทย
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

  // 1. ID
  const id = String(
    raw.id || raw.ID || raw.Id || raw.code || raw['รหัส'] || raw['รหัสห้อง'] || `room-${index + 1}`
  ).trim();

  // 2. Name
  const name = String(
    raw.name || raw.Name || raw.roomName || raw.RoomName || raw['ชื่อ'] || raw['ชื่อห้อง'] || raw['ชื่อห้องประชุม'] || `ห้องประชุม ${index + 1}`
  ).trim();

  // 3. Location
  const location = String(
    raw.location || raw.Location || raw['สถานที่'] || raw['ชั้น'] || raw['สถานที่ตั้ง'] || ''
  ).trim();

  // 4. Status
  let status: 'available' | 'occupied' | 'maintenance' = 'available';
  const rawStatus = String(raw.status || raw.Status || raw['สถานะ'] || '').toLowerCase();
  if (rawStatus === 'maintenance' || rawStatus.includes('ปรับปรุง') || rawStatus.includes('ซ่อม')) {
    status = 'maintenance';
  } else if (rawStatus === 'occupied' || rawStatus.includes('ใช้งาน') || rawStatus.includes('ไม่ว่าง')) {
    status = 'occupied';
  }

  // 5. Amenities
  let amenities: string[] = [];
  const rawAmenities = raw.amenities || raw.Amenities || raw['อุปกรณ์'] || raw['สิ่งอำนวยความสะดวก'];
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

  // 6. Image (รูปภาพจริงจาก Google Sheets หากไม่มีให้เป็นสตริงว่าง ไม่ใช้รูป Mock)
  const image = String(
    raw.image || raw.Image || raw.imageUrl || raw.photo || raw['รูปภาพ'] || raw['รูป'] || ''
  ).trim();

  // 7. Description
  const description = String(
    raw.description || raw.Description || raw.desc || raw['รายละเอียด'] || raw['คำอธิบาย'] || ''
  ).trim();

  // 8. Capacity
  let capacity: number | undefined = undefined;
  const rawCapacity = raw.capacity || raw.Capacity || raw['ความจุ'] || raw['ที่นั่ง'];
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
 * ดึงข้อมูลห้องประชุมทั้งหมดจาก Google Sheets (พร้อม Timeout 20s และ Auto-Retry)
 */
export async function fetchRoomsFromSheet(): Promise<Room[]> {
  const url = getGoogleScriptUrl();
  if (!url) {
    return getCachedRooms();
  }

  // รองรับ Cold Start ของ Google Apps Script: พยายามเรียกสูงสุด 2 ครั้ง ด้วย Timeout 20 วินาที
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const separator = url.includes('?') ? '&' : '?';
      const targetUrl = `${url}${separator}action=getRooms&_t=${Date.now()}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch(targetUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        let rawList: any[] = [];
        if (Array.isArray(data)) {
          rawList = data;
        } else if (data && Array.isArray(data.rooms)) {
          rawList = data.rooms;
        }

        const normalized = rawList.map((r, i) => normalizeRoomRecord(r, i));
        if (normalized.length > 0) {
          try {
            localStorage.setItem(KEY_CACHED_ROOMS, JSON.stringify(normalized));
          } catch {}
        }
        return normalized;
      }
    } catch (err: any) {
      console.warn(`Google Sheets Rooms API error (attempt ${attempt}/2):`, err);
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
  }

  // หากรอบนี้ติดต่อไม่ได้ ให้ใช้ข้อมูลจาก Cache เดิมเพื่อไม่ให้หน้าเว็บว่างเปล่า
  return getCachedRooms();
}

/**
 * ปรับปรุงสตริงเวลาจาก Google Sheets ให้เป็นรูปแบบมาตรฐาน "HH:MM AM/PM"
 * แก้ไขปัญหา Google Sheets ส่งค่า Date ของปี 1899 เช่น "Sat Dec 30 1899 09:00:00 GMT+0642 (เวลาอินโดจีน)"
 */
export function normalizeTimeString(timeStr?: string | null): string {
  if (!timeStr) return '';
  const str = String(timeStr).trim();
  if (!str) return '';

  // 1. หากเป็นรูปแบบ "09:00 AM" หรือ "9:00 AM" อยู่แล้ว ให้จัดรูปให้เรียบร้อย
  const ampmMatch = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])$/);
  if (ampmMatch) {
    const h = ampmMatch[1].padStart(2, '0');
    const m = ampmMatch[2];
    const period = ampmMatch[3].toUpperCase();
    return `${h}:${m} ${period}`;
  }

  // 2. ดึงชั่วโมงและนาทีจากสตริงยาว (เช่น 1899 Date object หรือ 24-hr format "09:00", "14:30:00")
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
 * ปรับปรุงสตริงวันที่จาก Google Sheets ให้เรียบร้อย
 */
export function normalizeDateString(dateStr?: string | null): string {
  if (!dateStr) return '';
  const str = String(dateStr).trim();
  if (!str) return '';

  // หากเป็นสตริง Date ยาวจาก Google Sheets เช่น "Wed Nov 04 2026 00:00:00 GMT+0700..."
  if (str.includes('GMT') || str.includes('Indochina') || str.includes('อินโดจีน')) {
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
 * Robust parser: แปลงสตริงเวลาเป็นจำนวนนาทีจากเที่ยงคืน (0 - 1439)
 */
export function parseTimeToMinutes(timeStr?: string | null): number {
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

  // Case 2: Full Date string จาก Google Sheets 1899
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

  // Case 4: 24-hour time "HH:MM" หรือ "HH:MM:SS" (เช่น "14:30", "09:00")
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
 * จะไม่แสดงคำว่า "เมื่อสักครู่" แต่จะแสดงตามเวลาจริงที่จองเข้ามา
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

  // ตรวจสอบว่า createdAtStr เป็นสตริงวันที่/เวลาที่ถูกต้องหรือไม่ (ไม่เอาคำว่า "Just now", "เมื่อสักครู่", หรือ "ไม่ระบุ")
  const isInvalidTimestamp = !raw || /just\s*now/i.test(raw) || /เมื่อสักครู่/i.test(raw) || /ไม่ระบุ/i.test(raw);

  if (!isInvalidTimestamp) {
    // 1. Regex รูปแบบ 'YYYY-MM-DD HH:mm:ss' หรือ ISO 'YYYY-MM-DDTHH:mm:ss'
    const match = raw.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (match) {
      const y = parseInt(match[1], 10);
      const mIdx = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      const h = match[4] || '00';
      const min = match[5] || '00';
      return formatParts(y, mIdx, day, h, min);
    }

    // 2. Native Date parse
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

  // กรณีที่ createdAtStr เป็น 'Just now' หรือว่าง ให้ใช้เวลาของรายการจริงที่จองเข้ามา (fallbackDate, fallbackTime)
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

    // ถ้ามี Date ในรูปแบบ YYYY-MM-DD
    const dateMatch = fDate.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (dateMatch) {
      const y = parseInt(dateMatch[1], 10);
      const mIdx = parseInt(dateMatch[2], 10) - 1;
      const day = parseInt(dateMatch[3], 10);
      return formatParts(y, mIdx, day, timeH, timeMin);
    }

    // ถ้า fDate มีชื่อเดือนหรือตัวเลข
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

  // Fallback กรณีไม่มีข้อมูลใดๆ เลย ให้ใช้วันที่ปัจจุบัน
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

  // 1. ISO format: "YYYY-MM-DD"
  const isoMatch = raw.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10) - 1;
    const d = parseInt(isoMatch[3], 10);
    return new Date(y, m, d).getTime();
  }

  // 2. Range or Parentheses (ใช้วันเริ่มต้น)
  let cleanDate = raw;
  if (cleanDate.includes(' – ')) {
    cleanDate = cleanDate.split(' – ')[0].replace(/\(.*?\)/g, '').trim();
  } else if (cleanDate.includes(' - ')) {
    cleanDate = cleanDate.split(' - ')[0].replace(/\(.*?\)/g, '').trim();
  }

  // 3. Native parse
  const parsed = new Date(cleanDate);
  if (!isNaN(parsed.getTime())) {
    return parsed.getTime();
  }

  // 4. Keywords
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
 * เพื่อใช้สำหรับตัวกรองแบบ Dropdown วัน / เดือน / ปี
 */
export function extractBookingDateParts(dateStr?: string | null): { year: number; month: number; day: number } | null {
  if (!dateStr) return null;
  const raw = String(dateStr).trim();
  if (!raw) return null;

  // 1. ตรวจสอบ ISO format: YYYY-MM-DD
  const isoMatch = raw.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    return {
      year: parseInt(isoMatch[1], 10),
      month: parseInt(isoMatch[2], 10),
      day: parseInt(isoMatch[3], 10),
    };
  }

  // 2. ตรวจสอบคำพิเศษ "Today" / "Tomorrow"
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

  // 3. ตรวจสอบจาก Timestamp หรือ Date parse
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

/**
 * ตรวจสอบว่ารายการจองตรงกับวันที่ที่ระบุ (รูปแบบ ISO 'YYYY-MM-DD') หรือไม่
 */
export function isBookingOnDateISO(b: Booking, targetISO: string): boolean {
  if (!b || !b.date || !targetISO) return false;
  const raw = String(b.date).trim();
  if (!raw) return false;

  // 1. Direct match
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

      // Special Today / Tomorrow
      const now = new Date();
      const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      if (targetISO === todayISO && /today/i.test(raw)) return true;

      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowISO = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
      if (targetISO === tomorrowISO && /tomorrow/i.test(raw)) return true;

      // Range format "YYYY-MM-DD - YYYY-MM-DD"
      if (raw.includes(' - ') || raw.includes(' – ')) {
        const rangeParts = raw.includes(' – ') ? raw.split(' – ') : raw.split(' - ');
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
  return {
    ...b,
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
 * ดึงข้อมูลรายการจองทั้งหมดจาก Google Sheets (พร้อม Timeout 20s และ Auto-Retry)
 */
export async function fetchBookingsFromSheet(): Promise<Booking[]> {
  const url = getGoogleScriptUrl();
  if (!url) {
    return getCachedBookings();
  }

  // พยายามเรียกสูงสุด 2 ครั้ง ด้วย Timeout 20 วินาที
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const separator = url.includes('?') ? '&' : '?';
      const targetUrl = `${url}${separator}action=getBookings&_t=${Date.now()}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch(targetUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        let rawList: any[] = [];
        if (Array.isArray(data)) {
          rawList = data;
        } else if (data && Array.isArray(data.rooms)) {
          rawList = data.rooms;
        } else if (data && Array.isArray(data.bookings)) {
          rawList = data.bookings;
        }

        const normalized = rawList.map(normalizeBookingRecord);
        try {
          localStorage.setItem(KEY_CACHED_BOOKINGS, JSON.stringify(normalized));
        } catch {}
        return normalized;
      }
    } catch (err: any) {
      console.warn(`Google Sheets Bookings API error (attempt ${attempt}/2):`, err);
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
  }

  return getCachedBookings();
}

/**
 * บันทึกการจองใหม่ลง Google Sheets
 */
export async function saveBookingToSheet(newBooking: Booking): Promise<Booking> {
  const url = getGoogleScriptUrl();
  if (!url) {
    // ไม่มี URL คืนค่าเดิมเพื่อจัดเก็บใน Local State
    return newBooking;
  }

  const payload = {
    action: 'createBooking',
    booking: newBooking,
  };

  try {
    // ใช้ Content-Type text/plain เพื่อป้องกัน CORS Preflight OPTIONS ในเบราว์เซอร์
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.booking) {
        return data.booking;
      }
    }
  } catch (err) {
    console.warn('Save booking to Google Sheets failed:', err);
  }

  return newBooking;
}

/**
 * อัปเดตสถานะการจองใน Google Sheets
 */
export async function updateBookingStatusInSheet(
  bookingId: string,
  status: 'confirmed' | 'cancelled' | 'pending'
): Promise<boolean> {
  const url = getGoogleScriptUrl();
  if (!url) return true;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'updateBookingStatus',
        id: bookingId,
        status: status,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      return Boolean(data?.success);
    }
  } catch (err) {
    console.warn('Update booking status in Google Sheets failed:', err);
  }

  return false;
}

/**
 * ลบการจองใน Google Sheets
 */
export async function deleteBookingFromSheet(bookingId: string): Promise<boolean> {
  const url = getGoogleScriptUrl();
  if (!url) return true;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'deleteBooking',
        id: bookingId,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      return Boolean(data?.success);
    }
  } catch (err) {
    console.warn('Delete booking from Google Sheets failed:', err);
  }

  return false;
}

/**
 * บันทึกห้องประชุมใหม่ลง Google Sheets
 */
export async function saveRoomToSheet(newRoom: Room): Promise<Room> {
  const url = getGoogleScriptUrl();
  if (!url) return newRoom;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'createRoom',
        room: newRoom,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.room) {
        return data.room;
      }
    }
  } catch (err) {
    console.warn('Save room to Google Sheets failed:', err);
  }

  return newRoom;
}

/**
 * อัปเดตรายละเอียดห้องประชุมใน Google Sheets
 */
export async function updateRoomInSheet(
  updatedRoom: Room
): Promise<{ success: boolean; room: Room; error?: string }> {
  const url = getGoogleScriptUrl();
  if (!url) return { success: true, room: updatedRoom };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'updateRoom',
        room: updatedRoom,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success) {
        return { success: true, room: data.room || updatedRoom };
      }
      return {
        success: false,
        room: updatedRoom,
        error: data?.error || 'Google Apps Script ยังไม่รองรับคำสั่ง updateRoom',
      };
    }
  } catch (err: any) {
    console.warn('Update room in Google Sheets failed:', err);
    return {
      success: false,
      room: updatedRoom,
      error: err?.message || 'เชื่อมต่อ Google Sheets ไม่สำเร็จ',
    };
  }

  return {
    success: false,
    room: updatedRoom,
    error: 'ไม่สามารถอัปเดตข้อมูลไปยัง Google Sheets ได้',
  };
}

/**
 * ลบสถานที่ / ห้องประชุมใน Google Sheets
 */
export async function deleteRoomFromSheet(
  roomId: string
): Promise<{ success: boolean; error?: string }> {
  const url = getGoogleScriptUrl();
  if (!url) return { success: true };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'deleteRoom',
        id: roomId,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success) {
        return { success: true };
      }
      return {
        success: false,
        error: data?.error || 'Google Apps Script ยังไม่รองรับคำสั่ง deleteRoom',
      };
    }
  } catch (err: any) {
    console.warn('Delete room from Google Sheets failed:', err);
    return {
      success: false,
      error: err?.message || 'เชื่อมต่อ Google Sheets ไม่สำเร็จ',
    };
  }

  return {
    success: false,
    error: 'ไม่สามารถลบข้อมูลใน Google Sheets ได้',
  };
}

export const DEFAULT_SAMPLE_ROOMS: Room[] = [];

export const getMockCompletedBookings = (): Booking[] => [];

export const DEFAULT_INITIAL_BOOKINGS: Booking[] = [];

export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * Conference Room Booking System - Google Apps Script Backend (API)
 * -------------------------------------------------------------
 * 1. วางโค้ดนี้ใน Extensions > Apps Script
 * 2. กดปุ่ม Deploy > Manage deployments > คลิกดินสอ (Edit) > Version: "New version" > Deploy
 * 3. Execute as: "Me" | Who has access: "Anyone"
 * 4. คัดลอก Web App URL ไปใส่ในหน้า Admin
 */

const SHEET_NAMES = { ROOMS: 'Rooms', BOOKINGS: 'Bookings' };
const ROOM_HEADERS = ['id', 'name', 'location', 'status', 'amenities', 'image', 'description'];
const BOOKING_HEADERS = [
  'id', 'roomId', 'roomName', 'roomLocation',
  'prefix', 'organizer', 'meetingTitle', 'meetingPurpose',
  'date', 'startTime', 'endTime', 'duration',
  'addOns', 'notes', 'status', 'createdAt'
];

// =============================================================
// การตั้งค่าอีเมลแจ้งเตือนสำหรับผู้ดูแลระบบ (Admin Email Notification)
// =============================================================
// ระบุอีเมลของแอดมินที่ต้องการรับแจ้งเตือนเมื่อมีการจองห้องใหม่
// หากเว้นว่างไว้ [] ระบบจะส่งหาอีเมลของเจ้าของ Google Account ที่ทำการ Deploy อัตโนมัติ
const ADMIN_NOTIFICATION_EMAILS = [
  // 'admin@yourcompany.com',
];

function findSheet(ss, targetName) {
  if (!ss) return null;
  var sheet = ss.getSheetByName(targetName);
  if (sheet) return sheet;
  
  var allSheets = ss.getSheets();
  var targetLower = String(targetName).trim().toLowerCase();
  
  // 1. ตรวจสอบชื่อแผ่นงานแบบไม่สนใจตัวพิมพ์เล็ก-ใหญ่ และตัดช่องว่าง
  for (var i = 0; i < allSheets.length; i++) {
    if (allSheets[i].getName().trim().toLowerCase() === targetLower) {
      return allSheets[i];
    }
  }
  
  // 2. ค้นหาชื่อชีตที่ใกล้เคียง (รองรับทั้งภาษาไทยและอังกฤษ)
  if (targetLower === 'rooms') {
    for (var j = 0; j < allSheets.length; j++) {
      var n = allSheets[j].getName().trim().toLowerCase();
      if (n === 'room' || n.indexOf('ห้อง') !== -1 || n === 'rooms') {
        return allSheets[j];
      }
    }
  }
  if (targetLower === 'bookings') {
    for (var k = 0; k < allSheets.length; k++) {
      var bName = allSheets[k].getName().trim().toLowerCase();
      if (bName === 'booking' || bName.indexOf('จอง') !== -1 || bName === 'bookings') {
        return allSheets[k];
      }
    }
  }
  return null;
}

function getOrCreateSheet(sheetName, headers, defaultRows) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = findSheet(ss, sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    
    // ตรวจสอบว่า headers มีค่าก่อน appendRow
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
      const headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setBackground('#EA580C').setFontColor('#FFFFFF').setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    
    // ตรวจสอบ defaultRows แต่ละแถวก่อน appendRow
    if (defaultRows && Array.isArray(defaultRows) && defaultRows.length > 0) {
      for (let i = 0; i < defaultRows.length; i++) {
        if (Array.isArray(defaultRows[i]) && defaultRows[i].length > 0) {
          sheet.appendRow(defaultRows[i]);
        }
      }
    }
  }
  return sheet;
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function getRooms() {
  const sheet = getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  if (!data || data.length <= 1) return [];
  
  const rawHeaders = data[0].map(h => String(h).trim().toLowerCase());
  
  // ฟังก์ชันค้นหาตำแหน่ง Index ของแต่ละคอลัมน์ (รองรับภาษาอังกฤษและไทย)
  function findCol(keywords) {
    for (let h = 0; h < rawHeaders.length; h++) {
      const headerStr = rawHeaders[h];
      for (let k = 0; k < keywords.length; k++) {
        if (headerStr === keywords[k] || headerStr.indexOf(keywords[k]) !== -1) {
          return h;
        }
      }
    }
    return -1;
  }

  const idCol = findCol(['id', 'รหัส', 'code']);
  const nameCol = findCol(['name', 'ชื่อ', 'roomname', 'room_name', 'ห้อง']);
  const locationCol = findCol(['location', 'สถานที่', 'ชั้น', 'floor', 'ตึก', 'building']);
  const statusCol = findCol(['status', 'สถานะ']);
  const amenitiesCol = findCol(['amenities', 'อุปกรณ์', 'สิ่งอำนวยความสะดวก', 'facility', 'equipment']);
  const imageCol = findCol(['image', 'รูป', 'photo', 'picture', 'url', 'pic']);
  const descCol = findCol(['description', 'รายละเอียด', 'desc', 'detail', 'info']);
  const capacityCol = findCol(['capacity', 'ความจุ', 'ที่นั่ง', 'seats']);

  const rooms = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length === 0) continue;
    
    // ข้ามแถวที่ว่างเปล่าทุกช่อง
    const hasValue = row.some(cell => String(cell).trim() !== '');
    if (!hasValue) continue;

    const roomId = (idCol !== -1 && row[idCol]) ? String(row[idCol]).trim() : ('room-' + i);
    const roomName = (nameCol !== -1 && row[nameCol]) ? String(row[nameCol]).trim() : (row[1] || row[0] || ('ห้องประชุม ' + i));
    const roomLoc = (locationCol !== -1 && row[locationCol]) ? String(row[locationCol]).trim() : '';
    const roomStatus = (statusCol !== -1 && row[statusCol]) ? String(row[statusCol]).trim().toLowerCase() : 'available';
    const roomImg = (imageCol !== -1 && row[imageCol]) ? String(row[imageCol]).trim() : '';
    const roomDesc = (descCol !== -1 && row[descCol]) ? String(row[descCol]).trim() : '';
    
    let amenities = [];
    const rawAmen = (amenitiesCol !== -1 && row[amenitiesCol]) ? row[amenitiesCol] : '';
    if (typeof rawAmen === 'string' && rawAmen.trim()) {
      try {
        amenities = rawAmen.startsWith('[') ? JSON.parse(rawAmen) : rawAmen.split(',').map(s => s.trim()).filter(Boolean);
      } catch (e) {
        amenities = rawAmen.split(',').map(s => s.trim()).filter(Boolean);
      }
    } else if (Array.isArray(rawAmen)) {
      amenities = rawAmen;
    }

    rooms.push({
      id: roomId,
      name: roomName,
      location: roomLoc,
      status: (roomStatus === 'maintenance' || roomStatus.indexOf('ปรับปรุง') !== -1 || roomStatus.indexOf('ซ่อม') !== -1) ? 'maintenance' : (roomStatus === 'occupied' ? 'occupied' : 'available'),
      amenities: amenities,
      image: roomImg || '',
      description: roomDesc,
      capacity: (capacityCol !== -1 && row[capacityCol]) ? parseInt(row[capacityCol], 10) || undefined : undefined
    });
  }
  return rooms;
}

function getBookings() {
  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  
  // ใช้ getDisplayValues() เพื่อให้อ่าน string วันที่ได้ถูกต้อง
  const data = sheet.getDataRange().getDisplayValues();
  if (data.length <= 1) return [];
  const headers = data[0].map(h => String(h).trim());
  const bookings = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row[0]) continue;
    const b = {};
    for (let h = 0; h < headers.length; h++) b[headers[h]] = row[h];
    let addOns = typeof b.addOns === 'string' ? b.addOns.split(',').map(s => s.trim()).filter(Boolean) : (Array.isArray(b.addOns) ? b.addOns : []);
    bookings.push({
      id: String(b.id || ''),
      roomId: String(b.roomId || ''),
      roomName: String(b.roomName || ''),
      roomLocation: String(b.roomLocation || ''),
      prefix: String(b.prefix || ''),
      organizer: String(b.organizer || ''),
      meetingTitle: String(b.meetingTitle || b.roomName || 'การจองห้องประชุม').replace(/\s*Reservation\b/gi, '').trim(),
      meetingPurpose: String(b.meetingPurpose || ''),
      date: String(b.date || ''),
      startTime: String(b.startTime || ''),
      endTime: String(b.endTime || ''),
      duration: String(b.duration || ''),
      addOns: addOns,
      notes: String(b.notes || ''),
      status: (b.status === 'cancelled' || b.status === 'pending') ? b.status : 'confirmed',
      createdAt: String(b.createdAt || '')
    });
  }
  return bookings.reverse();
}

function createBooking(b) {
  if (!b || typeof b !== 'object') {
    return { success: false, error: 'Invalid booking data' };
  }

  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  const newId = b.id || ('RES-' + Math.floor(10000 + Math.random() * 90000));
  const addOnsStr = Array.isArray(b.addOns) ? b.addOns.join(', ') : String(b.addOns || '');
  const createdAtStr = (b.createdAt && String(b.createdAt).trim() !== '' && !/just\s*now/i.test(String(b.createdAt))) 
    ? String(b.createdAt) 
    : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
  const cleanMeetingTitle = String(b.meetingTitle || b.roomName || 'การจองห้องประชุม').replace(/\s*Reservation\b/gi, '').trim();
  
  const rowData = [
    newId, 
    b.roomId || '', 
    b.roomName || '', 
    b.roomLocation || '', 
    b.prefix || '',
    b.organizer || 'User', 
    cleanMeetingTitle,
    b.meetingPurpose || b.purpose || '',
    b.date || '', 
    b.startTime || '', 
    b.endTime || '', 
    b.duration || '', 
    addOnsStr, 
    b.notes || '',
    b.status || 'pending', 
    createdAtStr
  ];

  if (rowData.length === 0) {
    return { success: false, error: 'Row contents cannot be empty' };
  }

  sheet.appendRow(rowData);

  // ส่งอีเมลแจ้งเตือนผู้ดูแลระบบ (Admin)
  try {
    sendAdminNotification(Object.assign({}, b, {
      meetingTitle: cleanMeetingTitle,
      duration: b.duration || ''
    }), newId, createdAtStr);
  } catch (emailErr) {
    Logger.log('Email notification skipped or error: ' + emailErr);
  }

  return { success: true, booking: Object.assign({}, b, { id: newId, createdAt: createdAtStr }) };
}

function sendAdminNotification(b, bookingId, createdAtStr) {
  var recipients = (ADMIN_NOTIFICATION_EMAILS || []).filter(function(email) {
    return email && String(email).trim() !== '' && String(email).indexOf('@') !== -1;
  });

  // หากไม่ได้ระบุอีเมลไว้ใน ADMIN_NOTIFICATION_EMAILS ให้ส่งหาอีเมลของเจ้าของ Google Account ที่ทำการ Deploy
  if (recipients.length === 0) {
    var ownerEmail = Session.getEffectiveUser().getEmail();
    if (ownerEmail) recipients.push(ownerEmail);
  }

  if (recipients.length === 0) return false;

  var recipientStr = recipients.join(',');
  var roomName = b.roomName || 'ห้องประชุม';
  var dateStr = b.date || '';
  var timeStr = (b.startTime && b.endTime) ? (b.startTime + ' – ' + b.endTime) : (b.startTime || '');
  var subject = '🔔 [คำขอจองห้องใหม่ - รอการอนุมัติ] ' + roomName + ' (' + dateStr + ' ' + timeStr + ')';

  var organizerName = b.organizer || '-';
  if (b.prefix && b.prefix !== '-') {
    organizerName = b.prefix + ' ' + organizerName;
  }

  var title = b.meetingTitle || '-';
  var purpose = b.meetingPurpose || b.purpose || '-';
  var addOns = (Array.isArray(b.addOns) && b.addOns.length > 0) ? b.addOns.join(', ') : (b.addOns || 'ไม่มี');
  var notes = b.notes || 'ไม่มี';

  var html = '<div style="font-family: \'Sarabun\', -apple-system, BlinkMacSystemFont, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px; background-color: #ffffff; color: #1f2937;">'
    + '<div style="background: linear-gradient(135deg, #ea580c, #f97316); padding: 20px; border-radius: 12px; color: #ffffff; text-align: center;">'
    + '<h2 style="margin: 0; font-size: 20px; font-weight: bold; color: #ffffff;">🔔 มีคำขอจองห้องประชุมใหม่ (รอการอนุมัติ)</h2>'
    + '<p style="margin: 6px 0 0 0; font-size: 13px; opacity: 0.95; color: #ffedd5;">รหัสการจอง: <strong>#' + bookingId + '</strong></p>'
    + '</div>'
    + '<div style="padding: 24px 4px 16px 4px;">'
    + '<table style="width: 100%; border-collapse: collapse; font-size: 14px;">'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280; width: 140px;">สถานะ:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: bold; color: #d97706;">⏳ รอผู้ดูแลระบบอนุมัติ (Pending)</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">ห้องประชุม:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: bold; color: #111827;">' + roomName + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">สถานที่/ชั้น:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #374151;">' + (b.roomLocation || '-') + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">วันที่ใช้งาน:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: bold; color: #ea580c;">' + dateStr + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">ช่วงเวลา:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: bold; color: #111827;">' + timeStr + (b.duration ? ' (' + b.duration + ')' : '') + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">ผู้ขอจอง:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: 600; color: #111827;">' + organizerName + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">หัวข้อการประชุม:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + title + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">วัตถุประสงค์:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + purpose + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">อุปกรณ์ที่ขอ:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + addOns + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">คำขอพิเศษ:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + notes + '</td></tr>'
    + '<tr><td style="padding: 10px 0; color: #6b7280;">เวลาที่ทำรายการ:</td><td style="padding: 10px 0; color: #9ca3af; font-size: 12px;">' + createdAtStr + '</td></tr>'
    + '</table>'
    + '</div>'
    + '<div style="margin-top: 12px; padding: 14px; background-color: #fff7ed; border-radius: 10px; border: 1px solid #ffedd5; text-align: center; font-size: 13px; color: #c2410c;">'
    + 'กรุณาเข้าสู่ระบบหน้า Admin เพื่อตรวจสอบและกดอนุมัติการจองนี้'
    + '</div>'
    + '</div>';

  MailApp.sendEmail({
    to: recipientStr,
    subject: subject,
    htmlBody: html
  });
  return true;
}

function testSendEmail() {
  // คำสั่งนี้อยู่นอก try-catch เพื่อบังคับให้ Google Apps Script เด้งหน้าต่างขอสิทธิ์ (Authorize) ให้ทันทีเมื่อกด Run
  var adminEmail = (ADMIN_NOTIFICATION_EMAILS && ADMIN_NOTIFICATION_EMAILS[0]) ? ADMIN_NOTIFICATION_EMAILS[0] : Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(adminEmail, 'ทดสอบสิทธิ์การส่งอีเมล', 'ยืนยันสิทธิ์การส่งอีเมลแจ้งเตือนสำเร็จ');

  sendAdminNotification({
    roomName: 'ห้องประชุมตัวอย่าง (Test Room)',
    roomLocation: 'ชั้น 2 อาคารอำนวยการ',
    date: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    startTime: '09:00 AM',
    endTime: '10:00 AM',
    duration: '60 mins',
    prefix: 'นาย',
    organizer: 'ทดสอบระบบ (Admin)',
    meetingTitle: 'ทดสอบระบบแจ้งเตือนทางอีเมล',
    meetingPurpose: 'ทดสอบระบบ',
    addOns: 'ไมโครโฟนไร้สาย, โปรเจคเตอร์',
    notes: 'นี่คือการทดสอบส่งอีเมลแจ้งเตือนอัตโนมัติ'
  }, 'TEST-001', Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'));
  Logger.log('✅ ส่งอีเมลทดสอบเรียบร้อยแล้ว กรุณาตรวจสอบในกล่องจดหมายของคุณ');
}

function updateBookingStatus(id, newStatus) {
  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h).trim());
  const statusCol = headers.indexOf('status') + 1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(id).trim()) {
      sheet.getRange(i + 1, statusCol).setValue(newStatus);
      return { success: true, id: id, status: newStatus };
    }
  }
  return { success: false, error: 'Not found' };
}

function deleteBooking(id) {
  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(id).trim()) {
      sheet.deleteRow(i + 1);
      return { success: true, id: id };
    }
  }
  return { success: false, error: 'Not found' };
}

function createRoom(r) {
  const sheet = getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  const newId = r.id || ('room-' + Date.now());
  const amenitiesStr = Array.isArray(r.amenities) ? r.amenities.join(', ') : String(r.amenities || '');
  sheet.appendRow([
    newId, 
    r.name || 'ห้องประชุมใหม่', 
    r.location || '', 
    r.status || 'available', 
    amenitiesStr, 
    r.image || '', 
    r.description || ''
  ]);
  return { success: true, room: Object.assign({}, r, { id: newId }) };
}

function updateRoom(r) {
  if (!r || !r.id) {
    return { success: false, error: 'Missing room id' };
  }
  const sheet = getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  if (!data || data.length <= 1) {
    return { success: false, error: 'Rooms sheet is empty' };
  }

  const rawHeaders = data[0].map(h => String(h).trim().toLowerCase());
  function findCol(keywords) {
    for (let h = 0; h < rawHeaders.length; h++) {
      const headerStr = rawHeaders[h];
      for (let k = 0; k < keywords.length; k++) {
        if (headerStr === keywords[k] || headerStr.indexOf(keywords[k]) !== -1) {
          return h;
        }
      }
    }
    return -1;
  }

  const idCol = findCol(['id', 'รหัส', 'code']);
  const nameCol = findCol(['name', 'ชื่อ', 'roomname', 'room_name', 'ห้อง']);
  const locationCol = findCol(['location', 'สถานที่', 'ชั้น', 'floor', 'ตึก', 'building']);
  const statusCol = findCol(['status', 'สถานะ']);
  const amenitiesCol = findCol(['amenities', 'อุปกรณ์', 'สิ่งอำนวยความสะดวก', 'facility', 'equipment']);
  const imageCol = findCol(['image', 'รูป', 'photo', 'picture', 'url', 'pic']);
  const descCol = findCol(['description', 'รายละเอียด', 'desc', 'detail', 'info']);
  let capacityCol = findCol(['capacity', 'ความจุ', 'ที่นั่ง', 'seats']);

  const targetId = String(r.id).trim();
  let targetRowIndex = -1;
  for (let i = 1; i < data.length; i++) {
    const rowId = (idCol !== -1 && data[i][idCol]) ? String(data[i][idCol]).trim() : ('room-' + i);
    if (rowId === targetId) {
      targetRowIndex = i + 1;
      break;
    }
  }

  if (targetRowIndex === -1) {
    return { success: false, error: 'Room not found: ' + targetId };
  }

  if (capacityCol === -1 && r.capacity !== undefined && r.capacity !== null && r.capacity !== '') {
    capacityCol = rawHeaders.length;
    sheet.getRange(1, capacityCol + 1).setValue('capacity');
  }

  const amenitiesStr = Array.isArray(r.amenities) ? r.amenities.join(', ') : String(r.amenities || '');

  if (nameCol !== -1) sheet.getRange(targetRowIndex, nameCol + 1).setValue(r.name || '');
  if (locationCol !== -1) sheet.getRange(targetRowIndex, locationCol + 1).setValue(r.location || '');
  if (statusCol !== -1) sheet.getRange(targetRowIndex, statusCol + 1).setValue(r.status || 'available');
  if (amenitiesCol !== -1) sheet.getRange(targetRowIndex, amenitiesCol + 1).setValue(amenitiesStr);
  if (imageCol !== -1) sheet.getRange(targetRowIndex, imageCol + 1).setValue(r.image || '');
  if (descCol !== -1) sheet.getRange(targetRowIndex, descCol + 1).setValue(r.description || '');
  if (capacityCol !== -1) sheet.getRange(targetRowIndex, capacityCol + 1).setValue(r.capacity ? Number(r.capacity) : '');

  return { success: true, room: r };
}

function deleteRoom(id) {
  if (!id) {
    return { success: false, error: 'Missing room id' };
  }
  const sheet = getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  if (!data || data.length <= 1) {
    return { success: false, error: 'Rooms sheet is empty' };
  }

  const rawHeaders = data[0].map(h => String(h).trim().toLowerCase());
  let idCol = -1;
  const idKeywords = ['id', 'รหัส', 'code'];
  for (let h = 0; h < rawHeaders.length; h++) {
    for (let k = 0; k < idKeywords.length; k++) {
      if (rawHeaders[h] === idKeywords[k] || rawHeaders[h].indexOf(idKeywords[k]) !== -1) {
        idCol = h;
        break;
      }
    }
    if (idCol !== -1) break;
  }

  const targetId = String(id).trim();
  for (let i = 1; i < data.length; i++) {
    const rowId = (idCol !== -1 && data[i][idCol]) ? String(data[i][idCol]).trim() : ('room-' + i);
    if (rowId === targetId) {
      sheet.deleteRow(i + 1);
      return { success: true, id: targetId };
    }
  }

  return { success: false, error: 'Room not found: ' + targetId };
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';
    if (action === 'getRooms' || action === 'rooms') return jsonResponse({ success: true, rooms: getRooms() });
    if (action === 'getBookings' || action === 'bookings') return jsonResponse({ success: true, bookings: getBookings() });
    if (action === 'testEmail') {
      testSendEmail();
      return jsonResponse({ success: true, message: 'ส่งอีเมลทดสอบเรียบร้อยแล้ว กรุณาตรวจสอบในกล่องจดหมาย' });
    }
    return jsonResponse({
      status: 'online',
      message: '✅ Google Sheets Conference Room Booking Backend is ready!',
      sheets: { roomsCount: getRooms().length, bookingsCount: getBookings().length },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return jsonResponse({ success: false, error: error.message });
  }
}

function doPost(e) {
  try {
    let data = {};
    if (e && e.postData && e.postData.contents) {
      try { data = JSON.parse(e.postData.contents); } catch (err) {}
    } else if (e && e.parameter) {
      data = e.parameter;
    }
    
    if (typeof data.payload === 'string') {
      try { data = JSON.parse(data.payload); } catch (err) {}
    }

    const action = data.action || (e && e.parameter && e.parameter.action);
    if (action === 'createBooking') return jsonResponse(createBooking(data.booking || data));
    if (action === 'updateBookingStatus') return jsonResponse(updateBookingStatus(data.id || data.bookingId, data.status));
    if (action === 'deleteBooking') return jsonResponse(deleteBooking(data.id || data.bookingId));
    if (action === 'createRoom') return jsonResponse(createRoom(data.room || data));
    if (action === 'updateRoom') return jsonResponse(updateRoom(data.room || data));
    if (action === 'deleteRoom') return jsonResponse(deleteRoom(data.id || data.roomId));
    
    return jsonResponse({ success: false, error: 'Unknown action: ' + action });
  } catch (error) {
    return jsonResponse({ success: false, error: error.message });
  }
}

function setupInitialSheets() {
  getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
}
`;



