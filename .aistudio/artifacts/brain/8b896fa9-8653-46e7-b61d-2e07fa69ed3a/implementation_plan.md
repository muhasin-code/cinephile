# Cinephile — Personal Movie & Series Tracker

Cinephile is a personal, single-user cinema and series tracker built to feel like a flagship streaming service rather than a spreadsheet or admin dashboard. It connects directly to your Google Sheet via a Google Apps Script web app, enriches titles with TMDB artwork and season-specific posters, and opens instantly with curated sample data until your sheet environment variables are configured.

## User Review & Critical Decisions

> [!IMPORTANT]
> Confirmed choices from your clarification answers are locked in below and will govern both the frontend and `Code.gs`.

- **First-load behavior (Confirmed)**: Preload a rich, curated sample catalog across MCU, DCU, Star Wars, Hollywood, and Korean when `VITE_SHEETS_API_URL` is not yet configured, with a subtle status indicator showing Sample vs. Live Sheet mode.
- **Series episode progress (Confirmed)**: Add a `Progress` column directly to the franchise tabs in Google Sheets (managed automatically by `Code.gs`) so the episode progress slider syncs across devices.
- **`Code.gs` delivery (Confirmed)**: Include a complete, ready-to-paste `Code.gs` file in the project repository **and** output the full script directly in chat after the build finishes.
- **Watch Order source (Confirmed)**: Row order / `SL No` defines Watch Order on each franchise tab, while Release Order parses years and year ranges dynamically.

---

## 1. Overview & Core Concept

- **What It Does**: Lets you browse, track, rate, and plan movies, series, shorts, and specials across five franchise tabs (`MCU`, `DCU`, `Star Wars`, `Hollywood`, `Korean`) plus a dedicated `Wishlist` tab, all synchronized to a single Google Sheet.
- **Target Audience**: A single cinephile who wants a tactile, poster-first interface to manage a multi-universe watchlist without touching spreadsheet rows.
- **Key Value**: Turns a flat Google Sheet (with dynamic header mapping for Row 2 headers and Row 3+ data) into a fast, offline-resilient streaming-grade catalog with instant cached loads, optimistic updates with rollback toasts, and a shareable year-in-review Stats card.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Home**: Opens to a full-bleed ~70vh hero featuring either a currently `Watching` title or the next unwatched release, with dark gradient scrim, ambient color glow extracted from the artwork, metadata line (`year · duration · era`), and one-tap **Mark Watching** / **Mark Watched** actions. Below sit smooth scroll-snap carousels with desktop arrows and mobile swipe (**Continue Watching** with progress bars, **Up Next** across franchises, **Recently Watched**, and **From Your Wishlist**), followed by five wide cinematic franchise tiles featuring background stills, stylized wordmarks, animated progress rings, and remaining hours.
2. **Franchise View**: Opens with a themed backdrop header, large display title, and animated stats (watched count, remaining count, hours left) tinted by the franchise's accent variable. Below sits a sticky filter toolbar (Status chips, Format chips, Era dropdown, live search, Watch Order vs. Release Order toggle, and Grid vs. Timeline view switch).
   - **Poster Grid** (2–6 responsive columns): 2:3 rounded `14px` cards with spring lift/zoom, subtle desaturation on unwatched items, crisp green check badge on watched items, a Watching ribbon, and a hover overlay with details and one-tap status action.
   - **Timeline View**: Vertical watch-order list grouped under Era / Phase headings with per-era completion bars.
3. **Title Detail Drawer / Modal**: Triggered with a smooth shared-element transition from any poster card. Displays a backdrop header, synopsis, genres, TMDB rating, 3-state status selector (`Unwatched / Watching / Watched`), interactive 5-star personal rating, `Date Watched` picker, editable notes, and—for series—an episode progress slider derived from the `Details` column (e.g. `"S2, Eps 1-23"`), saved to the Sheet's `Progress` column.
4. **Wishlist**: Poster grid anchored by a prominent **Add** button that launches a TMDB search modal (type title, pick result, enter *Where to watch* and *Notes*). Each item supports **Move to a franchise** and **Mark watched**.
5. **Stats ("Wrapped")**: Animated tabular counters (titles watched, hours watched, active streak), a Recharts franchise breakdown donut chart, a decade release bar chart, a monthly activity heatmap, an explicit footnote noting how many `TBD` rows were excluded from hour math, and a downloadable PNG summary card rendered cleanly on HTML5 Canvas.
6. **Global Search & Add Title**: `Cmd/Ctrl+K` opens the command palette to jump to any title across tabs; `/` focuses search; an **Add Title** modal appends a new row to any franchise tab (with optional TMDB lookup autofill).

### Visual Identity & Theme
- **Aesthetic Direction**: Premium streaming cinema inspired by Apple TV+, Mubi, and Letterboxd—editorial restraint, rich poster photography, zero admin-dashboard clutter, and no neon/purple-blue clichés or emoji icons.
- **Dual-Theme Palette** (wired with Tailwind v4 `@custom-variant dark` and semantic CSS variables so every surface adapts cleanly):
  - *Dark (Default)*: Canvas `#0E0E10`, elevated surfaces `#17171A` and `#1F1F23`, primary text `#F4F2EE`, muted text `#9A9A9F`.
  - *Light*: Warm off-white `#F7F5F0`, elevated white/cream surfaces, crisp charcoal text.
  - *Global Accent*: Warm terracotta `#E07A5F`.
  - *Dynamic Franchise Accents* (override CSS variables per page):
    - MCU: Crimson `#E23636`
    - DCU: Electric Blue `#1E6FE0`
    - Star Wars: Gold `#FFC81E`
    - Hollywood: Amber `#F2A93B`
    - Korean: Soft Coral-Pink `#FF6B81`
- **Typography**:
  - Display & headings: **Bricolage Grotesque** (tight tracking, balanced wrapping).
  - UI & prose: **Plus Jakarta Sans** with **tabular numerals** (`tabular-nums`) for stats, counts, and durations.
  - Generated fallback poster typography: **Barlow Condensed** bold over franchise-tuned gradient tiles.
- **Atmosphere & Motion**: Subtle ~4% opacity SVG film-grain overlay, backdrop blur limited strictly to sticky navigation and modals/drawers, ambient hero glow derived from artwork palette, and Framer Motion animations honoring `prefers-reduced-motion` (staggered reveals, spring poster hover, animated progress rings/counters, shared-element `layoutId` poster-to-drawer transition, smooth route transitions).
- **Imagery Strategy**: Generate 6 cohesive, text-free cinematic widescreen stills in a single batch (1 hero atmosphere backdrop + 5 signature franchise tile backdrops for MCU, DCU, Star Wars, Hollywood, and Korean) so the site looks breathtaking immediately before any API key is entered. When `VITE_TMDB_KEY` is present, live TMDB posters (including season-specific posters parsed from `Details`) and backdrops take over and cache permanently in `localStorage`.
- **Navigation & Responsiveness**: Slim sticky top bar on desktop (wordmark, concise franchise/page links, search/command trigger, wishlist trigger, light/dark toggle, sync state) and a compact floating blurred bottom tab bar on mobile (360px–1920px responsive, ≥44px touch targets).

---

## 3. Key Product Decisions & Trade-Offs

- **Apps Script Web App + Optimistic Client Sync**:
  - *Chosen Approach*: Dynamic header-row reading (Row 2 headers, Row 3+ data across columns B onward—never hardcoded column letters) paired with `localStorage` read-through cache, background refresh, and optimistic writes with automatic rollback + toast on network/token error.
  - *Why*: Eliminates backend hosting while surviving uneven tab schemas (`Hollywood` and `Korean` having fewer columns) and ensuring instant perceived load times.
  - *Alternatives Considered*: Requiring a dedicated Node proxy server or Firebase database—rejected to honor the user's Google Sheet single-source-of-truth requirement.
- **Client-Side TMDB Cache + Styled Poster Fallback**:
  - *Chosen Approach*: Query TMDB movie/TV endpoints using parsed year hints and season numbers from `Details` (e.g. `S2` → `/tv/{id}/season/2`), cache results keyed by `title + year`, and fall back cleanly to condensed typographic gradient posters.
  - *Why*: Minimizes API quota usage and ensures zero broken or blank tiles even offline or without a key.
- **Native Canvas PNG Export for Wrapped Card**:
  - *Chosen Approach*: Draw the shareable summary card directly onto an offscreen high-DPI `<canvas>` and trigger a PNG download.
  - *Why*: Reliable across browsers, respects custom fonts and colors without DOM-cloning glitches, and avoids heavy screenshot libraries.
- **Apps Script POST Compatibility**:
  - *Chosen Approach*: Send `doPost` mutations as `text/plain` JSON payloads containing the shared-secret token so Google Apps Script web apps accept browser requests cleanly without CORS preflight failures.
  - *Why*: Apps Script does not respond to `OPTIONS` preflight requests, so standard `application/json` headers frequently fail in browsers.

---

## 4. Technical Architecture & Data Strategy

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Cinephile Web App                            │
│  ┌──────────────┐  ┌────────────────┐  ┌──────────────────────────┐  │
│  │  Top Bar /   │  │ Command Palette│  │  Detail Drawer / Modals  │  │
│  │  Mobile Dock │  │  (Cmd/Ctrl+K)  │  │  (TMDB Search, Add Row)  │  │
│  └──────┬───────┘  └───────┬────────┘  └────────────┬─────────────┘  │
│         └──────────────────┼────────────────────────┘                │
│                            ▼                                         │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │                     Views & Motion Layer                       │  │
│  │   Home   ·   Franchise (Grid / Timeline)   ·   Wishlist        │  │
│  │   Stats ("Wrapped" + Recharts + Canvas Share Card Export)      │  │
│  └─────────────────────────┬──────────────────────────────────────┘  │
│                            ▼                                         │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │              Client State, Optimistic Sync & Cache             │  │
│  │  • Franchise & Wishlist Store (rollback stack + toast queue)   │  │
│  │  • Sample Data Seed (active only when Sheet URL is unset)      │  │
│  │  • localStorage Cache (sheet snapshot + TMDB title+year cache) │  │
│  │  • Duration, Era, Season & Release-Year Parsers                │  │
│  └──────────────┬─────────────────────────────┬───────────────────┘  │
└─────────────────┼─────────────────────────────┼──────────────────────┘
                  │                             │
     GET / POST   │ (token in JSON body,        │ REST GET
   (text/plain)   │  CORS-safe)                 │ (cached per title+year)
                  ▼                             ▼
┌─────────────────────────────────┐  ┌─────────────────────────────────┐
│   Google Apps Script (Code.gs)  │  │           TMDB API v3           │
│ • doGet: dynamic Row 2 headers, │  │ • /search/movie & /search/tv    │
│   returns rows + sheetRow index │  │ • /tv/{id}/season/{n} posters   │
│ • doPost: secret check + lock   │  │ • Backdrops, overviews, genres, │
│   updateStatus, updateField,    │  │   community ratings             │
│   addTitle, addToWishlist,      │  └─────────────────────────────────┘
│   removeFromWishlist            │
│ • Auto-creates Wishlist tab &   │
│   Date Watched / Rating /       │
│   Progress columns on first run │
└─────────────────┬───────────────┘
                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│       Google Sheet (MCU, DCU, Star Wars, Hollywood, Korean,          │
│                     Wishlist — Row 2 headers, Row 3+ data)           │
└──────────────────────────────────────────────────────────────────────┘
```

### Data Model & Key Parsers
- **Catalog Entry**: `id` (tab + sheetRow), `tab`, `sheetRow`, `watchOrder` (from `SL No` or row index), `title`, `format` (`Movie | Series | Short | Special`), `details`, `releaseDate`, `duration`, `era`, `notes`, `status` (`Unwatched | Watching | Watched`), `rating` (0–5), `dateWatched` (`YYYY-MM-DD`), `progress` (episodes watched integer).
- **Wishlist Entry**: `sheetRow`, `title`, `mediaType`, `year`, `tmdbId`, `posterPath`, `backdropPath`, `overview`, `whereToWatch`, `notes`, `addedAt`.
- **Smart Parsing Helpers**:
  - *Season & Episode Parser*: Reads `"S2, Eps 1-23"`, `"Season 1 (8 eps)"`, `"Eps 1-10"`, `"S3"` to extract season number (for TMDB season poster fetching) and total episode count (for the progress slider and hours math).
  - *Duration Parser*: Parses `"148 min"`, `"2h 12m"`, `"~22 min/ep"`, `"45 min/ep"` and marks `"TBD"` or unparseable rows as skipped so Stats accurately footnotes them.
  - *Release Year Parser*: Handles single years (`"2019"`), ranges (`"2012-2013"`), full dates, and `"TBD"` for sorting and decade grouping.

### Interactive Component & State Mapping
- **Status Toggle (Hero, Card Overlay, Drawer)**: Immediately mutates local state and `localStorage` cache → emits `updateStatus` POST to Apps Script → rolls back and fires an error toast if the request fails (or keeps local change cleanly in Sample Mode).
- **Drawer Field Edits (Stars, Date Watched, Notes, Episode Slider)**: Optimistically saves `rating`, `dateWatched`, `notes`, or `progress` via `updateField`; slider completion automatically offers/marks `Watched`.
- **Wishlist Actions**: TMDB modal searches live (debounced) or accepts manual entry when no key is set → **Add** sends `addToWishlist` → **Move to a franchise** lets you pick a tab, sends `addTitle` + `removeFromWishlist` → **Mark watched** adds directly as `Watched` with today's date.
- **Add Title Modal**: Supports any franchise tab, optional TMDB autofill, format/era pickers, and validation before issuing `addTitle`.
- **Code.gs & README**: Ships with a complete `Code.gs` using `PropertiesService` (or editable constant) for the shared secret, `LockService` to prevent concurrent write collisions, automatic column/tab bootstrapping, and a concise `README.md` covering Apps Script deployment, env variables (`VITE_SHEETS_API_URL`, `VITE_SHEETS_TOKEN`, `VITE_TMDB_KEY`), and hosting deployment.

### Verification Plan
- Run production build and TypeScript checks (`compile_applet` + `lint_applet`) after implementation.
- Ensure seamless offline/unconfigured Sample Mode, dark/light theme contrast fidelity, keyboard shortcuts (`Cmd/Ctrl+K`, `/`, `Escape`), responsive behavior from mobile 360px dock to 1440px+ desktop grid, and output the complete `Code.gs` script directly in chat.
