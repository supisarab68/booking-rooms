# คู่มือส่งมอบระบบสำหรับทีม Server (ย้าย Database ออกจาก Google Sheets)

เอกสารนี้สรุปขั้นตอนและสเปคสำหรับทีม IT / ผู้ดูแล Server เพื่อเชื่อมต่อระบบจองห้องประชุม (Frontend React + Vite) เข้ากับ **Database และ Backend API บน Server ขององค์กรเอง** โดยไม่ต้องใช้ Google Sheets

---

## 1. การตั้งค่าฝั่ง Frontend (ทำก่อน Build ขึ้น Server)

1. สร้างไฟล์ `.env` ที่ Root ของโปรเจกต์ (ดูตัวอย่างจาก `.env.example`) แล้วกำหนด URL ของ Server API:
   ```env
   # ตัวอย่างกรณี API อยู่คนละโดเมน
   VITE_API_BASE_URL=https://api.your-domain.com/api

   # หรือกรณีวางเว็บกับ API บน Server/โดเมนเดียวกัน
   VITE_API_BASE_URL=/api
   ```
   *(เมื่อกำหนด `VITE_API_BASE_URL` แล้ว ระบบจะเชื่อมต่อกับ REST API ของ Server ตาม URL ดังกล่าว)*

2. **แนะนำก่อนขึ้น Production จริง:**
   - เปลี่ยนรหัสผ่าน Admin เริ่มต้นใน `src/components/Navbar.tsx` และ `src/components/AdminPage.tsx` (หรือย้ายไปตรวจผ่าน API บน Server)
   - การเชื่อมต่อทั้งหมดรวมอยู่ที่ไฟล์เดียวคือ `src/services/api.ts`

3. รันคำสั่ง Build เพื่อสร้างไฟล์ Static Website:
   ```bash
   npm install
   npm run build
   ```
   - จะได้โฟลเดอร์ `dist/` (รองรับทั้งการวางที่ Root `/` และ Subfolder เช่น `/booking/` แล้วเนื่องจากตั้งค่า `base: './'` ใน `vite.config.ts`)
   - นำไฟล์ใน `dist/` ไปวางบน Nginx / Apache / IIS ได้ทันที (อย่าลืมตั้งค่า SPA fallback ไปที่ `index.html`)

---

## 2. โครงสร้างตาราง Database (SQL ตัวอย่างสำหรับ MySQL / PostgreSQL)

### ตารางที่ 1: `rooms` (ข้อมูลสถานที่ / ห้องประชุม)
```sql
CREATE TABLE rooms (
  id          VARCHAR(64)  PRIMARY KEY,
  name        VARCHAR(255) NOT NULL,
  location    VARCHAR(255) NOT NULL DEFAULT '',
  capacity    INT          NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'available', -- 'available' | 'occupied' | 'maintenance'
  amenities   JSON         NULL,                        -- เก็บเป็น JSON Array เช่น ["Projector","Wi-Fi"] หรือ TEXT คั่นด้วย ,
  image       TEXT         NULL,
  description TEXT         NULL
);
```

### ตารางที่ 2: `bookings` (รายการจองห้องประชุม)
```sql
CREATE TABLE bookings (
  id              VARCHAR(64)  PRIMARY KEY,               -- เช่น 'RES-12345'
  roomId          VARCHAR(64)  NOT NULL,
  roomName        VARCHAR(255) NOT NULL,
  roomLocation    VARCHAR(255) NOT NULL DEFAULT '',
  meetingTitle    VARCHAR(255) NULL,
  meetingPurpose  VARCHAR(255) NULL,
  prefix          VARCHAR(32)  NULL,
  organizer       VARCHAR(255) NOT NULL,
  bookerPosition  VARCHAR(255) NULL,
  date            VARCHAR(20)  NOT NULL,                -- แนะนำ 'YYYY-MM-DD' เช่น '2026-12-25'
  startTime       VARCHAR(20)  NOT NULL,                -- เช่น '09:00' หรือ '09:00 น.'
  endTime         VARCHAR(20)  NOT NULL,                -- เช่น '12:00' หรือ '12:00 น.'
  duration        VARCHAR(100) NULL,
  attendeesCount  INT          NULL DEFAULT 1,
  attendeeEmails  JSON         NULL,                    -- JSON Array เช่น []
  addOns          JSON         NULL,                    -- JSON Array เช่น ["โปรเจคเตอร์","โต๊ะหน้าขาว (2 ตัว)"]
  notes           TEXT         NULL,
  status          VARCHAR(20)  NOT NULL DEFAULT 'pending', -- 'pending' | 'confirmed' | 'cancelled'
  createdAt       VARCHAR(64)  NOT NULL                 -- เช่น '2026-12-21 23:50:00'
);

CREATE INDEX idx_bookings_date ON bookings (date);
CREATE INDEX idx_bookings_room_date ON bookings (roomId, date);
CREATE INDEX idx_bookings_status ON bookings (status);
```

---

## 3. สเปค REST API ที่ทีม Server ต้องสร้าง (`VITE_API_BASE_URL`)

ทุกคำขอใช้ `Content-Type: application/json` และคืนค่า JSON

### 3.1 Health Check
- **`GET /health`**
  - **Response `200 OK`**:
    ```json
    { "status": "online", "message": "Server API is ready" }
    ```

### 3.2 ห้องประชุม (`Rooms`)
- **`GET /rooms`**
  - ดึงรายการห้องประชุมทั้งหมด
  - **Response `200 OK`**: `{ "rooms": [ ...Room ] }` หรือส่ง `[ ...Room ]` เป็น Array ตรงๆ ได้
- **`POST /rooms`**
  - เพิ่มห้องประชุมใหม่ (Body เป็น JSON ของ `Room`)
  - **Response `201 Created` / `200 OK`**: `{ "success": true, "room": { ... } }`
- **`PUT /rooms/:id`**
  - แก้ไขข้อมูลห้อง (ชื่อ, ที่ตั้ง, รูปภาพ, สถานะ `available`/`maintenance`)
  - **Response `200 OK`**: `{ "success": true, "room": { ... } }`
- **`DELETE /rooms/:id`**
  - ลบห้องประชุมตาม `id`
  - **Response `200 OK`**: `{ "success": true }`

### 3.3 รายการจอง (`Bookings`)
- **`GET /bookings`**
  - ดึงรายการจองทั้งหมด (แนะนำเรียงรายการใหม่ล่าสุดขึ้นก่อน)
  - **Response `200 OK`**: `{ "bookings": [ ...Booking ] }` หรือส่ง `[ ...Booking ]` เป็น Array ตรงๆ ได้
- **`POST /bookings`**
  - สร้างคำขอจองใหม่ (Body เป็น JSON ของ `Booking`, ค่า `status` เริ่มต้นเป็น `"pending"`)
  - **หมายเหตุสำคัญฝั่ง Server**:
    1. แนะนำให้ตรวจสอบช่วงเวลาชนกัน (`roomId` + `date` ที่ `status != 'cancelled'`) ก่อน Insert เพื่อป้องกันการกดจองซ้อนพร้อมกัน 2 เครื่อง
    2. ส่ง **Email แจ้งเตือน Admin** จากฝั่ง Server (เช่นใช้ Nodemailer / SMTP / SendGrid แทน `MailApp` ของ Google Apps Script)
  - **Response `201 Created` / `200 OK`**: `{ "success": true, "booking": { ... } }`
- **`PATCH /bookings/:id/status`**
  - เปลี่ยนสถานะการจอง (อนุมัติ / ปฏิเสธ / ยกเลิก / คืนสถานะ)
  - **Request Body**:
    ```json
    { "status": "confirmed" }
    ```
    *(ค่าที่เป็นไปได้: `"pending"`, `"confirmed"`, `"cancelled"`)*
  - **Response `200 OK`**: `{ "success": true }`
- **`DELETE /bookings/:id`**
  - ลบรายการจองถาวรตาม `id`
  - **Response `200 OK`**: `{ "success": true }`

---

## 4. ข้อกำหนดด้านความปลอดภัยฝั่ง Server (สำคัญมาก)
- **Authentication & Authorization**:
  - สร้าง Endpoint **`POST /admin/login`** รับ `{ "password": "..." }` ตรวจสอบกับรหัสผ่านที่ Hash ไว้บน Server (เช่น `bcrypt` / `argon2`) แล้วคืนค่า `{ "success": true, "role": "manager" | "developer", "token": "<JWT>" }` (หรือตั้งค่าเป็น `HttpOnly` Cookie)
  - สร้าง Endpoint **`GET /admin/me`** ตรวจสอบ Token/Cookie และคืนค่า `{ "valid": true, "role": "manager" | "developer" }`
  - **บังคับตรวจ Admin Token/Cookie** ใน Route ที่เปลี่ยนแปลง/ลบข้อมูลทุกตัว: `POST /rooms`, `PUT /rooms/:id`, `DELETE /rooms/:id`, `PATCH /bookings/:id/status`, `DELETE /bookings/:id` (หากไม่มีสิทธิ์ให้ตอบ `401 Unauthorized` หรือ `403 Forbidden`)
- **Double-Booking Prevention**:
  - ใน `POST /bookings` ให้ตรวจสอบช่วงเวลาชนกันภายใน Database Transaction; หากเวลาซ้ำให้ตอบ HTTP **`409 Conflict`** พร้อม `{ "success": false, "error": "ช่วงเวลานี้มีการจองในระบบแล้ว" }` (หน้าเว็บจะแสดงข้อความนี้ให้ผู้ใช้ทราบทันที)
- **Rate Limiting**:
  - จำกัดความถี่ของ `POST /admin/login` (กันเดารหัสผ่าน) และ `POST /bookings` (กันสแปมการจอง)
- **Data Minimization**:
  - สำหรับ `GET /bookings` กรณีผู้ใช้งานทั่วไปที่ไม่ได้ล็อกอิน Admin แนะนำให้ส่งเฉพาะข้อมูลที่ต้องใช้แสดงตารางว่าง (งดส่งข้อมูลส่วนตัวที่ไม่จำเป็น เช่น `notes` หรืออีเมล)
- **CORS & HTTPS**:
  - เปิด `Access-Control-Allow-Origin` เฉพาะ Domain ของหน้าเว็บ (และ `Access-Control-Allow-Credentials: true` หากใช้ Cookie) พร้อมบังคับใช้งานผ่าน **HTTPS** เท่านั้น
