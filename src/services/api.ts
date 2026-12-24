import { AdminRole, Room, Booking } from '../types';

export const LOCAL_STORAGE_KEY_API_URL = 'roomreserve_server_api_url';
export const KEY_CACHED_ROOMS = 'roomreserve_cached_rooms';
export const KEY_CACHED_BOOKINGS = 'roomreserve_cached_bookings';
export const KEY_ADMIN_AUTH = 'roomreserve_admin_auth';
export const KEY_ADMIN_ROLE = 'roomreserve_admin_role';
export const KEY_ADMIN_TOKEN = 'roomreserve_admin_token';

// SHA-256 digests used ONLY for local offline preview when VITE_API_BASE_URL is not configured
const OFFLINE_MANAGER_HASH = 'ac9689e2272427085e35b9d3e3e8bed88cb3434828b43b86fc0596cad4c6e270';
const OFFLINE_DEV_HASH = 'a78f8128f2109434daf14d867c665d97a242909409b29bc0a965111d8a4a9f80';

/**
 * Pure-JS SHA-256 hex digest (works even over non-HTTPS LAN origins where crypto.subtle is unavailable)
 */
async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Compact pure-JS SHA-256 fallback
  const utf8 = unescape(encodeURIComponent(input));
  const words: number[] = [];
  for (let i = 0; i < utf8.length; i++) {
    words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
  }
  const bitLen = utf8.length * 8;
  words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
  words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  const W = new Array<number>(64);
  for (let i = 0; i < words.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      if (t < 16) {
        W[t] = words[i + t] | 0;
      } else {
        const s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
        const s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }

  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/**
 * ตรวจสอบความถูกต้องของ URL รูปภาพ (อนุญาตเฉพาะ https://, http:// หรือ path ภายใน /)
 */
export function sanitizeImageUrl(url?: string | null): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return raw;
    }
  } catch {
    // invalid URL
  }
  return '';
}

/**
 * ตรวจสอบความถูกต้องของ Server API URL (ป้องกัน scheme อันตราย)
 */
export function isValidApiBaseUrl(url: string): boolean {
  const raw = url.trim();
  if (!raw) return true;
  if (raw.startsWith('/')) return !raw.startsWith('//');
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * ตรวจสอบว่ามีการล็อก URL ผ่าน .env (VITE_API_BASE_URL) หรือไม่
 */
export function isEnvApiLocked(): boolean {
  const envApi = (import.meta as any).env?.VITE_API_BASE_URL;
  return typeof envApi === 'string' && envApi.trim().length > 0;
}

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
 * ดึง Base URL ของ Server REST API
 * หากกำหนด VITE_API_BASE_URL ใน .env แล้ว จะใช้ค่าจาก .env เสมอ (ป้องกันการแก้ผ่าน localStorage)
 */
export function getApiBaseUrl(): string {
  const envApi = (import.meta as any).env?.VITE_API_BASE_URL;
  if (typeof envApi === 'string' && envApi.trim()) {
    const clean = envApi.trim().replace(/\/+$/, '');
    return isValidApiBaseUrl(clean) ? clean : '';
  }

  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY_API_URL);
    if (stored && stored.trim()) {
      const clean = stored.trim().replace(/\/+$/, '');
      return isValidApiBaseUrl(clean) ? clean : '';
    }
  } catch {
    // ignore
  }

  return '';
}

/**
 * บันทึก Base URL ของ Server REST API (ทำได้เฉพาะกรณีที่ไม่ได้ล็อกค่าผ่าน .env)
 */
export function setApiBaseUrl(url: string): boolean {
  if (isEnvApiLocked()) return false;
  const clean = (url || '').trim().replace(/\/+$/, '');
  if (!isValidApiBaseUrl(clean)) return false;

  try {
    if (clean) {
      localStorage.setItem(LOCAL_STORAGE_KEY_API_URL, clean);
    } else {
      localStorage.removeItem(LOCAL_STORAGE_KEY_API_URL);
    }
    return true;
  } catch {
    return false;
  }
}

export function getAdminToken(): string {
  try {
    return sessionStorage.getItem(KEY_ADMIN_TOKEN) || '';
  } catch {
    return '';
  }
}

export function clearAdminSession(): void {
  try {
    sessionStorage.removeItem(KEY_ADMIN_AUTH);
    sessionStorage.removeItem(KEY_ADMIN_ROLE);
    sessionStorage.removeItem(KEY_ADMIN_TOKEN);
  } catch {
    // ignore
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * ตรวจสอบรหัสผ่าน Admin:
 * - เมื่อเชื่อมต่อ Server API: ส่งไปตรวจที่ POST /admin/login และรับ Token
 * - เมื่ออยู่ในโหมด Offline/Local ที่ยังไม่ได้ต่อ Server: ตรวจกับ ENV หรือ SHA-256 hash
 */
export async function authenticateAdmin(password: string): Promise<{
  ok: boolean;
  role?: AdminRole;
  error?: string;
}> {
  const trimmed = password.trim();
  if (!trimmed) {
    return { ok: false, error: 'กรุณากรอกรหัสผ่าน' };
  }

  const baseUrl = getApiBaseUrl();
  if (baseUrl) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(`${baseUrl}/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ password: trimmed }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      let data: any = null;
      try {
        data = await res.json();
      } catch {}

      if (res.ok && data?.success !== false && (data?.role === 'developer' || data?.role === 'manager')) {
        const role: AdminRole = data.role;
        try {
          sessionStorage.setItem(KEY_ADMIN_AUTH, 'true');
          sessionStorage.setItem(KEY_ADMIN_ROLE, role);
          if (data?.token && typeof data.token === 'string') {
            sessionStorage.setItem(KEY_ADMIN_TOKEN, data.token);
          }
        } catch {}
        return { ok: true, role };
      }

      if (res.status === 429) {
        return { ok: false, error: 'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่' };
      }

      return {
        ok: false,
        error: data?.error || data?.message || 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
      };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.name === 'AbortError'
          ? 'การเชื่อมต่อ Server หมดเวลา กรุณาลองใหม่'
          : 'ไม่สามารถติดต่อ Server เพื่อตรวจสอบสิทธิ์ได้',
      };
    }
  }

  // โหมด Local / Offline (ใช้ได้เฉพาะการทดสอบบน Local/Dev เท่านั้น ไม่ใช้กับ Production ที่ไม่มี Server)
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isLocalOrigin =
    Boolean((import.meta as any).env?.DEV) ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    /^192\.168\./.test(hostname) ||
    /^10\./.test(hostname);

  if (!isLocalOrigin) {
    return {
      ok: false,
      error: 'ยังไม่ได้ตั้งค่า Server API (VITE_API_BASE_URL) สำหรับการยืนยันตัวตนในโหมด Production',
    };
  }

  let matchedRole: AdminRole | null = null;
  const digest = await sha256Hex(trimmed);
  if (digest === OFFLINE_DEV_HASH) {
    matchedRole = 'developer';
  } else if (digest === OFFLINE_MANAGER_HASH) {
    matchedRole = 'manager';
  }

  if (matchedRole) {
    try {
      sessionStorage.setItem(KEY_ADMIN_AUTH, 'true');
      sessionStorage.setItem(KEY_ADMIN_ROLE, matchedRole);
    } catch {}
    return { ok: true, role: matchedRole };
  }

  return { ok: false, error: 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' };
}

/**
 * ตรวจสอบความถูกต้องของ Session Admin กับ Server เมื่อรีเฟรชหน้า
 */
export async function verifyAdminSession(): Promise<{ valid: boolean; role?: AdminRole }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    try {
      const authed = sessionStorage.getItem(KEY_ADMIN_AUTH) === 'true';
      const savedRole = sessionStorage.getItem(KEY_ADMIN_ROLE);
      if (authed && (savedRole === 'developer' || savedRole === 'manager')) {
        return { valid: true, role: savedRole };
      }
    } catch {}
    return { valid: false };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${baseUrl}/admin/me`, {
      method: 'GET',
      headers: {
        ...getAuthHeaders(),
      },
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data?.valid !== false && (data?.role === 'developer' || data?.role === 'manager')) {
        return { valid: true, role: data.role };
      }
    }
  } catch {
    // ignore
  }

  clearAdminSession();
  return { valid: false };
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

  if (!isValidApiBaseUrl(baseUrl)) {
    return {
      ok: false,
      status: 'offline',
      message: 'รูปแบบ URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://, http:// หรือ /)',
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

  const image = sanitizeImageUrl(
    raw.image || raw.Image || raw.imageUrl || raw.photo || ''
  );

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
    const res = await fetch(`${baseUrl}/bookings`, {
      headers: {
        ...getAuthHeaders(),
      },
      credentials: 'include',
      signal: controller.signal,
    });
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
 * หาก Server ตอบ Error (เช่น 409 เวลาชนกัน หรือ 429) จะโยน Error เพื่อให้หน้าฟอร์มแจ้งเตือนผู้ใช้ทันที
 */
export async function saveBooking(newBooking: Booking): Promise<Booking> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return newBooking;
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(newBooking),
    });
  } catch {
    throw new Error('ไม่สามารถเชื่อมต่อ Server เพื่อบันทึกการจองได้ กรุณาลองใหม่อีกครั้ง');
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {}

  if (!res.ok || data?.success === false) {
    if (res.status === 409) {
      throw new Error(data?.error || data?.message || 'ช่วงเวลานี้มีการจองในระบบแล้ว กรุณาเลือกช่วงเวลาอื่น');
    }
    if (res.status === 429) {
      throw new Error('ส่งคำขอจองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่');
    }
    throw new Error(data?.error || data?.message || `บันทึกการจองไม่สำเร็จ (HTTP ${res.status})`);
  }

  return normalizeBookingRecord(data?.booking || data?.data || data || newBooking);
}

/**
 * อัปเดตสถานะการจองบน Server REST API (ต้องมีสิทธิ์ Admin)
 */
export async function updateBookingStatus(
  bookingId: string,
  status: 'confirmed' | 'cancelled' | 'pending'
): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: true };

  try {
    const res = await fetch(`${baseUrl}/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      credentials: 'include',
      body: JSON.stringify({ status }),
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}

    if (res.status === 401 || res.status === 403) {
      clearAdminSession();
      return { ok: false, error: 'สิทธิ์การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบ Admin ใหม่' };
    }
    if (res.ok && data?.success !== false) {
      return { ok: true };
    }
    return { ok: false, error: data?.error || data?.message || `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'เชื่อมต่อ Server ไม่สำเร็จ' };
  }
}

/**
 * ลบการจองบน Server REST API (ต้องมีสิทธิ์ Admin)
 */
export async function deleteBooking(bookingId: string): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: true };

  try {
    const res = await fetch(`${baseUrl}/bookings/${encodeURIComponent(bookingId)}`, {
      method: 'DELETE',
      headers: {
        ...getAuthHeaders(),
      },
      credentials: 'include',
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}

    if (res.status === 401 || res.status === 403) {
      clearAdminSession();
      return { ok: false, error: 'สิทธิ์การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบ Admin ใหม่' };
    }
    if (res.ok && data?.success !== false) {
      return { ok: true };
    }
    return { ok: false, error: data?.error || data?.message || `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'เชื่อมต่อ Server ไม่สำเร็จ' };
  }
}

/**
 * บันทึกห้องประชุมใหม่ไปยัง Server REST API (ต้องมีสิทธิ์ Admin)
 */
export async function saveRoom(
  newRoom: Room
): Promise<{ success: boolean; room: Room; error?: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { success: true, room: newRoom };

  try {
    const res = await fetch(`${baseUrl}/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      credentials: 'include',
      body: JSON.stringify(newRoom),
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}

    if (res.status === 401 || res.status === 403) {
      clearAdminSession();
      return { success: false, room: newRoom, error: 'สิทธิ์การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบ Admin ใหม่' };
    }
    if (res.ok && data?.success !== false) {
      return {
        success: true,
        room: normalizeRoomRecord(data?.room || data?.data || data || newRoom),
      };
    }
    return { success: false, room: newRoom, error: data?.error || data?.message || `HTTP ${res.status}` };
  } catch (err: any) {
    return { success: false, room: newRoom, error: err?.message || 'เชื่อมต่อ Server API ไม่สำเร็จ' };
  }
}

/**
 * อัปเดตรายละเอียดห้องประชุมบน Server REST API (ต้องมีสิทธิ์ Admin)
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
        ...getAuthHeaders(),
      },
      credentials: 'include',
      body: JSON.stringify(updatedRoom),
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}

    if (res.status === 401 || res.status === 403) {
      clearAdminSession();
      return { success: false, room: updatedRoom, error: 'สิทธิ์การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบ Admin ใหม่' };
    }
    if (res.ok && data?.success !== false) {
      return {
        success: true,
        room: normalizeRoomRecord(data?.room || data?.data || updatedRoom),
      };
    }
    return {
      success: false,
      room: updatedRoom,
      error: data?.error || data?.message || `HTTP ${res.status}`,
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
 * ลบสถานที่ / ห้องประชุมบน Server REST API (ต้องมีสิทธิ์ Admin)
 */
export async function deleteRoom(
  roomId: string
): Promise<{ success: boolean; error?: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { success: true };

  try {
    const res = await fetch(`${baseUrl}/rooms/${encodeURIComponent(roomId)}`, {
      method: 'DELETE',
      headers: {
        ...getAuthHeaders(),
      },
      credentials: 'include',
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}

    if (res.status === 401 || res.status === 403) {
      clearAdminSession();
      return { success: false, error: 'สิทธิ์การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบ Admin ใหม่' };
    }
    if (res.ok && data?.success !== false) {
      return { success: true };
    }
    return {
      success: false,
      error: data?.error || data?.message || `HTTP ${res.status}`,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'เชื่อมต่อ Server API ไม่สำเร็จ',
    };
  }
}
