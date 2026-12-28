# Chronica — Interactive Atlas of World History (1500–2026)

A museum-grade, light-theme **Interactive Timeline of World History** built with semantic HTML5, modern CSS3, Vanilla ES6+ JavaScript modules, and native Browser APIs — zero frontend frameworks or CSS libraries.

## Features

- **197 Curated Historical Events (1500–2026)** parsed from `data/Timeline.txt` and enriched into `data/seed.json` with eras, categories, regions, landmark indicators, tags, and accurate coordinates.
- **Three Interactive Exploration Modes**:
  - **Vertical Spine View** — alternating dual-column archival timeline (responsive single-rail on mobile) with era banners, watermark numerals, and `IntersectionObserver` scroll reveals.
  - **Horizontal Gallery Rail** — smooth side-scrolling exhibition deck with mouse-wheel horizontal panning, arrow navigation, and progress bar.
  - **Interactive World Map** *(Leaflet)* — color-coded historical pins filtered live by era, category, region, search, or year range.
- **Interactive Canvas Density Scrubber** — click or drag across the 5-year histogram covering 1500–2026 to jump straight to any era or turning point.
- **Hero Celestial Meridian Canvas** — subtle animated light-theme backdrop with a rotating featured landmark dossier card.
- **Slide-Over Event Dossier Drawer** — mini locator map, bookmarking, explored status tracking, personal auto-saving archival notes (`localStorage`), one-click citation copy, related events, and `←` / `→` / `Esc` navigation.
- **Guided Tour Story Mode** — hands-free chronological playback with progress bar and play/pause/skip controls.
- **Full Power Filtering** — instant highlighted search (`/` or `Ctrl+K`), era pills, topic chips, region dropdown, dual-thumb year range slider, landmark & bookmarked filters, and chronological sort toggle.
- **Custom Event Creator & FileReader Import** — add your own events via modal or upload `.txt`/`.json` files on `pages/about.html`, plus full JSON backup export and reset.
- **Historical Insights Dashboard (`pages/analytics.html`)** *(Chart.js)* — interactive visualizations of density by quarter-century, themes, regions, and era composition.
- **Subtle Web Audio Feedback** — optional synthesized chimes/ticks toggled from the header.

## Project Structure

```
.
├── index.html             # Main timeline, horizontal rail & world map
├── pages/
│   ├── analytics.html     # Chart.js insights dashboard
│   └── about.html         # Methodology, shortcuts & FileReader importer
├── css/
│   ├── style.css          # Light archival editorial design system
│   └── responsive.css     # Media queries only
├── js/
│   ├── app.js             # Entry point, controller, Canvas, Audio, Tour, Charts & Map
│   ├── storage.js         # localStorage persistence helpers
│   └── ui.js              # XSS-safe DOM rendering utilities
├── assets/
│   ├── images/
│   │   └── compass-rose.svg
│   ├── icons/
│   │   └── favicon.svg
│   └── fonts/
│       └── README.md
├── data/
│   ├── Timeline.txt       # Original raw dataset (verbatim)
│   └── seed.json          # Structured, geocoded 197-event archive
├── netlify.toml
├── vercel.json
└── .gitignore
```

## Running Locally

Because ES6 modules (`type="module"`) and `fetch()` require HTTP, serve the directory with any static server:

```bash
# Python 3
python -m http.server 8000

# OR Node
npx serve .
```

Then open `http://localhost:8000` in your browser. (VS Code **Live Server** also works cleanly.)

## Library Exceptions

In accordance with the frontend specification, only two lightweight single-purpose libraries are used:
1. **Leaflet** (interactive maps in `index.html`)
2. **Chart.js** (visual analytics in `pages/analytics.html`)
