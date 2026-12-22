# Conference Room Booking System

A modern, responsive Conference Room Booking application built with **React**, **Vite**, **TypeScript**, and **Tailwind CSS**, ready to connect to a custom **Server REST API & Database**.

---

## 🛠️ Getting Started

### 1. Configure API URL
Copy `.env.example` to `.env` and set your backend REST API base URL:
```env
VITE_API_BASE_URL=https://api.your-server.com/api
# Or /api if frontend and backend share the same domain
```

### 2. Run Development Server
```bash
npm install
npm start
# or: npm run dev
```
Open your browser at `http://localhost:5173`.

### 3. Build for Production
```bash
npm run build
```
Deploy the generated `dist/` folder to your web server (Nginx, Apache, IIS, etc.).

---

## 📦 Server Database & API Specification

See [SERVER_DATABASE_HANDOFF.md](SERVER_DATABASE_HANDOFF.md) for the complete SQL schema (`rooms` and `bookings`) and REST API endpoint contract.
