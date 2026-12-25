<div align="center">

<!-- Animated Neon Hero Banner -->
<img src="assets/readme-hero.svg" alt="RentPulse PRO — Multi-Role Property & Billing Platform" width="100%" />

<br /><br />

<!-- Animated Typing Subtitle -->
<a href="https://github.com/dilipk2026/Rent">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=18&duration=3200&pause=1100&color=38BDF8&center=true&vCenter=true&width=760&lines=Role-Based+Access+Control+for+Admin%2C+Owner+%26+Tenant;In-Browser+Tesseract.js+Sub-Meter+OCR+%26+Anomaly+Guard;Escrow+Deposits%2C+A4+Print+Engine+%26+1-Tap+UPI+Dispatch;Zero-Build+Offline+PWA+Synced+with+Google+Sheets" alt="Typing SVG" />
</a>

<br />

<!-- Status & Tech Badges -->
<p>
  <img src="https://img.shields.io/badge/Architecture-Zero--Build_PWA-0ea5e9?style=for-the-badge&logo=pwa&logoColor=white" alt="Zero-Build PWA" />
  <img src="https://img.shields.io/badge/Security-RBAC_%26_SHA--256-6366f1?style=for-the-badge&logo=shield&logoColor=white" alt="RBAC & SHA-256" />
  <img src="https://img.shields.io/badge/Backend-Google_Apps_Script-34A853?style=for-the-badge&logo=googlesheets&logoColor=white" alt="Google Apps Script" />
  <img src="https://img.shields.io/badge/OCR-Tesseract.js_5-f59e0b?style=for-the-badge" alt="Tesseract.js OCR" />
  <img src="https://img.shields.io/badge/Charts-Chart.js_4.4-ec4899?style=for-the-badge&logo=chartdotjs&logoColor=white" alt="Chart.js 4.4" />
  <img src="https://img.shields.io/badge/UI-Dark_%26_Light_Themes-06b6d4?style=for-the-badge" alt="Dark & Light Themes" />
</p>

<p>
  <a href="#project-overview">Overview</a> •
  <a href="#role-based-workspaces">Workspaces</a> •
  <a href="#key-features">Features</a> •
  <a href="#system-architecture">Architecture</a> •
  <a href="#screenshots--previews">Screenshots</a> •
  <a href="#installation--setup">Installation</a> •
  <a href="#roadmap">Roadmap</a>
</p>

</div>

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Project Overview

**RentPulse PRO** is a zero-build, offline-ready **Progressive Web App (PWA)** designed for property owners, system administrators, and tenants to manage room rent, electricity sub-meter billing, tenancy approvals, rental agreements, maintenance requests, and security deposit escrow — backed by a zero-cost **Google Sheets & Google Apps Script** backend.

Instead of a single shared dashboard, RentPulse PRO enforces **Role-Based Access Control (RBAC)** on both the client and backend so every user gets a focused, isolated workspace with record-level ownership boundaries.

| Pillar | What It Delivers |
| :--- | :--- |
| **Zero Infrastructure Cost** | Runs from any static host (GitHub Pages, Netlify, Vercel, or local server) backed by your own Google Sheet & Drive. |
| **Strict Role Isolation** | Dedicated portals and backend authorization checks for **Super Admin**, **Property Owner**, and **Verified Tenant**. |
| **Smart Utility Billing** | Client-side Tesseract.js OCR reads sub-meter dials from photos, checks `>50%` usage spikes, and embeds live UPI QR codes. |
| **Offline-First Reliability** | Service Worker shell caching (`rentpulse-pro-shell-v3`) and local draft queue sync changes automatically when back online. |
| **Print-Ready Operations** | Isolated A4 iframe print engine renders crisp invoices, verified payment receipts, agreements, settlements, and ledger reports regardless of dark/light mode. |

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Role-Based Workspaces

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>Super Admin</h3>
      <sub><i>Indigo Accent • Platform Governance</i></sub>
      <ul>
        <li>Command center KPIs &amp; activity feed</li>
        <li>Approve/reject applicant KYC &amp; provision accounts</li>
        <li>Create, edit, suspend, activate &amp; delete owners</li>
        <li>Global properties, agreements &amp; maintenance oversight</li>
        <li>Platform ledger audit &amp; payment verification</li>
        <li>RBAC Permissions Matrix &amp; Audit Log viewer</li>
        <li>Cloud webhook, backup &amp; notification config</li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>Property Owner</h3>
      <sub><i>Teal Accent • Scoped Operations</i></sub>
      <ul>
        <li>Room occupancy hero, dues &amp; mini power chart</li>
        <li>OCR sub-meter bill generator &amp; live UPI preview</li>
        <li>Duplicate-month bill guard &amp; anomaly alerts</li>
        <li>Scoped Properties CRUD &amp; Rental Agreements</li>
        <li>Maintenance ticket management &amp; notes</li>
        <li>Dedicated Security Deposit escrow &amp; move-out calculator</li>
        <li>Overdue WhatsApp Reminders &amp; 3 Chart.js analytics charts</li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>Verified Tenant</h3>
      <sub><i>Sky Accent • Self-Service Portal</i></sub>
      <ul>
        <li>Isolated home view with balance due &amp; countdown</li>
        <li>1-tap UPI payment deep link &amp; scannable QR</li>
        <li>My bills, meter proof photos &amp; verified receipts</li>
        <li>Self-service meter reading submission with OCR</li>
        <li>Read-only rental agreement &amp; deposit status</li>
        <li>Submit &amp; track maintenance requests</li>
        <li>Update permitted contact details &amp; password</li>
      </ul>
    </td>
  </tr>
</table>

> **Public Portal:** Prospective owners can register via **Owner Sign Up** (role hardcoded to `owner` on client and server; public Super Admin registration is strictly disabled). Prospective tenants apply through the **3-step online registration wizard** and track approval progress with a visual timeline.

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Key Features

| Category | Feature | Implementation Details |
| :--- | :--- | :--- |
| **Authentication** | Multi-Role Login &amp; Recovery | Split-screen gateway, password visibility toggle, session expiration check, lockout throttle, forgot/reset token flow, force password change on temporary credentials |
| **Billing &amp; OCR** | Sub-Meter Dial Extraction | In-browser `Tesseract.js` v5 numeric OCR with confidence badge, image MIME/8 MB upload guards, and canvas compression protecting `localStorage` |
| **Anomaly Guard** | Spike Detection | Automatically flags consumption exceeding historical unit average by **>50%** |
| **Payments** | UPI Deep Links &amp; WhatsApp | Pre-filled `upi://pay?...` links, dynamic QR codes, 1-click WhatsApp invoice formatting, and an **Overdue Reminders** center |
| **Printing &amp; Views** | Isolated A4 Print Engine | Hidden iframe printer produces clean light-paper A4 invoices, verified receipts, rental agreements, maintenance tickets, move-out settlements, and ledger reports |
| **Navigation** | Quick Jump (`Ctrl+K`) | Role-scoped command palette jumps directly to authorized views, bills, or properties |
| **Due Tracking** | Grace Period &amp; Late Fees | Dynamic chips: `Due in Xd`, `Due Today`, `Grace (Xd left)`, and `Overdue (+Fee)` |
| **Escrow Ledger** | Deposit &amp; Exit Settlements | Separates refundable deposit liabilities from rent revenue with itemized deduction math |
| **Notifications** | Multi-Channel Drawer | Slide-out alert center with unread badges, Web Push opt-in, email invoice dispatch (`MailApp`), and WhatsApp preferences |
| **Export &amp; Backup** | CSV &amp; JSON Portability | Export filtered billing records to CSV, or download/restore complete JSON backups |

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Technology Stack

<div align="center">

| Layer | Technologies |
| :--- | :--- |
| **Frontend Core** | ![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white) ![CSS3](https://img.shields.io/badge/CSS3_Custom_Properties-1572B6?style=flat-square&logo=css3&logoColor=white) ![JavaScript](https://img.shields.io/badge/Vanilla_JS_ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black) |
| **Visualization &amp; Vision** | ![Chart.js](https://img.shields.io/badge/Chart.js_4.4.0-FF6384?style=flat-square&logo=chartdotjs&logoColor=white) ![Tesseract.js](https://img.shields.io/badge/Tesseract.js_5-4B5563?style=flat-square) |
| **Icons &amp; Typography** | ![Font Awesome](https://img.shields.io/badge/Font_Awesome_6.5.1-528DD7?style=flat-square&logo=fontawesome&logoColor=white) ![Google Fonts](https://img.shields.io/badge/Plus_Jakarta_Sans_%2F_Space_Grotesk_%2F_JetBrains_Mono-4285F4?style=flat-square&logo=googlefonts&logoColor=white) |
| **Cloud Backend &amp; Storage** | ![Google Apps Script](https://img.shields.io/badge/Google_Apps_Script-4285F4?style=flat-square&logo=google&logoColor=white) ![Google Sheets](https://img.shields.io/badge/Google_Sheets_(21_Tabs)-34A853?style=flat-square&logo=googlesheets&logoColor=white) ![Google Drive](https://img.shields.io/badge/Google_Drive_(Docs_%26_PDFs)-FBBC04?style=flat-square&logo=googledrive&logoColor=black) |
| **PWA &amp; SEO** | ![Service Worker](https://img.shields.io/badge/Service_Worker_v3-5A0FC8?style=flat-square&logo=pwa&logoColor=white) ![Manifest](https://img.shields.io/badge/Web_App_Manifest-0ea5e9?style=flat-square) ![Schema.org](https://img.shields.io/badge/JSON--LD_%2F_Open_Graph-10b981?style=flat-square) |

</div>

<img src="assets/readme-divider.svg" alt="" width="100%" />

## System Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser / Installable PWA (Zero-Build)"]
        UI["index.html + Modular CSS"]
        MOD["js/* Role & Feature Modules"]
        OCR["Tesseract.js 5 OCR Engine"]
        PRT["Isolated A4 Iframe Print Engine"]
        SW["Service Worker (rentpulse-pro-shell-v3)"]
        LS[("LocalStorage + Offline Draft Queue")]
    end

    subgraph Cloud ["Google Cloud (Zero-Cost Backend)"]
        GAS["Google Apps Script Web App (doPost)"]
        AUTH["Session Token & RBAC Guards"]
        LOCK["LockService Concurrency Mutex"]
        SHEETS[("Google Sheets — 21 Tabs")]
        DRIVE["Google Drive (IDs & PDFs)"]
        MAIL["MailApp Email Dispatch"]
    end

    UI --> MOD
    MOD --> OCR
    MOD --> PRT
    MOD <--> LS
    UI <--> SW
    MOD -- "HTTPS POST (JSON)" --> GAS
    GAS --> AUTH
    AUTH --> LOCK
    LOCK --> SHEETS
    LOCK --> DRIVE
    LOCK --> MAIL
```

### Database Schema (21 Google Sheets Tabs)
Automatically created and migrated additively by `ensureSchema(ss)` in [`google_apps_script.js`](google_apps_script.js):

- **Identity &amp; RBAC:** `_Admin_Config`, `Users`, `Roles`, `Permissions`, `Sessions`, `Password_Resets`, `Audit_Log`
- **Core Entities:** `Owners`, `Properties`, `Tenants`, `Tenancies`, `TenantRegistrations`, `Rental_Agreements`
- **Billing &amp; Escrow:** `Rent_Bills`, `Payments`, `Meter_Readings`, `Security_Deposits`, `Move_Out_Settlements`
- **Operations:** `Maintenance_Requests`, `Notifications`, `Notification_Preferences`

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Screenshots &amp; Previews

> **Note:** The PNG captures in `docs/screenshots/` reflect the initial repository UI snapshot prior to the modular sidebar shell redesign. Existing SVG product previews are also included below.

<p align="center">
  <img src="assets/preview-billing.svg" alt="Billing Preview" width="48%" />
  <img src="assets/preview-tenant-portal.svg" alt="Tenant Portal Preview" width="48%" />
</p>

<details>
<summary><b>View Captured Application Screenshots (8 images)</b></summary>
<br />
<p align="center">
  <img src="docs/screenshots/initial_login_screen.png" alt="Initial Login Screen" width="47%" />
  <img src="docs/screenshots/dashboard_hero_and_tabs.png" alt="Dashboard Overview" width="47%" />
</p>
<p align="center">
  <img src="docs/screenshots/tenant_registration_modal.png" alt="Tenant Registration Modal" width="47%" />
  <img src="docs/screenshots/registration_validation_error.png" alt="Registration Validation Error" width="47%" />
</p>
<p align="center">
  <img src="docs/screenshots/notification_drawer_open.png" alt="Notification Drawer" width="47%" />
  <img src="docs/screenshots/consumption_anomaly_alert.png" alt="Consumption Anomaly Alert" width="47%" />
</p>
<p align="center">
  <img src="docs/screenshots/security_deposit_ledger.png" alt="Security Deposit Escrow Ledger" width="47%" />
  <img src="docs/screenshots/admin_registrations_queue.png" alt="Admin Registrations Queue" width="47%" />
</p>
</details>

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Installation &amp; Setup

No build tools, bundlers, or package managers are required.

### 1. Clone &amp; Serve Locally

```bash
git clone https://github.com/dilipk2026/Rent.git
cd Rent

# Serve using any static HTTP server:
python -m http.server 8080
# or
npx serve -l 8080
```

Open `http://localhost:8080` in your browser.

### 2. Deploy the Google Sheets Backend

1. Create a blank spreadsheet at [sheets.new](https://sheets.new).
2. Open **Extensions → Apps Script** and replace the editor code with [`google_apps_script.js`](google_apps_script.js).
3. Run **`setup()`** once in the Apps Script editor to authorize Sheets, Drive, and MailApp permissions and initialize all 21 tabs + seeded accounts.
4. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Copy the resulting `/exec` Web App URL and paste it inside **Cloud &amp; System** (Super Admin) or **Settings** (Owner).

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Project Structure

```text
Rent/
├── index.html                  # App shell, SEO/JSON-LD, role workspaces & modals
├── manifest.json               # PWA web app manifest
├── sw.js                       # Service Worker (rentpulse-pro-shell-v3)
├── robots.txt                  # Crawler directives
├── sitemap.xml                 # Static XML sitemap
├── google_apps_script.js       # RBAC cloud backend (21 Sheets + Drive + MailApp)
├── css/
│   ├── tokens.css              # Design tokens, dark/light & role accent variables
│   ├── layout.css              # Auth gateway, sidebar, topbar & responsive grids
│   └── components.css          # Cards, KPIs, tables, modals, drawers & @media print
├── js/
│   ├── core.js                 # State, SHA-256, formatting, scoping & A4 print engine
│   ├── api.js                  # Webhook client, sync pull/push & offline queue
│   ├── features.js             # Notifications, OCR, WhatsApp, invoices & reminders
│   ├── auth.js                 # Login gateway, session expiry & password lifecycle
│   ├── role-public.js          # 3-step tenant registration wizard & status tracker
│   ├── role-admin.js           # Super Admin console, KYC queue & account CRUD
│   ├── role-owner.js           # Owner billing, OCR, ledger, deposits & analytics
│   ├── role-tenant.js          # Tenant portal, bills, meter upload & usage chart
│   ├── rbac-modules.js         # Owner signup, properties, agreements, maintenance, RBAC & detail views
│   └── app.js                  # Role router, sidebar builder, Ctrl+K quick jump & init
├── assets/
│   ├── readme-hero.svg         # Animated dark neon README hero banner
│   ├── readme-divider.svg      # Animated glowing horizontal separator
│   ├── hero-banner.svg         # Favicon / OG / PWA icon graphic
│   ├── preview-billing.svg     # Billing preview artwork
│   └── preview-tenant-portal.svg # Tenant portal preview artwork
└── docs/screenshots/           # Captured UI screenshots
```

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Usage

### Development Accounts (seeded by `setup()` &amp; offline fallback)

| Role | Username | Default Password | Scope |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin` | `admin` | Full system access, RBAC matrix, audit logs |
| **Property Owner** | `dilip` | `1234` | Scoped to own properties, tenants, bills &amp; maintenance |
| **Verified Tenant** | `rahul` | `1234` | Scoped to own tenancy, bills, receipts &amp; requests |

> **Security Note:** Rotate default passwords immediately before exposing a live deployment.

### Handy Shortcuts &amp; Workflows
- **`Ctrl + K` / `Cmd + K`** — Open the role-scoped Quick Jump command palette.
- **Hard Refresh (`Ctrl + Shift + R`)** — Reload latest assets when updating the Service Worker cache.
- **Print A4** — Click **Print A4** inside any Invoice, Receipt, Agreement, Maintenance, Settlement, or Ledger view to open a clean light-paper A4 dialog.
- **Overdue Reminders** — Use **Ledger → Reminders** (Owner) to view all pending dues and dispatch WhatsApp notices with UPI payment links in one click.

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Security Highlights

- **Backend-Enforced RBAC:** `doPost(e)` validates session tokens, role permissions, and `Owner_ID` / `Tenant_ID` ownership before modifying or returning records.
- **Anti-Escalation Guards:** Public `auth_register_owner` hardcodes `role = "owner"`; non-admins cannot modify roles or access `Audit_Log`.
- **Session Expiry &amp; Rate Limiting:** Expired sessions trigger auto-logout on client and server; Apps Script `CacheService` throttles repeated login and registration attempts.
- **Input &amp; Upload Hygiene:** `escapeHtml()` mitigates DOM XSS; spreadsheet formula sanitization prevents CSV/Sheet injection; meter uploads enforce `image/*` MIME and `8 MB` caps.
- **Concurrency Safety:** Write operations in Apps Script acquire `LockService.getScriptLock()` to prevent race conditions.

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Roadmap

- [x] Modular zero-build CSS/JS architecture with dark/light themes
- [x] Distinct Super Admin, Property Owner &amp; Verified Tenant dashboards
- [x] Backend RBAC schemas (`Roles`, `Permissions`, `Rental_Agreements`, `Maintenance_Requests`)
- [x] Isolated A4 iframe print engine &amp; universal detail view modals
- [x] Role-scoped `Ctrl+K` quick jump &amp; Overdue WhatsApp Reminders center
- [x] SEO metadata, Open Graph, JSON-LD schema, `robots.txt` &amp; `sitemap.xml`
- [ ] Replace relative `robots.txt` / `sitemap.xml` URLs with final production HTTPS domain
- [ ] Multi-unit bulk monthly bill generation for owners managing 5+ rooms
- [ ] Automated scheduled rent-due reminders via Apps Script time-driven triggers
- [ ] Automated end-to-end Playwright test suite covering cross-owner &amp; cross-tenant isolation
- [ ] Refresh `docs/screenshots/` captures to showcase the new sidebar shell &amp; light theme

<img src="assets/readme-divider.svg" alt="" width="100%" />

## Contributing

Contributions are welcome.

1. Fork the repository: `https://github.com/dilipk2026/Rent`
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Keep changes modular (zero-build HTML/CSS/JS — avoid unnecessary dependencies) and preserve RBAC scoping checks in both `js/*` and `google_apps_script.js`.
4. Test across Desktop &amp; Mobile viewports and verify dark/light themes + A4 print output.
5. Commit cleanly and open a Pull Request describing the change and how it was tested.

<img src="assets/readme-divider.svg" alt="" width="100%" />

## License &amp; Contact

- **Repository:** [github.com/dilipk2026/Rent](https://github.com/dilipk2026/Rent)
- **Author:** [dilipk2026](https://github.com/dilipk2026)
- **License:** No `LICENSE` file is currently committed in this repository; add one (e.g., MIT) before public redistribution.

<div align="center">
  <br />
  <img src="assets/readme-divider.svg" alt="" width="100%" />
  <sub>Built with focus on clarity, security, and zero-cost cloud ownership — <b>RentPulse PRO</b></sub>
</div>
