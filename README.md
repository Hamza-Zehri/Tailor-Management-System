## Tailor Shop Offline Management Software

This is a fully offline desktop Tailor Shop Management Software built with **Electron + Node.js + SQLite**.

### Key Features

- **First-time shop setup wizard** (shop details + logo)
- **Secure login** with **hashed passwords**
- **Role-based access** (Super Admin, Employee)
- **Client management** with permanent Client IDs
- **Measurements** per client with history
- **Orders & payments** (pending/paid tracking)
- **Thermal label printing** (80mm) via browser print dialog
- **PDF reports** for clients/orders
- **Dashboard** with basic KPIs
- **Multi-language support** (English, Urdu) via `en.json`/`ur.json`
- **Automatic SQLite backups** every 5 minutes (keep latest 5)
- **Manual backup restore** from Settings

### Stack

- **Desktop shell**: Electron
- **Backend**: Node.js (in main process)
- **Database**: SQLite (via `better-sqlite3`)
- **PDF**: `pdfkit`
- **Password hashing**: `bcryptjs`

### Running the App

```bash
npm install
npm start
```

The app runs fully offline and stores data in `data/app.db` with automatic backups in the `backups` folder.

