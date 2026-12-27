# PM Playbook — Vol. 01

**Live site:** https://ytsaxena.github.io/pm-playbook/ (GitHub Pages, served from `main` of this repo; `.nojekyll` keeps `_cZxI5FkhWk.jpg` from being ignored).

A standalone, responsive video carousel for **IT Wale Bhaiya** featuring six videos on SQL, AI, no-code and app growth. Every card's **thumbnail**, **title** and **"Watch on YouTube"** link open the video directly on YouTube in a new tab.

## Run it

No build step or dependencies — it's plain HTML, CSS and JS.

- **Quickest:** double-click `index.html` to open it in a browser.
- **Local server** (optional, mirrors production):

  ```bash
  cd youtube-carousel
  python3 -m http.server 8000
  # open http://localhost:8000
  ```

## Files

```
youtube-carousel/
├── index.html          # page markup, all 6 video cards, hero, about section, footer
├── styles.css          # design tokens, layout, responsive breakpoints, motion rules
├── app.js              # carousel pages, filters, drag, autoplay, keyboard + a11y logic
├── assets/
│   ├── <videoId>.jpg   # locally hosted YouTube thumbnails (one per video)
│   └── fonts/          # self-hosted woff2 fonts (Bricolage Grotesque, DM Sans, Space Mono)
├── linkedin/
│   ├── PM-Playbook-Vol-01-LinkedIn-Carousel.pdf   # ready-to-upload 9-slide document post (1080×1350)
│   ├── caption.txt     # ready-to-paste post text (plus a links-in-first-comment variant)
│   ├── slides.html     # editable source for the PDF slides
│   └── slides.css      # styling for the slides
└── README.md
```

## Posting the carousel on LinkedIn

LinkedIn carousels are **document posts** — a PDF that people swipe through. The `linkedin/` folder has everything ready:

1. On LinkedIn, click **Start a post**.
2. Click **Add a document**, choose `linkedin/PM-Playbook-Vol-01-LinkedIn-Carousel.pdf`, and set the document title to something like `PM Playbook Vol. 01 — The modern PM's binge-watch`.
3. Paste the post text from `linkedin/caption.txt`, then **Post**.

The PDF is 9 slides at 1080×1350 (4:5 portrait, the size LinkedIn recommends for document posts), ~1.9 MB, well under LinkedIn's 100 MB / 300-page limits.

**Important:** LinkedIn shows PDF pages as images, so links inside the document are **not clickable**. That's why every slide shows the readable short URL and the post text carries all six clickable links. If you'd rather keep links out of the post body, use the links-in-first-comment variant in `caption.txt`.

### Editing and re-exporting the slides

Open `linkedin/slides.html` in Chrome to preview (slides stack vertically at 1080×1350). After editing, export a new PDF:

- **With Chrome's print dialog:** `Cmd/Ctrl + P` → Destination **Save as PDF** → Margins **None** → enable **Background graphics** → Save. (One slide per page; 9 pages.)
- **One-liner with Playwright/Puppeteer:** call `page.pdf({ path, printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } })` after `page.emulateMedia({ media: 'print' })`.

To change wording on a slide, edit the text directly in `slides.html`; colors and sizes live in `slides.css`.

Everything is self-contained: fonts and thumbnails are served locally, so the page works offline and has no third-party requests.

## Featured videos

| # | Video | Category | Link |
|---|-------|----------|------|
| 1 | SQL for Product Manager (Part 1) | SQL | https://youtu.be/gPesA9o3rsE |
| 2 | SQL for Product Manager (Part 2) | SQL | https://youtu.be/H0fa7mZKv6s |
| 3 | AI PM Roadmap 2026–2027 | AI & career | https://youtu.be/_cZxI5FkhWk |
| 4 | Best YouTube Channels to Learn Product Management in 2027 | AI & career | https://youtu.be/mf8Bs1UD0qk |
| 5 | n8n Tutorial for Beginners | No-code | https://youtu.be/W7_RNmzrPdI |
| 6 | How to Get Millions of Downloads on Google Play (ASO) | App growth | https://youtu.be/Rnx3D_TOWwo |

## Features

- **Three clickable targets per card** — thumbnail, title and the explicit "Watch on YouTube" link — all with `target="_blank"` + `rel="noopener noreferrer"` and screen-reader hints.
- **Carousel** — native CSS scroll-snap track with live range counter (`01–02 / 06`), dynamic page dots, prev/next buttons, mouse drag-to-scroll (with click suppression after a drag) and touch swipe.
- **Category filters** — All, SQL, AI & career, No-code, App growth. Page count, dots and counter recompute for the filtered set.
- **Auto-play** — advances every 5.6 seconds, only while the carousel is on screen (IntersectionObserver). Automatically holds on hover, keyboard focus, drag, and when the tab is hidden. Users can pause/resume with the toggle.
- **Keyboard** — when the carousel is focused: `←` / `→` previous/next, `Home` first, `End` last. Skip link jumps straight to the playlist.
- **Reduced motion** — auto-play and ticker animation default to off (`prefers-reduced-motion`); the user can still start auto-play manually.
- **Responsive** — 1, 2 or 3 cards per view depending on the track width (CSS container-query units + JS measurement), tested from 320px to 1920px.

## Customizing

### Swap or add a video

1. Find the card in `index.html` (`<article class="video-card" data-category="…">`), or duplicate one.
2. Update the `<img>` `src`/`alt`, the duration badge, category pill, episode label, `<h3 class="card-title">` text and description.
3. Replace all **three** `href="https://youtu.be/…"` values in that card (thumbnail link, title link, watch link) and keep their `aria-label`s in sync.
4. Save the thumbnail as `assets/<videoId>.jpg` (maxresdefault is ideal, 16:9).
5. Update the filter chip counts (`.chip-count`) in `.filter-row` if the number of cards changed. The counter text in the markup is just the pre-JS fallback; it is recalculated on load.

### Add a new category

Add a button in `.filter-row`:

```html
<button class="filter-chip" type="button" data-filter="design" aria-pressed="false">
  Design <span class="chip-count">1</span>
</button>
```

then give matching cards `data-category="design"`. Filtering, dots and the counter are wired from `data-filter` / `data-category` automatically. The `<span class="chip-count">` badges are static text in the markup, so update them (and the "All videos" total) by hand when you add or remove cards.

### Look & feel

Colors, radii, fonts and spacing live at the top of `styles.css` under `:root`:

| Token | Value | Used for |
|-------|-------|----------|
| `--paper` | `#F3EFE4` | Page background |
| `--ink` | `#111114` | Text, borders, dark surfaces |
| `--lime` | `#D7FF3F` | Highlights, active states, ticker |
| `--cobalt` | `#2B46FF` | Links, accents, host section |
| `--orange` / `--pink` | `#FF7A45` / `#FF9BC8` | Category pills, decorative accents |

### Auto-play timing

Change `AUTOPLAY_MS` near the top of `app.js` (default `5600` milliseconds).

## Notes

- Thumbnails are YouTube video artwork and remain the property of their respective creators; they're cached locally for reliable loading.
- Titles, durations (`1:50:34`, `22:01`, `21:12`, `10:06`, `1:08:22`, `59:18`) and the channel handle (`@ITwalebhaiya`) were verified against YouTube at build time. Descriptions on the cards are short editorial summaries.
