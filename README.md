# 🪚 RoboBOM — Public Safety Hardware Division & Store Price Comparator

> **Rev the rip-cord on your robotics builds.** Track multi-project Bills of Materials (BOM), compare real-time vendor quotes, slash component costs, and manage multi-angle hardware galleries—powered by a zero-build frontend and a serverless Google Sheets + Google Drive backend.

![Version](https://img.shields.io/badge/Version-v3.0-ff5b19?style=for-the-badge)
![Architecture](https://img.shields.io/badge/Architecture-Single--File_PWA-18181b?style=for-the-badge)
![Storage](https://img.shields.io/badge/Sync-Google_Sheets_%2B_Drive-a3e635?style=for-the-badge&labelColor=18181b)
![Offline](https://img.shields.io/badge/Offline_Cache-IndexedDB-dc2626?style=for-the-badge)

---

## ⚡ Overview

**RoboBOM** is a Progressive Web App (PWA) built for robotics teams, hardware engineers, and makers to organize hardware inventory across multiple builds (rovers, drones, combat bots, teach pendants) while cherry-picking the lowest store prices.

Styled with a custom **Chainsaw Man & Pochita ("Public Safety Special Division 4")** dark manga aesthetic, RoboBOM operates offline-first via browser **IndexedDB** and automatically synchronizes every change across all team members using a **Google Apps Script** backend connected to **Google Sheets** and **Google Drive**.

---

## 🔥 Core Features

### 📊 Live BOM Cost Intelligence & Multi-Currency Support
* **Real-Time KPI Dashboard:** Automatically calculates total parts, total unit count, **Optimal BOM Total** (lowest store quote × quantity), **Highest Quote Total**, and **Max Potential Savings** (`₹` and `%` slashed).
* **Multi-Currency Conversion:** Instant switching between **INR (`₹`)**, **USD (`$`)**, and **EUR (`€`)** across all cards, tables, and project badges.

### 🗂️ Multi-Project Organization
* **Project Filter Pills:** Filter inventory by individual robot/drone builds or view **All Projects** with live per-project cost rollups.
* **Custom Project Tagging:** Assign project colors, build descriptions, and create new projects inline directly from the component editor.

### 🏪 Unlimited Vendor Quote Comparison
* **Side-by-Side Store Pricing:** Add unlimited store quotes per component with autocomplete suggestions (`Robu.in`, `ElectronicsComp`, `Robocraze`, `Evelta`, `FlyRobo`, `Amazon.in`, `Mouser`, `DigiKey`, or custom vendors).
* **Stock & Direct Links:** Track availability (`In Stock`, `Low Stock`, `Out of Stock`), attach direct product URLs, and highlight the **Best Deal** automatically.

### 📸 Multi-Photo Hardware Gallery & Lightbox
* **Client-Side Image Compression:** Drag-and-drop or select multiple photos; images are automatically resized (`max-width: 900px`) and JPEG-compressed before upload.
* **Automatic Google Drive Hosting:** Base64 uploads are automatically converted into files inside a `RoboBOM_Photos` Google Drive folder and stored as high-res thumbnail URLs in Google Sheets.
* **Touch-Swipe Lightbox:** Full-screen image viewer with keyboard/button navigation, touch swipe support on mobile, and thumbnail strips.
* **Smart SVG Fallbacks:** Components without uploaded photos render clean schematic placeholder cards.

### 👁️ Three Specialized Workspace Views
1. **Gallery Cards:** Visual hardware cards with mini photo carousels, quick `+/-` quantity steppers, engineering notes, and ranked vendor deals.
2. **BOM Table:** Clean, scannable summary table displaying Component Name, Best Price, Best Vendor, and Required Quantity.
3. **Purchase List:** Procurement matrix comparing every vendor side-by-side across columns with stock status, unit prices, required line totals, and vendor links.

### 🛡️ Offline-First Sync, Trash Recovery & JSON Backups
* **IndexedDB + 5-Second Live Polling:** Works seamlessly offline and polls the shared Google Sheet every 5 seconds when active (`visibilitychange`-aware).
* **Soft-Delete Trash & Recovery Centre:** Deleted projects and components move to a `Trash` sheet tab first—allowing one-click restoration or permanent deletion (which also moves associated Drive photos to Google Drive Trash).
* **Portable JSON Export/Import:** One-click full workspace backup and restore in `.json` format.
* **Native Mobile App Dock:** Responsive bottom navigation bar and slide-up tool sheet tailored for mobile phones and PWA installation.

---

## 🏗️ System Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│                    RoboBOM Client (index.html)                  │
│  • Tailwind CSS + Custom Chainsaw Man / Pochita Theme           │
│  • IndexedDB ('RoboBOM_DB' v2: projects & components stores)    │
│  • Service Worker ('sw.js') + PWA Manifest ('manifest.json')    │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HTTPS (GET / POST JSON)
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│              Google Apps Script Web App (Code.gs)               │
│  • LockService concurrency control (20s lock)                   │
│  • Actions: upsert_component, upsert_project, bulk_upsert,      │
│             soft_delete_*, restore_trash, permanent_delete_trash│
└───────────────┬─────────────────────────────────┬───────────────┘
                │                                 │
                ▼                                 ▼
┌───────────────────────────────┐ ┌───────────────────────────────┐
│         Google Sheets         │ │         Google Drive          │
│  • Tab 1: 'Projects'          │ │  • Folder: 'RoboBOM_Photos'   │
│  • Tab 2: 'Components'        │ │  • Public view-link image     │
│  • Tab 3: 'Trash'             │ │    hosting & trash cleanup    │
└───────────────────────────────┘ └───────────────────────────────┘
```

---

## 📁 Project Structure

To deploy RoboBOM as a full Progressive Web App, ensure the following files sit in your root directory:

```text
robobom/
├── index.html            # Complete single-file application (UI, CSS, IndexedDB, Sync Engine)
├── manifest.json         # PWA web app manifest (referenced in <head>)
├── sw.js                 # Service worker for offline asset caching
├── icon-192.png          # Android / PWA home screen icon (192×192)
├── apple-touch-icon.png  # iOS Safari home screen icon
└── Code.gs               # Google Apps Script backend (extracted from APPS_SCRIPT_CODE)
```

---

## 🚀 Setup & Deployment Guide

### Step 1: Deploy the Google Apps Script Backend
1. Create a new **Google Sheet** (this will automatically serve as your database).
2. Open **Extensions → Apps Script**.
3. Replace the default `Code.gs` content with the backend script embedded in `APPS_SCRIPT_CODE` inside `index.html`.
4. Click **Deploy → New deployment**:
   * **Select type:** `Web app`
   * **Execute as:** `Me`
   * **Who has access:** `Anyone`
5. Authorize the requested **Google Sheets** and **Google Drive** permissions.
6. Copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`).

### Step 2: Connect the Frontend
1. Open `index.html` and locate `ROBOBOM_API_URL` inside the `<script>` section:
   ```javascript
   const ROBOBOM_API_URL = '[https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec](https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec)';
   ```
2. Replace the URL with your newly deployed Apps Script `/exec` URL.

### Step 3: Host Static Files
Deploy the folder to any static host (**Netlify**, **Vercel**, **GitHub Pages**, or **Cloudflare Pages**) or run locally over HTTP/HTTPS (required for `ServiceWorker` and `IndexedDB`):

```bash
# Quick local preview using Python
python3 -m http.server 8080
```

---

## 🗄️ Google Sheets Schema

The Apps Script backend automatically initializes and formats three worksheet tabs on first request:

| Sheet Tab | Columns |
| :--- | :--- |
| **`Projects`** | `id`, `name`, `notes`, `color`, `createdAt` |
| **`Components`** | `id`, `name`, `qty`, `project`, `notes`, `storesJson`, `photosJson`, `updatedAt` |
| **`Trash`** | `id`, `type`, `recordJson`, `deletedAt` |

---

## 🔒 Security Considerations

* **Public Endpoint Access:** Because Apps Script Web Apps deployed with *"Who has access: Anyone"* accept unauthenticated `GET`/`POST` requests from any client possessing the `/exec` URL, **do not store confidential, proprietary, or sensitive financial data** in the connected spreadsheet.
* **Repository Hygiene:** Keep your production `ROBOBOM_API_URL` private or place an authenticated reverse proxy / API gateway in front of Google Sheets for multi-team production environments.

---

## 🛠️ Tech Stack

* **Frontend:** Semantic HTML5, Vanilla ES6+ JavaScript, Tailwind CSS (CDN), Custom SVG Illustrations & CSS Keyframe Animations
* **Typography:** Google Fonts (`Anton`, `Space Grotesk`, `Rajdhani`, `Inter`)
* **Local Persistence:** IndexedDB (`RoboBOM_DB` v2) + `localStorage` preferences
* **Cloud Backend:** Google Apps Script (`SpreadsheetApp`, `DriveApp`, `LockService`, `ContentService`)
