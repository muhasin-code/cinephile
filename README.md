# Cinephile

A personal movie and series tracker designed like a midnight screening room—backed by your own **Google Sheet** (via Google Apps Script), enriched with **TMDB** artwork and metadata, and installable as a **Progressive Web App (PWA)** on Android, iOS, and desktop.

---

## Features

- **Midnight Screening Room & Matinee Themes**: Default dark slate & tungsten amber palette with a toggleable daylight **Matinee** theme, responsive rounded floating navigation bars that hide on scroll down and return on scroll up across desktop, tablet, and mobile.
- **Screening Home**:
  - **Featured Spotlight** banner for your active watching title or top queued item.
  - **Now Watching**, **To-Watch Queue**, **Next Up Across Collections**, **Recently Logged**, and **Wishlist Spotlight** horizontal rails.
- **Collections & Custom Lists**:
  - Built-in franchise/collection support (`MCU`, `DCU`, `Star Wars`, `Hollywood`, `Korean`) plus **Create / Rename / Reorder / Delete** custom lists directly from the UI (synced as tabs in your Google Sheet).
  - **Timeline** & **Grid** layouts, **Era / Phase** grouping, completion telemetry, status/format/offline/search/sort filters, and watch-order reordering synced back to Google Sheets.
- **To-Watch Queue & Order Guardrails**:
  - Cross-collection priority queue (`Queue Order`) with drag-and-drop or up/down ranking controls.
  - Built-in chronological order checks that warn when starting or queuing a later entry ahead of earlier unwatched entries in the same collection.
- **All Titles & Ready Offline Library Views**:
  - Search, filter, and batch-update (`Mark Watched`, `Downloaded`, etc.) titles across all collections at once or inspect locally downloaded media (`Ready Offline`).
- **Title Dossier Drawer**:
  - Full TMDB backdrop, poster, synopsis, cast, director, genre tags, rating, and YouTube trailer link.
  - Track `Status` (`Unwatched`, `To-Watch`, `Watching`, `Watched`), 0–5 star `Rating`, `Progress` (episode counter & season breakdown), `Date Started`, `Date Watched`, `Downloaded` state, `Tags`, `Rewatches`, `Season Logs`, and `Notes`, plus Next/Previous dossier navigation.
- **Wishlist**:
  - Search TMDB (or add manually), set priority (`High`, `Upcoming`, `Normal`), detect duplicates against existing collections, and promote titles directly into any collection tab.
- **Screening Journal & Backups**:
  - Lifetime and year-filtered viewing statistics, total runtime hours, collection/format/rating/decade Recharts visualizations, monthly viewing diary, yearly watch goal tracker, and **JSON / CSV export** plus **JSON backup restore**.
- **Offline-Ready PWA**:
  - Web App Manifest, custom app icons (`192x192`, `512x512`, maskable, and Apple touch icon), Workbox service worker caching for app assets, Google Fonts, and TMDB artwork, cached Google Sheets snapshot fallback, offline indicator pill, and an in-app **Install App** flow.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend Framework | React 19 + TypeScript |
| Build Tool & PWA | Vite 8 + `vite-plugin-pwa` (Workbox) |
| Styling & Motion | Tailwind CSS v4 + Framer Motion |
| Icons & Charts | Lucide React + Recharts |
| Backend Storage | Google Sheets + Google Apps Script (`Code.gs`) |
| Metadata & Artwork | TMDB v3 API |

---

## Project Structure

```text
cinephile/
├── Code.gs                        # Google Apps Script backend (deploy inside your Google Sheet)
├── index.html                     # Entry HTML with PWA, Apple touch, and OpenGraph tags
├── package.json                   # Scripts and dependencies
├── vite.config.ts                 # Vite + Tailwind + VitePWA manifest/service-worker config
├── .env.example                   # Template for required VITE_* environment variables
├── public/                        # Static PWA icons (icon.svg, pwa-*.png, apple-touch-icon.png)
└── src/
    ├── App.tsx                    # Root app state, routing, sheet sync orchestration & modals
    ├── main.tsx                   # React bootstrap + service worker registration
    ├── index.css                  # Dual-theme CSS variables (Midnight dark & Matinee light)
    ├── hooks/
    │   └── usePWAInstall.ts       # Standalone detection & beforeinstallprompt install hook
    ├── types/
    │   └── cinephile.ts           # TypeScript interfaces for items, wishlist, routes & sync
    ├── lib/
    │   ├── constants.ts           # Collection themes, storage keys & configuration helpers
    │   ├── export.ts              # JSON / CSV backup export & restore parser
    │   ├── parsers.ts             # Episode counts, durations, dates, progress & order checks
    │   ├── sampleData.ts          # Built-in sample catalog when Sheets isn't configured
    │   ├── sheets.ts              # Google Apps Script REST client & local snapshot cache
    │   └── tmdb.ts                # TMDB v3 search, artwork, cast, episodes & localStorage cache
    └── components/                # UI views, cards, drawers, modals, navbar & PWA install UI
```

---

## Detailed Local Machine Installation Guide

### 1. Prerequisites

Make sure the following are installed on your local machine:

- **Node.js** `v20.0.0` or newer (LTS recommended) — [nodejs.org](https://nodejs.org/)
- **npm** (bundled with Node.js; `v10+` recommended) or **Bun**
- **Git** — [git-scm.com](https://git-scm.com/)
- *(Optional for live persistence)* A **Google Account** for Google Sheets + Google Apps Script
- *(Optional for posters & cast)* A free **TMDB v3 API Key**

Verify your Node.js and npm versions:

```bash
node -v
npm -v
```

---

### 2. Clone the Repository & Install Dependencies

```bash
git clone <your-repository-url>
cd cinephile
npm install
```

*(If you downloaded the project as a `.zip` archive, extract it, open a terminal inside the extracted folder, and run `npm install`.)*

---

### 3. Set Up Google Sheets Backend (`Code.gs`) *(Optional — Skip for Sample Mode)*

If you leave `VITE_SHEETS_API_URL` blank, Cinephile runs immediately using a built-in curated sample catalog. To sync with your own live Google Sheet:

1. **Create or open a Google Sheet** containing tabs such as `MCU`, `DCU`, `Star Wars`, `Hollywood`, and `Korean` (or let `bootstrapSheet()` create missing default tabs).
   - **Row 2** must contain the column headers starting at **Column B** (`B2`).
   - **Row 1** and **Column A** should remain empty.
   - Title rows start at **Row 3** (`B3` downward).

   **Collection Tab Headers (`B2:S2`):**
   `SL No` | `Title` | `Format` | `Details` | `Release Date` | `Duration` | `Era / Phase` | `Notes` | `Status` | `Date Started` | `Date Watched` | `Rating` | `Progress` | `Downloaded` | `Queue Order` | `Tags` | `Rewatches` | `Season Logs`

   **Wishlist Tab Headers (`B2:L2`):**
   `Title` | `Media Type` | `Year` | `TMDB ID` | `Poster Path` | `Backdrop Path` | `Overview` | `Where to Watch` | `Notes` | `Added At` | `Priority`

2. Open **Extensions → Apps Script** inside your Google Sheet.
3. Delete any starter code in `Code.gs` and paste the entire contents of [`Code.gs`](./Code.gs). Save the file (`Ctrl/Cmd + S`).
4. Go to **Project Settings** (gear icon on the left) → scroll to **Script Properties** → click **Add script property**:
   - **Property**: `SHEETS_TOKEN`
   - **Value**: A strong random secret string (e.g. generated via `openssl rand -hex 24`). Save this exact string for `VITE_SHEETS_TOKEN`.
5. Return to the **Editor**, select `bootstrapSheet` in the function dropdown in the top toolbar, and click **Run**.
   - Grant Google Sheets permissions when prompted *(click Advanced → Go to project if Google shows the unverified app screen for your personal script)*.
   - `bootstrapSheet()` automatically creates any missing tabs (`Wishlist`, etc.) and appends any missing tracking columns without overwriting existing rows.
6. Click **Deploy → New deployment**:
   - Select type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Click **Deploy** and copy the generated **Web app URL** (`https://script.google.com/macros/s/.../exec`).

> **Note:** Whenever you update `Code.gs` in the future, always use **Deploy → Manage deployments → Edit (pencil icon) → Version: New version → Deploy** so the live Web App picks up your edits.

---

### 4. Obtain a TMDB v3 API Key *(Optional — Skip for Typographic Posters)*

1. Sign in or create a free account at [themoviedb.org](https://www.themoviedb.org/).
2. Navigate to **Settings → API** (`https://www.themoviedb.org/settings/api`) and request/create a Developer API key.
3. Copy the **API Key (v3 auth)** string (do not use the longer v4 Read Access Token).

> When `VITE_TMDB_KEY` is omitted or a title has no match, Cinephile automatically generates editorial typographic posters styled for each collection.

---

### 5. Configure Local Environment Variables

Create a `.env` file in the project root by copying `.env.example`:

**macOS / Linux:**
```bash
cp .env.example .env
```

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

Open `.env` and fill in your values:

```env
# Google Apps Script Web App URL (deployed from Code.gs)
VITE_SHEETS_API_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"

# Shared secret token matching Script Properties -> SHEETS_TOKEN
VITE_SHEETS_TOKEN="your-shared-secret-token"

# TMDB v3 API Key
VITE_TMDB_KEY="your-tmdb-v3-api-key"
```

> Never commit `.env` to version control (it is excluded via `.gitignore`). Because Vite exposes `VITE_*` variables to the client bundle, only use this personal `SHEETS_TOKEN` in private/personal deployments.

---

### 6. Start the Local Development Server

```bash
npm run dev
```

Vite starts the local server on **port 3000**:

- Open **`http://localhost:3000`** in your browser.
- To test from another device (such as your phone on the same Wi-Fi network), check the Network URL printed in the terminal (e.g. `http://192.168.x.x:3000`)—note that full browser PWA install prompts require HTTPS or `localhost`.

---

### 7. Verify TypeScript & Build for Production

Run the type-checker and build pipeline before deploying:

```bash
npm run lint     # Runs tsc --noEmit
npm run build    # Outputs optimized production bundle + service worker into dist/
npm run preview  # Serves the built dist/ bundle locally to test production & PWA behavior
```

To remove build artifacts cleanly:

```bash
npm run clean
```

---

## Deploying & Installing as a Mobile / Desktop App (PWA)

### Deploy the Web App

Deploy the `dist/` output to any HTTPS static host (**Vercel**, **Netlify**, **Cloudflare Pages**, **Firebase Hosting**, or **GitHub Pages**):

- **Build command**: `npm run build`
- **Output directory**: `dist`
- **Environment variables**: Add `VITE_SHEETS_API_URL`, `VITE_SHEETS_TOKEN`, and `VITE_TMDB_KEY` in your host's project settings before building.

### Install on Mobile or Desktop

Once hosted over HTTPS (or tested locally on `http://localhost:3000`):

- **Android (Chrome)**: Open your deployed URL → tap **Install App** in the header/footer (or tap **⋮ → Add to home screen → Install**).
- **iPhone / iPad (Safari)**: Open your deployed URL → tap **Share** → **Add to Home Screen**.
- **Desktop (Chrome / Edge)**: Click the **Install** icon in the address bar or **Install App** in the Cinephile header/footer.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd / Ctrl + K` | Open the global Command Palette search |
| `/` | Focus quick search on collection/library views, or open Command Palette |
| `Esc` | Close active drawer, modal, or command palette |
| `←` / `→` | Step to Previous / Next title inside the Title Dossier drawer |

---

## Troubleshooting

- **`Unauthorized` error from Google Sheets**: Confirm `VITE_SHEETS_TOKEN` in `.env` matches `SHEETS_TOKEN` in Apps Script **Project Settings → Script Properties** with no extra spaces.
- **CORS / 401 / HTML login page returned by Apps Script**: Ensure the Web App deployment is set to **Execute as: Me** and **Who has access: Anyone**, and that you re-deployed a **New version** after editing `Code.gs`.
- **Port 3000 already in use**: Stop the other process using port 3000 or run `npx vite --port 3001` for a temporary port.
- **Service Worker serving stale assets in local dev**: Hard-refresh (`Cmd/Ctrl + Shift + R`) or unregister the worker under **DevTools → Application → Service Workers**.
- **TMDB images or metadata missing**: Confirm you pasted the **v3 API Key** (32-character hex string) rather than the v4 Bearer Read Access Token.

---

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
