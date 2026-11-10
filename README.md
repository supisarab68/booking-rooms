# Conference Room Booking System

A modern, responsive Conference Room Booking application with an **Orange & Warm Gray** design system built with **React**, **Vite**, **TypeScript**, and **Tailwind CSS**.

---

## 🚀 Features

- **Modern Navbar (`src/components/Navbar.tsx`)**:
  - Branding with logo and campus badge (`RoomReserve`).
  - Navigation links: **Rooms**, **Schedule**, and **My Bookings** (with real-time reservation count badge).
  - Prominent **"Book a Room"** action button.
  - Live availability indicator ("8 Rooms Free Now").
  - Mobile responsive drawer menu with smooth transitions.

- **Interactive Book Room Page (`src/components/BookRoomPage.tsx`)**:
  - **Date & Schedule (Section 1)**: Interactive CalendarPicker with multi-date and date-range selection modes (*เลือกหลายวัน / เลือกช่วงวัน*), selected date chips manager, 2-day advance booking enforcement, quick presets (*3 วันต่อเนื่อง, 5 วันทำการ, สัปดาห์หน้า*), start time slot picker, and flexible duration pills (*30m, 45m, 1h, 1.5h, 2h*).
  - **Attendees & Capacity (Section 2)**: Participant headcount stepper with capacity warning if the selected room capacity is exceeded, plus an email invitation tag manager.
  - **Equipment & Add-ons (Section 3)**: Checkbox cards for 4K video conferencing, smart whiteboards, espresso catering, wireless casting, and AI meeting summaries.
  - **Special Instructions (Section 4)**: Facility notes for room setup, temperature, or seating arrangements.
  - **Live Sticky Summary**: Real-time reservation breakdown card with instant book action and cancellation policy disclaimer.
  - **Confirmation Screen**: Displays booking reference ID (`#RES-XXXXX`), meeting specs, and one-click navigation to "My Bookings" or "Book Another Room".

- **My Bookings Management**:
  - Real-time list of all confirmed bookings.
  - Details showing room picture, date/time, hybrid status, attendees count, and reference ID.
  - One-click booking cancellation with real-time navbar counter updates.

- **Google Sheets Cloud Integration (`google-apps-script/Code.gs`)**:
  - **Serverless & 100% Free**: เชื่อมต่อผ่าน Google Apps Script Web App บนระบบคลาวด์โดยตรง
  - จัดเก็บข้อมูลห้องประชุม (`Rooms`) และข้อมูลการจอง (`Bookings`) ลงในสเปรดชีต Google Sheets โดยตรง
  - ซิงค์ข้อมูลสองทาง (Two-Way Sync): จองห้องผ่านหน้าเว็บลงชีต และแก้ไขข้อมูลห้องในชีตขึ้นหน้าเว็บได้ทันที
  - แผงควบคุม Admin Console พร้อมเครื่องมือทดสอบ API และคู่มือติดตั้งใน 4 ขั้นตอน

---

## 📊 Google Sheets Backend Setup

ดูวิธีติดตั้งอย่างละเอียดได้ที่:
👉 [คู่มือติดตั้ง Google Sheets Backend](google-apps-script/GOOGLE_SHEET_SETUP.md)

1. สร้าง Google Sheet เปล่าที่ [sheets.google.com](https://sheets.google.com)
2. ไปที่ **ส่วนขยาย (Extensions)** > **Apps Script**
3. คัดลอกโค้ดจาก [`google-apps-script/Code.gs`](google-apps-script/Code.gs) ไปวาง แล้วกดบันทึก
4. กด **Deploy** > **New deployment** > **Web app** (Who has access: **Anyone**)
5. คัดลอก Web App URL ไปใส่ในหน้า **Admin > ระบบ Google Sheets (Backend)** บนเว็บไซต์

---

## 🛠️ Getting Started

### 1. Run Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:5173`.

### 2. Build for Production
```bash
npm run build
```
