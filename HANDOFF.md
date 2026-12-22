# The Dalwadi Foundation - Project Handoff

_Last updated by Claude at the end of a working session. This document is self-contained: a new chat should be able to pick up the project from this file plus the project zip alone._

---

## 0. Start here (for the next chat)

1. **Upload the project zip** and say: _"Read HANDOFF.md, then help me continue."_
2. The assistant's first move should be to read this file, then `npm install` + `npm run build` to confirm the project still builds before changing anything.
3. **Current state:** the GitHub↔Cloudflare connection is fixed - the Pages project was recreated, it builds from Git, and the CSS-columns revert is live. The active items now are (a) **fix the staff sign-in** (Google OAuth is returning `Error 401: invalid_client` - see §10) and (b) **set the live site font to IBM Plex Serif** through the staff portal (see §10, "KV stores content wholesale"). See §11 for the full TODO list.

---

## 1. What this is

A cinematic one-page landing site for **The Dalwadi Foundation**, a nonprofit organized around four "pillars." The bottom navigation bar is the literal *foundation*; on load, a splash screen ("The Dalwadi Foundation" + logo) slides down into that bar, and four **pillar columns** rise from it. Clicking a column sinks it to reveal a card with copy and a link to the partner organization.

**The four pillars and their partners (URLs confirmed correct):**

- **Art** (Community & Art) → House of Devi - `https://www.houseofdevi.org`
- **Water** (Water Access) → charity: water - `https://www.charitywater.org`
- **Education** → Conrad N. Hilton College, University of Houston - `https://www.uh.edu/hilton-college/`
- **Domestic Safety** → Daya (`https://www.dayahouston.org`) + Houston Area Women's Center (`https://www.hawc.org`)

**Key facts**

| | |
|---|---|
| GitHub repo | `rainpurl/dalwadifoundation` (private) |
| Staging URL | `dalwadi-org.katr.es` |
| Production URL (later) | `dalwadi.org` |
| Owner / sign-in | `pjbrahm369@gmail.com` (built into the code as the permanent owner; can't be removed) |
| Cloudflare KV namespace | `dalwadi` (bound to the Functions as `DALWADI_KV`) |
| Workflow | **No terminal** - everything via github.com (web UI) + the Cloudflare dashboard |

---

## 2. Tech stack & architecture

- **Astro 4.16.18**, `output: 'static'` - the public site is fully static HTML/CSS/JS. Builds with `npm run build` → `dist/`.
- **Cloudflare Pages** hosts the static site. **Cloudflare Pages Functions** (the `functions/` folder) run the dynamic layer.
- **Cloudflare KV** (`DALWADI_KV`) is the CMS store: staff edits to pillar copy, About/Contribute text, the team list, the font, the logo, and the authorized-user list all live here and override the built-in defaults at runtime.
- **Google OAuth** gates the staff portal. Only Google accounts on the authorized list (owner is always allowed) can sign in.
- Two layers, deployable independently:
  1. **Public site** - static, works with zero configuration.
  2. **Staff portal** - needs a Google OAuth app, the KV binding, and secrets (see §6) before it functions.

**How content flows:** the page ships with default copy baked in from `src/data/`. The three public pages (`/`, `/about/`, `/contribute/`) go through small Pages Functions (`functions/index.js`, `about.js`, `contribute.js`, all using `functions/_lib/page.js`) that put the saved content into the HTML as it is served: a JSON tag (`id="dalwadi-content"`) for the scripts, plus the plain text written straight into the markup. `src/scripts/live.ts` then patches the rest (rich text, team, About sections, added links) into elements tagged `data-c` / `data-p` / `data-plink` / `data-href`, and applies the saved **font** and **logo**, from that JSON tag with no request. Where the tag is missing (local `astro dev`, or the server step failed) it falls back to fetching `/api/content` as before. See the 2026-12-04 (first visits) changelog. So text/font edits made in the portal appear on the live site immediately - **but** a brand-new pillar *column* only appears after a rebuild, because the columns are generated at build time from `src/data/pillars.ts`. **Important:** see §10 on how KV content is served *wholesale*, which affects whether edits to baked defaults ever show.

---

## 3. File map

**Config / docs**
- `package.json`, `package-lock.json` - deps (just `astro`; Three.js was removed, see §9)
- `astro.config.mjs` - `site: 'https://dalwadi.org'`, static output
- `SETUP.md` - the original step-by-step deploy guide (some dashboard labels in it are outdated - trust §5)
- `README.md`, `HANDOFF.md` (this file)

**Pages - `src/pages/`**
- `index.astro` - the landing page (columns + foundation + brand + phone modal); imports the client scripts
- `about.astro` - About page + pillar cards + staff bio cards
- `contribute.astro` - Support page + full-bleed donation embed
- `staff/index.astro` - staff sign-in / portal entry

**Layouts - `src/layouts/`**
- `Base.astro` - landing layout (loads the IBM Plex Serif webfont, weights 300-700)
- `Page.astro` - sub-page layout (persistent nav; same font link)

**Components - `src/components/`**
- `Towers.astro` - the four pillar columns (**CSS 3D prism**, see §9). Each panel now has title + body + links (no eyebrow).
- `Foundation.astro` - the bottom "foundation" navbar (logo center, About left, Support right)
- `Brand.astro` - logo mark + wordmark (splash and navbar)
- `BackButton.astro` - sub-page back button
- `ui/` - accessible text, button and form pieces for new content (see `ui/README.md`)

**Client scripts - `src/scripts/`**
- `stage.ts` - landing intro timeline + pillar open/close + **the cursor-turn/glare logic** (`--ry` / `--shine`)
- `metal.ts` - the shimmering "metal" button cursor effect
- `live.ts` - patches CMS content (copy, links, font, logo) from `/api/content` into the page
- `portal.ts` - the staff portal UI (four tiles: Pillars, About, Contribute, Dev tools). The Dev-tools **font picker is now a free-text Google-Font name box** (was a dropdown).

**Styles**
- `src/styles/global.css` - all styling (root variables, columns/faces, foundation bar, portal, mobile)

**Data (defaults) - `src/data/`**
- `pillars.ts` - the four pillars + partner links (no `eyebrow` field)
- `site.ts` - About copy, the team list, Contribute copy + donate link + contact email

**Functions (server) - `functions/`**
- `_lib/auth.js` - OAuth + session helpers (`requireUser`, etc.)
- `_lib/kv.js` - KV read/write helpers (`getContent` returns KV content **wholesale** - see §10)
- `_lib/defaults.js` - **fallback copy of the content** the API serves; mirror of `src/data/` + the default font + the immutable owner (keep in sync - see §10)
- `_lib/respond.js` - JSON/redirect response helpers
- `api/auth/login.js`, `callback.js`, `me.js`, `logout.js` - the Google sign-in flow (`/api/auth/callback` is the OAuth redirect target)
- `api/content.js` - GET/PUT the site + pillar content (the CMS)
- `api/users.js` - manage the authorized-user list
- `api/logo.js` - serves an uploaded logo at `/api/logo`
- `api/status.js` - powers the Dev-tools status dots (see §5); requires sign-in

---

## 4. Current state (as of this handoff)

**Deployment is unblocked.** The Cloudflare Pages project was deleted and recreated, it's connected to Git and building again, and the **CSS-columns revert is live** (`src/scripts/towers3d.ts` was deleted on github.com; the `three` dependency is gone; build is green and homepage JS is ~4.4 kB gzipped, down from ~117 kB on the old WebGL version).

**This session's changes.** Twelve batches; all still need pushing (see the note below). Newest first.

**Batch 12 - polish pass (impact button, Support carousel, mobile pillars, custom cursor):**

- **On-brand glass cursors (arrowhead).** The site uses a custom cursor set drawn to match the brand (blue / silver, reflective glass): a sharp, **notched arrowhead** pointing up-left, fairly upright (~30 degrees off vertical), with a moderate back-notch (tuned between a flat triangle and a deep barb), with a chrome-silver top highlight, a navy glass edge, and a soft drop shadow so it reads on both the light sky and the dark navy areas. Two files in `public/`: `cursor.png` (the default, ~25x30, hotspot at the tip `3 3`) and `cursor-link.png` (a brighter "lit" version). `global.css` sets `html{ cursor: url('/cursor.png') 3 3, auto; }`, and a rule near the end of the file gives every clickable (`a, button, summary, [role="button"], .metal, .rt-btn, .gthumb__x`) the `cursor-link.png` variant in place of the OS hand, while `input, textarea, [contenteditable]` keep a normal text caret. To reshape it, edit `CANON` (the upright arrowhead polygon), `TILT` (degrees off vertical), and the palette in the cursor generator, then re-export both PNGs at ~24px tall.
- **Partner-link hover/click colours.** Each pillar's partner button(s) turn a brand colour on hover and click while keeping the metallic shine (only the gradient, plus the text colour where the fill is dark, change; the bevel / shimmer / lift are untouched). House of Devi -> warm beige, charity: water -> #ffd53b (yellow), Hilton College -> #c8102e (red, white text), Daya -> #8a1553 (deep magenta, white text), HAWC -> #6c2c91 (purple, white text). Rules live in `global.css` just after the `.metal` block, keyed by `.tower[data-pillar="..."] .tp__actions a.metal:first-of-type` (plus `:nth-of-type(2)` for HAWC, safety's second link).
- **Team headshots are uploaded, not linked (stored like gallery photos).** In the staff portal's About tile, each team member's photo is a file picker (not a URL field). On selection the image is converted in the browser (`toAvif`: AVIF where supported, then WebP, then a resized JPEG, shrunk to ~400px), uploaded to KV via `POST /api/headshot`, and the returned small URL `/api/headshot/<id>` is stored in `team[i].photo`. The About page renders it through `<img src>` (works for these URLs and any old `http`/data URLs still in the data). This mirrors the photo gallery's blob approach: an earlier version embedded the image as a data URL inside the content, which broke on the live site, so it was moved to blob storage and the content now holds only a tiny URL. A small circular preview and a Remove button sit beside the picker. Code: `renderTeam` + `uploadHeadshot` in `portal.ts`; `toAvif` (optional `maxDim`, a resized-JPEG fallback, and an `onFail` callback the uploader uses to reject formats the browser cannot read, e.g. iPhone **HEIC**, with a clear message). Backend: `functions/api/headshot.js` (staff-only POST), `functions/api/headshot/[id].js` (public GET, cached hard), and `putHeadshotBlob`/`getHeadshot`/`deleteHeadshotBlob` in `kv.js` (blob in `hs:<id>`, content-type in KV metadata). Note: replacing or removing a headshot leaves the old blob orphaned in KV (small, harmless); a cleanup pass could be added later.
- **Staff portal uses the system cursor.** Per request, the glass cursor is disabled on `/staff`. `src/pages/staff/index.astro` carries a `<style is:global>` block (`html{ cursor: auto !important }` plus `cursor: pointer` for clickables) that Astro emits only on the staff route, so the portal shows the normal OS arrow/hand and the public pages are unaffected.
- **Zeffy donation frame keeps its own cursor (cannot be changed).** The embed is a cross-origin `<iframe>` served from Zeffy's own domain; browser security forbids the parent site from styling anything inside it, including the cursor. So over the donation form the visitor sees Zeffy's default cursor, not the glass arrowhead. There is no fix that preserves a working form (an overlay to "paint" a cursor on top would block clicks from reaching the iframe). Touch devices have no cursor at all, so this is desktop-only and cosmetic.
- **"Our impact" button** was enlarged again (`.impact-btn` font-size 1.05rem, roomier padding) and `.tp__actions` is now a centered column so the button always sits on its own line with the partner link(s) stacked beneath it.
- **Support-page carousel is now truly infinite.** It was two copies scrolled by -50%, which left a gap whenever one copy was narrower than the screen. `buildImpactStrip` now repeats the number cards until they exceed ~1.3x the viewport, duplicates that unit, and `measureStripShift` sets `--istrip-shift` to the exact pixel distance to the second copy (re-measured on `fonts.ready`, rebuilt on resize) so the keyframe loops with no gap or jump.
- **Mobile pillars are tall again.** The `<=560px` block was capping `--th` at `clamp(150px, 32svh, 270px)`; it is now `clamp(300px, 75svh, 760px)` so the columns rise to ~75% of the screen height on phones. Mobile width/depth and all other behaviour unchanged.

**Batch 11 - cross-browser hover fix, faster loads, no stale-version flash:**

- **Hover/tilt now works on Chromium laptops.** Chrome and Edge on a touchscreen laptop report touch as the *primary* pointer, so the old `(hover: hover) and (pointer: fine)` test was false and the site fell back to tap-to-open with no hover and no cursor-follow (it looked like a half-mobile view). `stage.ts` now uses `(any-hover: hover) and (any-pointer: fine)`, which is true whenever a mouse or touchpad is present even alongside a touchscreen, so laptops get the full desktop behaviour in every browser. Firefox was unaffected because it already reported the mouse as primary.
- **Tap-to-open is decoupled from hover capability (follow-up fix).** The broader `any-hover/any-pointer` test above is also true on iPads and some phones (they advertise stylus/trackpad support), which wrongly classified those touch devices as hover-desktops, so the tap handler (gated on `!hoverCapable`) never attached and tapping a pillar did nothing, the centered modal card never appeared. `stage.ts` now derives a separate `touchCapable` from `navigator.maxTouchPoints` / `ontouchstart`, and attaches the tap handler when `touchCapable || !hoverCapable || reduce`. So every touch device gets tap-to-open (and the modal when `isPhone()`), reduced-motion users (who skip the hover-tilt pass) can still open pillars, and a hover-only desktop is the only configuration that stays hover-only, exactly as before. The hover-tilt pass is unchanged (`hoverCapable && !reduce`); a touchscreen laptop simply gets both.
- **Loads are faster and the old/default version no longer flashes.** A small boot script in both layout heads (`Base.astro`, `Page.astro`) runs once on a full load: it applies the cached font before first paint (so return visitors never see the Cormorant default flash) and kicks off the `/api/content` request immediately so it overlaps the JS bundle download. `live.ts` now caches the fetched content in `localStorage` (`dalwadi-content`) and, on every page load and in-site navigation, applies the cached copy instantly (correct font + copy with no wait) and then refreshes from the network in the background, updating and re-caching if anything changed. The content API stays `no-store`, so edits remain fresh; the cache just removes the visible gap. Net effect: repeat visits and navigation are instant and never show defaults; a brand-new device's first-ever visit still waits on the network (now started earlier), and if the font was changed away from Cormorant, only that first-ever visit briefly shows Cormorant before the fetch lands. Baking the chosen font as the default, or moving the pages to server-side rendering, would remove even that last gap.

**Batch 10 - per-pillar Impact subpage, Announcements bar, studio credit, page copyright:**

- **Each pillar has an "Our impact" button.** The partner links are now silver (`.metal .metal--sm`) and the impact button is the blue one (`.metal .metal--dark .metal--sm`), in `.tp__actions` in `Towers.astro`. Clicking it opens an impact "subpage": `stage.ts` adds `.is-impact` to `.app`, flies the other three columns out to the sides (`.fly-l` / `.fly-r`), centers the chosen column, and reveals a `#impact` overlay with that pillar's title, body, and a spread of cards that animate in with a stagger. The "Our impact" button sits slightly larger than the other small buttons (`.impact-btn` bumps the `metal--sm` size). While the subpage is open the site title (`.wordmark`) is hidden (it could overlap the pillar title), and the close control is a slightly larger blue back button (`.metal .metal--dark .metal--back`) in the top-left corner (not a silver close x). Close via that back button, Escape, or navigating away.
- **The Support page shows a horizontal carousel of the number cards.** `live.ts` (`buildImpactStrip`) mirrors every pillar's number cards (text cards are skipped) into `#impact-strip` at the bottom of the Support page, smaller and all the same fixed height, rendered twice for a seamless loop. It scrolls at the same speed as the About gallery by sharing the `--gallery-dur` variable (so `loadGallery` now also runs on Support, just to set that speed). The Zeffy iframe was shortened to make room (116px on desktop), and the strip is hidden on phones (<=640px) so the donation form keeps its space. The exact choreography (the chosen pillar is currently mostly covered by a near-opaque overlay so the cards stay readable) is the part most worth tuning live; the data and editing are solid.
- **Impact cards are editable per pillar in the Pillars tile.** Each pillar block now has an "Impact cards" section with two kinds of card: number cards (a stat plus a label, e.g. "12" / "Communities with clean water") and text cards (a paragraph). Add via "+ Number card" / "+ Text card", remove per row. Stored as `pillar.impact` (an array of `{stat,label}` or `{text}`). Defaults seeded in `pillars.ts` and `defaults.js` with placeholder numbers (edit before launch). The cards are baked hidden per column (`.tower__impact`), rebuilt by `live.ts` from saved data, and cloned into the overlay on open.
- **Announcements bar.** A new "Announcements" tile (text + optional link) saves to `settings.announcement = {text, href}`. `live.ts` fills `#announce`, a fixed bar across the very top edge of the homepage (hidden when the text is empty; the whole bar links out when a URL is given). Hidden automatically while the impact subpage is open.
- **Studio credit.** A subtle, link-styled-as-text line "built by STUDIO KATRESAI" sits at the very bottom of the staff portal, linking to https://katr.es (muted, no underline until hover).
- **Page copyright.** "(c) Dalwadi Foundation [year]" at the bottom of the About page (normal flow, above the navbar) and the Support page (a fixed strip on the dark background just above the navbar; the Zeffy iframe was shortened by 30px to make room). The year is baked at build and refreshed to the runtime year by `live.ts` (`.cr-year`), so it stays correct without a rebuild.

**Why the content API needed no change:** impact lives inside `pillars`, the announcement inside `settings`, and About sections inside `about`, all of which `functions/api/content.js` already passes through wholesale.

**Batch 9 - gallery refinements, custom About sections with rich text:**

- **Galleries are centered in the side whitespace** (not flush to the edges): each column's left/right offset is `calc((100vw - 720px) / 4 - var(--gallery-w) / 2)`, i.e. midway between the screen edge and the 720px centered copy. They stay hidden at and below 1200px, so they never appear on phones or tablets.
- **Carousel content is standardized at 30 tiles (15 per side) and loops seamlessly.** `live.ts` now caps real photos at 30, splits them across the two sides (so the same photo never shows on both), and pads each side to 15 with silver/blue filler tiles (`.gph`); tiles are shuffled so photos and filler intersperse. Each side renders its 15-tile set twice and scrolls `translateY(0 -> -50%)`, which loops forever with no seam. Because 15 tiles is taller than the viewport, a photo is never on screen at the same time as its duplicate (the old visible-duplicate problem is gone). Photos are spaced further apart (bigger `gap`). NOTE: with few or no photos the columns are mostly/all filler squares by design; add photos to replace them.
- **Staff can add custom rich text sections to the About page.** The About tile has a "Custom sections" manager: each section has an optional heading and a contenteditable body with a small toolbar (Bold, Italic, Underline, Link, Unlink). Formatting uses `document.execCommand` with `styleWithCSS` off, so it produces tags (`<b> <i> <u> <a>`), not inline styles. Sections are stored in `about.sections` (the content API already passes the whole `about` object through, so no API change was needed) and rendered on the About page after the intro by `live.ts`. Rendering is sanitized through an **inert DOMParser** whitelist (keeps only `b/strong/i/em/u/a/p/br/span`, drops every attribute except an http(s)/mailto `href`, and forces `target=_blank rel=noopener` on links); DOMParser is used specifically because it does not run scripts or fire image/onerror loads while parsing untrusted HTML. Sections have no baked default, so like the team list they appear once `live.ts` runs.

**Batch 8 - pillar label wrapping, adjustable carousel speed:**

- **Long pillar labels wrap to two lines.** `.tower__name` lost `white-space: nowrap` and gained `max-width: calc(var(--tw) - 14px)` with `text-align: center`, `line-height: 1.12`, and `overflow-wrap: break-word`, so a label that is too wide wraps within the tower face instead of overflowing. The mobile rule (the rotated vertical label, <=700px) explicitly keeps `white-space: nowrap` and `max-width: none`, since wrapping vertical text would look wrong.
- **Carousel scroll speed is staff-adjustable, with a faster default.** The side galleries scrolled too slowly. The track duration is now `var(--gallery-dur, 55s)` (was a fixed 85s; the right side is still 1.2x), so the default is already faster, and it can be tuned without code changes. The value (seconds per loop, lower is faster, clamped 10-180) lives in KV `gallery-speed`. `/api/gallery` GET now also returns `speed`; a POST with a JSON `{ "speed": N }` body and no file sets it (staff only, alongside the existing multipart photo upload). `live.ts` reads it and sets `--gallery-dur` on the page. The About tile has a "Carousel scroll speed" slider (15 to 130, left is faster) that saves on release and is independent of the About Save button (like the photo add/remove). Tuning still means a quick look at the live About page, but no longer needs a code change.

**Batch 7 - live donation preload, navbar back-slide fix, photo gallery:**

- **The donation form is now a single persistent iframe, preloaded live.** Prefetch alone still left a delay, so `ZeffyFrame.astro` renders one `<iframe transition:persist="zeffydonateframe">` that is included by BOTH layouts (so it survives every in-site navigation instead of reloading). It loads once in the background, hidden, and is shown only on the Support page via `html:has(.embed-wrap) #zeffy-frame` (the Support page now renders just an empty `.embed-wrap` background, no iframe of its own). Result: opening Support shows the already-loaded form with no buffer. It is intentionally NOT rendered on `/staff` (guarded by `Astro.url.pathname`). TRADE-OFF the user accepted: because the form is loaded on every public page, Zeffy may count those as form views. If that ever matters, the fallback is the lighter prefetch-only approach from Batch 6. The Batch 6 preconnect/dns-prefetch/prefetch tags are kept (they still warm the very first load).
- **Navbar back-slide fixed.** Home to subpage was already static; subpage to home, the bar slid away and snapped back. Cause: the incoming homepage HTML carries `.app.is-intro`, whose rule translates the navbar off-screen (`transform: translateY(100%)`), and the slide snapshot was taken with that state still applied (stage.ts only clears it on `astro:page-load`, which is after the snapshot). Fix: in the `astro:before-swap` handler (both layouts), if the incoming document has `#app.is-intro`, swap it to `no-splash is-settled is-revealed` BEFORE the snapshot, so the navbar is already in its resting position and the `sitenav` group stays put. Fresh loads of the homepage are unaffected (no before-swap), so the splash still plays normally.
- **Photo gallery on the About page.** Two vertical strips of slowly scrolling, slightly tilted photos in the left/right whitespace (`.gallery--left/--right` in `about.astro`, filled at runtime by `live.ts` from `/api/gallery`). Each photo gets a random tilt up to 30 degrees (a CSS `--rot` var, generated once per photo and reused for its duplicate so the looping scroll is seamless), rounded corners, and auto width. The set is rendered twice and scrolled with `@keyframes gallery-scroll` (translateY 0 to -50%); the two sides use different durations so they do not march in lockstep. Hovering a photo pauses only that side (`.gallery__track:has(.gimg:hover)`) and scales the photo up; `html{ overflow-x: clip }` keeps the expand from adding a horizontal scrollbar. The strips are hidden below 1200px (no room) and respect reduced-motion. Photos are split half to each side, so a full 30 shows 15 per side.
  - Staff add/remove them from the **About tile** (a Photo gallery section in that sheet): a thumbnail grid with per-photo remove, a count (x / 30), and a multi-file picker. Up to 30 photos, 5 MB each, enforced on both client and server. The browser re-encodes each photo to AVIF before upload (`canvas.toBlob('image/avif')`), falling back to WebP then the original file if the browser cannot encode AVIF (Chromium can; Safari/Firefox fall back), and large images are scaled down to 1600px max. Uploads run one at a time and changes save immediately (independent of the About Save button).
  - Storage and routes mirror the docs feature: metadata in KV `gallery`, bytes in `gimg:<id>`. `functions/api/gallery.js` = public GET (list, for the About page), staff POST (multipart upload) and DELETE (`?id=`). `functions/api/gallery/[id].js` = public GET serving the image bytes with a long immutable cache. These image URLs are public on purpose (the About page is public); docs downloads remain staff-only.

**Batch 6 - About cards sync, navbar-slide fix, bigger nav buttons, Zeffy warm-up:**

- **NAVBAR-SLIDE FIX (important gotcha).** The bar was sliding with the page despite `transition:name="sitenav"`. Cause: the directive was on the `<Foundation transition:name="sitenav" />` COMPONENT USAGE, and Astro did not forward it onto the component's root `<nav>` - it emitted the scoped `view-transition-name: sitenav` CSS rule, but the matching `data-astro-transition-scope` attribute landed on NO element, so nothing actually got the name and the bar stayed part of the sliding root. Fix: put `transition:name="sitenav"` directly on the `<nav>` inside `Foundation.astro`, and drop it from the two `<Foundation />` usages (home + Page layout). Verified in the build: the `<nav>` now carries the scope attribute and resolves to `view-transition-name: sitenav` on all three pages, so it is lifted into its own transition group and held static while the root slides. RULE: keep the directive ON THE NAV ELEMENT, never only on the component, or this regresses.
- **About-page pillar cards now sync with the columns.** `about.astro` still renders the baked `.pillar-grid` for no-JS/first paint, but `live.ts` now rebuilds that grid from `data.pillars` (the same array that feeds the columns), so edits, additions, and removals all reflect on the About page. (It rebuilds the whole grid, like the team list, so add/remove is handled, not just text.)
- **About / Support nav buttons are larger** for readability: `.foundation .metal` now uses `font-size: clamp(.9rem, 2.4vw, 1rem)` and a bit more padding. Scoped to the bar, so other small buttons are unchanged.
- **Zeffy embed is warmed in the background.** Both layouts add `preconnect` + `dns-prefetch` to `www.zeffy.com` and `prefetch` the embed document (`/embed/donation-form/d-lanthropy`), so opening Support has little to no load delay. preconnect (DNS/TLS warm-up) is the reliable win regardless of the embed's cache headers; the prefetch is a best-effort document cache. NOTE: this does not render the form in the background (no hidden live iframe), so it avoids skewing Zeffy's view analytics; if a truly zero-delay open is ever needed, a persistent hidden iframe (`transition:persist`) is the next step, at the cost of loading the form on every page.

**Batch 5 - rename fix (for real), Cormorant, no-flash, pillar base, copy protection, Official Documents:**

- **Renaming a pillar now updates the column, for real.** Batch 4 stored the key on the editor subblock so saves wouldn't drift, but that did not fix sites whose KV already held a drifted key from an earlier save: `live.ts` matched columns by key only (`byKey[bakedKey]`), so a stale key left the WHOLE column (label, title, body, links) un-patched. `live.ts` now walks each baked `.tower[data-i]` and resolves its pillar by key OR by position (`byKey[data-pillar] || data.pillars[data-i]`), then patches every `[data-p]` / `[data-plink]` inside that tower. Position is the reliable invariant for the four fixed columns, so renamed pillars (and any already-drifted KV keys) patch correctly now. The Batch 4 `data-key` preservation stays (it keeps keys clean going forward).
- **Why a content edit does NOT create a Cloudflare deployment.** This site's CMS is runtime KV, not rebuild-based: the portal PUTs to `/api/content` (writes KV), and `live.ts` fetches `/api/content` on each page load and patches the DOM. There is no Git commit and no new Pages deployment, unlike a build-time CMS. Edits appear on the live site on the next load (hard-refresh if a tab is open), not via a deploy. About-page edits already proved the pipeline works; the pillar issue above was a matching bug, not a save failure.
- **Default font is now Cormorant** (still changeable in Dev tools). Swapped in all five places: `--font` in `global.css`, both layouts' Google Fonts `<link>` and `fonts-loading` detection string, `functions/_lib/defaults.js`, and `portal.ts` `DEFAULT_FONT`. CAVEAT (KV is wholesale): if a font was previously saved via Dev tools, KV still holds it and overrides this default; set Cormorant once in Dev tools to update the live value.
- **No more flash of default copy on sub-pages.** On a fresh (non-VT) load, `Page.astro` adds `content-loading` to `<html>`; `html.content-loading .page .content` is `opacity:0`; `live.ts` removes the class after it patches (and on fetch failure), then the content fades in with the saved copy. A 1.5s inline timeout and the JS-off case both fail open. VT navigations skip the hide (the slide already covers them). The homepage is unaffected (the splash covers its initial paint).
- **Pillar base extends below the screen.** New `--foot: calc(var(--nav-h) + 16px)`. The three vertical faces (`front`/`left`/`right`) are now `height: calc(var(--th) + var(--foot))`, top-anchored (margin-top unchanged), so only the BASE extends off-screen; the column top, the top cap, the panel (`bottom:46%`), and the lift/sink transforms are all untouched. The column label is re-anchored to the original height (`top: calc(var(--th)*0.25)` desktop, `*0.5` mobile) so the taller face doesn't push it down. Net: the bottom edge sits a nav-height-plus below the viewport and is never visible in the rise, bob, or sink.
- **Navbar stays static during page slides (already the case).** The `<Foundation>` carries `transition:name="sitenav"` on home and both sub-pages, so it is lifted out of the root slide and held in place. The staff page is reached with `data-astro-reload` (full reload), so there is no slide into/out of the portal.
- **Text is non-selectable and images are protected.** `global.css`: `user-select:none` on everything, with `input/textarea/[contenteditable]` re-enabled so the portal stays usable; `img` gets `-webkit-user-drag:none; -webkit-touch-callout:none; pointer-events:none` (the last routes clicks on linked logos to the parent `<a>` and blocks right-click-save and drag-out cross-browser). This is a deterrent, not DRM (screenshots/devtools still work).
- **Official Documents (new staff-portal tile).** Staff can upload a PDF/DOC/DOCX (10 MB cap) or add a link; each row has Download/Open and Delete. Storage is the existing `DALWADI_KV` (no new binding): metadata in the `docs` key (JSON array), file bytes in `doc:<id>` (KV value, well under the 25 MiB limit). Endpoints: `functions/api/docs.js` (GET list / POST upload-or-link / DELETE `?id=`) and `functions/api/docs/[id].js` (GET streams the file with `Content-Disposition: attachment`, or 302-redirects a link). All four handlers require a signed-in staff cookie (`requireUser`). Uploads use multipart `FormData` (the only fetch that bypasses the JSON `api()` helper); links can be JSON or form. Validation is enforced on BOTH client and server (extension in pdf/doc/docx, size <= 10 MB). NOTE: downloads are staff-only for now; to expose documents publicly later, remove the `requireUser` check in `docs/[id].js` GET and surface a list on a public page.


**Batch 4 - swipe direction + column rename + pillar lines:**

- **Page-slide direction now actually changes per route.** Pages are ordered About (left) | Home (center) | Support (right), matching the nav tabs (About on the left, Support on the right). The bug was that the directional `nav-back` class was set on the current `<html>` in `astro:before-preparation`, but Astro's swap replaces every `<html>` attribute (it keeps only `data-astro-*`), so the class was wiped before the slide ran and every navigation fell back to the default (one) direction. Fix: compute the direction in `before-preparation`, then set the class on the INCOMING document (`e.newDocument.documentElement`) in `astro:before-swap`, so it survives the swap and is present when the animation plays. Order map in both layouts is `{ '/': 1, '/about': 0, '/contribute': 2 }`; animations are canonical (to a higher index pans the screen left, new page from the right; lower index reverses). The nav tabs were NOT moved (an earlier attempt to swap them was reverted). If the on-screen direction is ever inverted, swap the default and `.nav-back` animation pairs (one edit, noted in the CSS).
- **Renaming a column now updates the column.** `readPillars` in `portal.ts` was deriving each pillar's `key` from its name on every save, so a rename changed the key and broke the `data-p` match in `live.ts` (the baked column still carries the original key, e.g. `art`). The editor now stores the existing key on each subblock (`data-key`) and `readPillars` reuses it, so the key stays stable across renames and the column label / title / body patch correctly. Brand-new pillars still derive a key (they need a rebuild to appear as a column regardless).
- **Removed the faint horizontal lines on the pillars** (the `repeating-linear-gradient` striations on `.face--front::after`). The moving glare on the front face stays.

**Batch 3 - tweaks:**

- **Slide direction flipped** so it matches the page's spatial side (page order About 0, Home 1, Support 2). The mapping lives in the `::view-transition-*(root)` rules in `global.css`; if it ever needs reversing again, swap the default pair with the `.nav-back` pair (one edit).
- **Back arrow removed from the sub-pages.** `BackButton` was dropped from `Page.astro` (the persistent nav bar already returns home, and its left-pointing arrow read as the wrong direction). `BackButton.astro` itself stays because the staff page still uses it. The staff-login button (top-right, About only) is untouched, so nothing collides.
- **Pillar info stays put while the column covers it.** `.tower__panel` no longer hides the instant you close; it keeps `visibility` for 2s (matching the raise) via `transition: visibility 0s 2s`, so the rising opaque column visibly covers it. (It still starts hidden, so it never shows during the intro rise or at rest.)
- **Splash font no longer swaps.** The wordmark is hidden until IBM Plex Serif is loaded: an inline head script toggles a `fonts-loading` class on `<html>` (cleared on font load, on a 1.5s timeout, and never set if JS is off, so it fails open) and `html.fonts-loading .wordmark` is hidden.
- **Support page background is `#003566`** (the embed's own background), set in `contribute.astro`, so there's no color flash before the Zeffy iframe paints.
- **Column tilt** reduced again, 14 to 10 degrees (`TILT_MAX` in `stage.ts`).
- **Pillar raise (close)** slowed from 1.2s to 2s (base `.tower__lift` transition).
- **Double logo on splash fixed.** The foundation-bar logo is hidden on the homepage again (`.app .foundation__logo{visibility:hidden}`), so only the flying splash mark shows during the intro. (This reverts the coincident-logo experiment from Batch 2; the page-slide still reveals the bar logo via the named-nav morph.)

**Batch 2 - navigation, motion, punctuation:**

- **Page-slide navigation (Astro View Transitions).** Moving between About, Home, and Support now slides the whole screen instead of a hard page reload. Spatial order is About (left) | Home (center) | Support (right): going to Support slides the screen left, going to About slides it right, and the Back/forward buttons follow the same direction. Built with Astro's `<ViewTransitions />` (added to both layouts) plus prefetch, so the target page is fetched ahead and the move feels instant. The nav bar carries `transition:name="sitenav"`, so it is held in place across the slide (this is what removes the navbar jitter). The homepage logo and the foundation-bar logo now sit coincident, so the bar logo is revealed seamlessly as the page slides away. See §9 and the testing note in §10.
- **Reduced column rotation.** The cursor-driven left/right turn was too strong; `TILT_MAX` in `stage.ts` dropped from 20 to 14 degrees.
- **Pillar close is twice as slow as open.** Opening (the column sinking down to reveal its card) stays brisk at .6s; closing (rising back up) is now 1.2s. In CSS the base `.tower__lift` transition (which governs the upward return) is 1.2s, and the open-state rule re-declares .6s for the downward move.
- **No em-dashes anywhere (hard rule).** Em-dashes were removed from all copy (recast with commas/colons/periods) and from code comments and this doc (plain hyphens). Keep it that way going forward: no em-dash in content, comments, or docs.

**Batch 1 - pillars + font + portal:**

- **Pillars are fully opaque.** The column front face previously used a translucent gradient, so the copy/buttons behind it bled through while the column sank. The face gradient is now fully opaque (same silver→royal→navy look, no alpha). The text panel (copy + links) sits *behind* the column (`z-index` already correct) and is revealed purely by the opaque column sinking past it - true occlusion, no show-through.
- **Font → IBM Plex Serif, Light (300).** Swapped from Literata in all four places it's wired: both layouts' `<link>`, the `--font` CSS variable, and the runtime default in `functions/_lib/defaults.js`. Body text is weight **300 (Light)**; headings/labels stay 600. `live.ts` and `portal.ts` now load the 300 weight too, so Light survives a portal font-switch.
- **Pillar names: top-positioned + ALL CAPS.** The label on each column now sits centered in the **top half** of the visible face (≈25% line) and renders **all-caps** via CSS (data stays title-case). Reverses the old "no all-caps" rule for the labels (see §9).
- **Corner rounding reduced slightly.** `--radius` went from `clamp(12px, 2vw, 20px)` to `clamp(8px, 1.5vw, 14px)`. That variable is used only on the pillar faces.
- **Eyebrows removed.** The little category label (e.g. "Community & Art") is gone from the landing pillar panels, the About-page pillar cards, the data model (`pillars.ts` + `defaults.js`), and the staff portal's pillar editor.
- **Dev-tools font picker is now a free-text box.** Type any Google Fonts family name and Apply (was a fixed dropdown). See §10 for why this matters.

**The columns:** each is a four-face **opaque** CSS prism (silver→royal→navy gradient front with a moving glare streak, darker navy side faces, a light silver top cap) that turns left/right toward the cursor. Tuning knobs live in `stage.ts` (`TILT_MAX`, and the `--ry`/`--shine` math).

> ⚠️ **This zip is AHEAD of the GitHub repo** (twelve batches of changes). Upload these changed files on github.com and let Cloudflare rebuild. **No file deletions are needed** (unlike the WebGL revert). Files touched across the batches: `astro.config.mjs`, `src/styles/global.css`, `src/layouts/Base.astro`, `src/layouts/Page.astro`, `src/pages/index.astro`, `src/pages/about.astro`, `src/pages/contribute.astro`, `src/pages/staff/index.astro`, `src/components/Foundation.astro`, `src/scripts/stage.ts`, `src/scripts/metal.ts`, `src/scripts/live.ts`, `src/scripts/portal.ts`, `src/components/Towers.astro`, `src/data/pillars.ts`, `src/data/site.ts`, `functions/_lib/defaults.js`, `functions/_lib/kv.js`, `functions/api/content.js`, and `HANDOFF.md`. **NEW files (Batch 12, glass cursors):** `public/cursor.png` and `public/cursor-link.png` (drop both in the existing `public/` folder alongside `favicon.png`/`logo.png`). **NEW files (team headshot upload):** `functions/api/headshot.js` and `functions/api/headshot/[id].js` (the `headshot/` subfolder under `functions/api/` is new, so create it when uploading the nested `[id].js`). **NEW files (Batch 5, Official Documents):** `functions/api/docs.js` and `functions/api/docs/[id].js` (the `docs/` subfolder is new). **NEW files (Batch 7):** `src/components/ZeffyFrame.astro`, `functions/api/gallery.js`, and `functions/api/gallery/[id].js` (the `gallery/` subfolder under `functions/api/` is new, so create it when uploading the nested `[id].js`).

---

## 5. The deployment situation - history + recreate reference

**Resolved:** the GitHub repo had been accidentally disconnected from the Cloudflare Pages project. Cloudflare Pages won't let you re-point a repo on an existing project, so the project was **deleted and recreated** (reusing the same name/`.pages.dev` URL). It is now connected to Git and deploying. The KV namespace, OAuth app, and domain registration were unaffected.

The recreate procedure is kept below for reference in case it's ever needed again.

1. **Before deleting**, note the old project's **name** and **`.pages.dev` URL**. Reuse the *exact same name* so it keeps the same `.pages.dev` address (which keeps the Google sign-in redirect working). Confirm the `dalwadi` KV namespace still exists under **Workers & Pages → KV** (or **Storage & Databases → KV**).
2. **Delete the old project:** open it → **Settings** → bottom → **Delete project**.
3. **Create the new project:** **Workers & Pages → Create → Pages → Connect to Git** → pick `dalwadifoundation`, name it the same as before. Build settings: **Framework Astro**, **Build command `npm run build`**, **Output directory `dist`** → **Save and Deploy**.
4. **Re-bind KV:** project → **Settings → Bindings → Add → KV namespace** → Variable name **`DALWADI_KV`**, select the existing `dalwadi` namespace.
5. **Re-add secrets:** project → **Settings → Variables and Secrets** → Production → add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET` (see §6). Mark secrets as encrypted.
6. **Redeploy** - variables only take effect on a fresh deploy.
7. **Re-attach the custom domain:** project → **Custom domains → Set up a domain** → `dalwadi-org.katr.es` (and/or `dalwadi.org`).
8. **Fix the Google OAuth redirect URI:** Google Cloud Console → **Credentials → your OAuth client → Authorized redirect URIs**. Ensure entries ending in `/api/auth/callback` exist for both `https://<pages-dev-name>.pages.dev` and `https://dalwadi-org.katr.es` (and `dalwadi.org` once live).

**Dev-tools status dots (optional, cosmetic).** The Dev-tools tile shows a Cloudflare and a GitHub status dot. They require sign-in to work (the endpoint is gated). Without tokens they read "Functions live" / "unknown." To light them up, add to the project's Variables and Secrets, then redeploy:
- **Cloudflare:** `CF_API_TOKEN` (dash → My Profile → API Tokens → Create Custom Token → permission **Account → Cloudflare Pages → Read**), `CF_ACCOUNT_ID` (on any domain's Overview page, API section; also in the dashboard URL), `CF_PROJECT_NAME` (exact Pages project name). The dot then shows the latest deploy stage/status.
- **GitHub:** `GITHUB_TOKEN` (github.com → Settings → Developer settings → Personal access tokens → Fine-grained → repo access = `dalwadifoundation`, permission **Contents: Read**), `GITHUB_REPO` = `rainpurl/dalwadifoundation`. The dot then shows the last commit hash.

---

## 6. Environment variables & bindings reference

| Name | Type | Required? | Value |
|---|---|---|---|
| `DALWADI_KV` | KV binding | **Yes** (for the portal/CMS) | bind to the `dalwadi` namespace |
| `GOOGLE_CLIENT_ID` | secret | **Yes** (for sign-in) | from the Google OAuth app - full string ending in `.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | secret | **Yes** (for sign-in) | from the Google OAuth app |
| `SESSION_SECRET` | secret | **Yes** (for sign-in) | a long random string; changing it signs everyone out |
| `CF_API_TOKEN` | secret | optional (CF status dot) | token with Account → Cloudflare Pages → Read |
| `CF_ACCOUNT_ID` | var | optional (CF status dot) | your Cloudflare account ID |
| `CF_PROJECT_NAME` | var | optional (CF status dot) | the exact Pages project name |
| `GITHUB_TOKEN` | secret | optional (GH status dot) | fine-grained PAT, Contents: Read on the repo |
| `GITHUB_REPO` | var | optional (GH status dot) | `rainpurl/dalwadifoundation` |

---

## 7. Content & placeholders to finish before launch

- **Partner URLs** in `src/data/pillars.ts` - ✅ confirmed correct.
- **Team** in `src/data/site.ts` - currently three **Lorem Ipsum** placeholder members (no photos). To be filled in **later via the staff portal's About tile** (name, title, bio, headshot).
- **Donate link** - `site.ts` `donateUrl: "#"` is still a placeholder. (Note: the portal's Contribute tile currently opens `zeffy.com`; reconcile this when finalizing the donate flow.)
- **Contact email** - `site.ts` `email: "hello@dalwadi.org"` is still a placeholder.
- **Logo** - ✅ done. The brand mark is now `public/logo.svg` (silver **D** monogram with a royal-blue upright and a brick "foundation" motif, transparent background, viewBox 3509x2484, ~1.41:1). It is referenced by `Brand.astro` (homepage brandmark) and `Foundation.astro` (navbar center) and is the static default. A staff upload via Dev tools -> Replace the logo (SVG) still overrides it at runtime through KV `settings.logo` (see the 2026-07-12 changelog). Keep the `brandmark` class so the intro animation still works.

---

## 8. Deployment workflow (no terminal)

- The user works entirely through **github.com (web UI)** and the **Cloudflare dashboard** - no git CLI.
- **Hand back changed files as a zip** named with a couple of words describing the change, rooted at the project root (paths like `src/...`, `package.json`). The user unzips and drags the *contents* onto the repo (Add file → Upload files), which updates those files; committing triggers an automatic Cloudflare rebuild.
- **`package.json` must stay at the repo top level.** When uploading the full project, drag the folder's *contents*, not the folder.
- **GitHub uploads add/update but never delete.** Any file removal must be done by hand on github.com (open file → ⋯ / trash → Delete).
- Editing an existing file: open it on github.com → pencil icon → edit → Commit (auto-redeploys).

---

## 9. Design decisions log - don't silently undo these

- **CSS columns, not WebGL.** The WebGL/Three.js columns were tried and rejected; the columns are intentionally CSS now. Don't reintroduce Three.js.
- **Opaque pillars.** The column faces are fully opaque on purpose - the copy/links panel sits behind each column and is revealed only as the opaque column sinks past it (true occlusion; no fade, no show-through). Don't reintroduce alpha on the front face.
- **Font: IBM Plex Serif, Light (300) body.** It's the single swappable site font (`--font`). The Dev-tools tile has a **free-text Google-Font name box** to change it live. Headings/labels are 600.
- **Pillar labels are ALL CAPS** and sit in the **top half** of each column face. (This intentionally retires the earlier "no all-caps" rule, which applied to the old Literata labels.) Other copy (titles, body, About/Contribute) stays title/sentence case.
- **No eyebrows on pillars.** The small category label was removed from the pillar panels and About cards and from the data model/portal. Don't add it back without a reason.
- **No gold accents** - the palette is deep/royal blues + ivory + silver. Buttons use a "metal"/silver shimmer.
- **Slightly reduced corner rounding** on the columns (`--radius` clamp(8-14px)).
- **No striation lines on the pillars.** The faint repeating lines on the front face were removed; only the moving glare remains. Don't add them back.
- **Splash screen shows on the first genuine page load only**, never when sliding back to the homepage in-session. Under View Transitions this is detected with a first-load flag (set on the first client navigation), which replaced the old sessionStorage approach.
- **Persistent bottom "foundation" bar** on every page (no top bar). Tabs are ordered Support (left), logo/Home (center), About (right) to match the page-slide directions. The Back button was removed from the sub-pages; only the staff page keeps one.
- **Mobile:** narrow screens shrink the columns to static (no animation); tapping one lifts it slightly and shows its info in a centered card. The pillar label stays centered (vertical) on mobile.
- **Staff "login" button** is ~25% opacity until hovered.
- **Page navigation slides; the nav bar holds still.** Built on Astro View Transitions. Each page keeps its own full-viewport layout (so the splash positioning is untouched), the nav bar carries `view-transition-name: sitenav` so it is lifted out of the sliding root and stays put, and a small `astro:before-preparation` hook picks the slide direction from a fixed page order (About 0, Home 1, Support 2). IMPORTANT: the `transition:name="sitenav"` directive lives on the `<nav>` element inside `Foundation.astro`, NOT on the `<Foundation />` component usage - Astro does not forward the directive from a component tag to its root element, so putting it on the usage emits the CSS but applies the name to nothing and the bar slides (this was a real bug, see Batch 6). `/staff` is intentionally a full reload (`data-astro-reload`) so the portal keeps initializing once per load. Because module scripts run only once under View Transitions, `stage.ts`, `metal.ts`, and `live.ts` re-init on `astro:page-load`; `stage.ts` also uses an AbortController so its window/document listeners never accumulate across navigations. Don't move init back to plain top-level module scope, or the scripts will go dead after the first slide.
- **Gentler column rotation:** `TILT_MAX` is 10 degrees (was 20, then 14); the rest tilt stays at -10 degrees.
- **Pillar close is slower than open** (2s rising up vs .6s sinking down) on purpose: brisk to reveal, slow and deliberate to hide. The base `.tower__lift` transition governs the upward/close direction. The panel behind it keeps `visibility` for the full 2s (`transition: visibility 0s 2s`) so the rising column visibly covers the info instead of it vanishing first.
- **Foundation-bar logo is hidden on the homepage** (`.app .foundation__logo{visibility:hidden}`) because the animated splash mark occupies that spot; this prevents a second logo showing while the mark flies down. The page-slide still reveals the bar logo via the named-nav morph. (Don't remove this hide, or the double-logo returns.)
- **Splash wordmark waits for its font.** It's hidden until Cormorant loads (`html.fonts-loading .wordmark`), driven by an inline head script, to avoid a font swap mid-animation. Keep the inline script and the rule together. (Sub-pages additionally hide their body copy on first load until `live.ts` patches the saved text in, via `html.content-loading .page .content`; same fail-open pattern.)
- **No em-dashes anywhere** (hard rule): copy, comments, and docs use commas/colons/periods or plain hyphens.

---

## 10. Known issues / cautions

- **KV stores the content object WHOLESALE.** `functions/_lib/kv.js` `getContent` returns the entire KV `content` key when it exists (it is *not* deep-merged with `defaults.js`). Consequence: once anything has been saved in the portal, the API serves that saved snapshot, and **changes to baked defaults (copy, pillars, font) in `src/data/` or `defaults.js` will NOT appear at runtime until they're re-saved through the portal** (or the KV `content` key is cleared). This is why a stale saved font can keep overriding a new baked default - the Dev-tools font writes a font into KV. **To set the live font:** sign in → Dev tools → Site font → type `Cormorant` → Apply. (Baked CSS/markup changes like the opaque faces, all-caps labels, radius, and the extended pillar base are *not* in KV, so those show as soon as the build deploys.)
- **Official Documents storage + access.** Metadata lives in KV `docs` (JSON array); file bytes live in KV `doc:<id>` (a 10 MB file is well under KV's 25 MiB value limit). It reuses the existing `DALWADI_KV` binding, so no new binding is required. Downloads (`/api/docs/[id]`) and the list/upload/delete (`/api/docs`) are all gated by `requireUser`, i.e. staff-only - a signed-in staff browser sends the `dlw_session` cookie automatically when the Download link is clicked. To make documents PUBLIC later: remove the `requireUser` check in `functions/api/docs/[id].js` `onRequestGet`, and add a public list/links somewhere on the site (the metadata is available via `getDocs`). Uploads are validated on both client and server (pdf/doc/docx, <= 10 MB).
- **Staff sign-in: `Error 401: invalid_client`** (current). This is a **client-ID** problem, not a redirect-URI one (a redirect problem shows as `Error 400: redirect_uri_mismatch`). Almost certainly the `GOOGLE_CLIENT_ID` re-entered into the recreated Pages project doesn't match a real OAuth client. Fix: (1) in Google Cloud Console → Credentials, copy the OAuth client's **Client ID** exactly (full `…apps.googleusercontent.com`, no whitespace); (2) in the Pages project → Settings → Variables and Secrets → Production, make `GOOGLE_CLIENT_ID` match, and confirm `GOOGLE_CLIENT_SECRET` + `SESSION_SECRET` are present; (3) **redeploy** (vars only apply on a fresh deploy). Then confirm the redirect URIs include `/api/auth/callback` for the `.pages.dev` and `dalwadi-org.katr.es` hosts.
- **Auth/CMS is v1 and has not been tested against live Google/Cloudflare.** Treat the sign-in then edit then save loop as something to test and harden once sign-in works.
- **View Transitions navigation needs a real-browser check.** The slide, the held-in-place nav bar, prefetch, and the re-init-on-`astro:page-load` script wiring all build cleanly but were not run in a live browser here. After deploying, verify on the deployed site: (1) the splash plays on a fresh load of `/` but NOT when sliding back to Home from About/Support; (2) sliding to Support shows the donation embed (the Zeffy iframe reloads each time you enter Support, since it is an external embed, so expect a short load there - this is the one spot that is not "already loaded"); (3) the towers still respond to hover/click after sliding away from Home and back; (4) the metal-button shimmer and any staff-edited copy still apply on About/Support reached via a slide; (5) `/staff` still loads and signs in (it is a full reload by design). If a script seems dead after a slide, the cause is almost always init that needs to be on `astro:page-load` rather than top-level module scope (see §9).
- **`functions/_lib/defaults.js` mirrors `src/data/`.** If you change built-in defaults in `src/data/pillars.ts` or `src/data/site.ts`, update `defaults.js` to match (and remember the wholesale-KV caveat above).
- **New pillars:** editing existing pillar text shows live immediately, and a new pillar shows on the About page right away, but a new animated *column* on the landing page only appears after a rebuild (columns are generated at build time).
- **Cloudflare dashboard labels drift.** SETUP.md uses older labels; the current dashboard uses **Settings → Bindings** and **Settings → Variables and Secrets**. Trust §5 over SETUP.md where they disagree.

---

## 11. Outstanding TODOs (roughly prioritized)

1. ✅ **Recreate the Cloudflare Pages project** so it builds from Git again - done.
2. ✅ **Push the CSS-columns revert** and delete `towers3d.ts` - done; CSS columns are live.
3. **Push this session's two batches** (Batch 1: opaque pillars, IBM Plex Serif Light, all-caps top-positioned labels, smaller radius, eyebrow removal, font textbox. Batch 2: page-slide navigation, gentler rotation, slower pillar close, em-dash removal) and redeploy. No deletions needed (§4). Then run the View Transitions checks in §10.
4. **Fix the staff sign-in** - resolve `Error 401: invalid_client` (verify `GOOGLE_CLIENT_ID` + redeploy; §10).
5. **Set the live site font to IBM Plex Serif** via Dev tools → Site font box, because KV may still hold an older font (§10).
6. **(Optional) Set up the Dev-tools status dots** (§5) - needs sign-in working first.
7. **Finish content** (§7): team bios/photos (via portal), donate link, contact email. (Partner URLs and logo done.)
8. **Test and harden the auth/CMS loop** (§10) once sign-in works.
9. **Custom domain → production:** move from `dalwadi-org.katr.es` to `dalwadi.org` when ready, and add the production OAuth redirect URI.

---

## 12. Suggested message to start the next chat

> I'm continuing work on The Dalwadi Foundation site. I've uploaded the full project zip and HANDOFF.md. Please read HANDOFF.md first, then confirm the build is green. Current status: [paste what you've done - e.g. "I pushed the latest batch and fixed the OAuth client ID; sign-in works now" or "still seeing Error 401 invalid_client on sign-in"]. Next I want to [your goal].

## Changelog 2026-06-26: Rich text in the portal, About sections as cards

What changed:
- Shared formatting toolbar (Bold, Italic, Underline, H1, H2, bulleted list, numbered list, Link, Unlink) now on every prose field in the staff portal: pillar Body, pillar impact Text cards, team Short bio, About Body, About custom sections, Contribute Body. Single line fields stay plain (names, titles, link labels, URLs, stat numbers, ledes, page titles).
- One delegated mousedown handler in portal.ts drives all toolbars (current and future editors). styleWithCSS is off, so formatting uses tags (b, i, u, h1, h2, ul, ol, li, a), not inline styles.
- Prose fields now store HTML. Reads use el.isContentEditable to pick innerHTML vs value. About Body and Contribute Body save as a single HTML string (previously an array of paragraphs). Backward compatible: existing plain text and paragraph arrays still load into the editors and render correctly.
- live.ts sanitizeRich whitelist expanded to allow H1, H2, H3, UL, OL, LI, DIV in addition to the existing inline tags. Links are still forced to target blank, rel noopener, and limited to https and mailto.
- Public rendering switched to rich for the tower panel body, the About pillar cards body, team bios, and impact Text cards. Their containers changed from p to div.prose so headings and lists are valid. Contribute Body is stored but not shown on the Contribute page (Zeffy embed only), so no render change there.
- About custom sections now render as cards (.about-card with .about-card__h and .about-card__body) instead of a bare heading plus prose.
- global.css gained .prose block element rules (h1, h2, h3, ul, ol, li, strong, em), .about-card styling, and compact .prose overrides for the tight contexts.

Files changed this round: src/scripts/portal.ts, src/scripts/live.ts, src/styles/global.css, src/pages/about.astro, src/components/Towers.astro.

After deploy:
- Re-paste the reformatted Hospitality With Purpose section content into its section box in the About editor.
- Optional: open the About editor and Save once to migrate existing plain text bodies into formatted paragraphs. They render fine either way.

## Changelog 2026-07-12: Brand logo (SVG) + display-name, mobile, and nav notes

What changed this run:
- **New brand logo.** `public/logo.svg` (silver **D** monogram with a royal-blue upright and a brick "foundation" motif; transparent background; viewBox 3509x2484, ~1.41:1) replaces the placeholder `public/logo.png` as the static default. `src="/logo.png"` was changed to `src="/logo.svg"` in `Brand.astro` (homepage brandmark) and `Foundation.astro` (navbar center); the portal logo-preview fallback in `portal.ts` was changed to `/logo.svg`.
- **KV override still applies.** `live.ts` applies `settings.logo` from KV when present, which overrides the static default. So if the old mark still shows after this deploy, a logo was previously uploaded through the portal. To replace it there, sign in -> Dev tools -> Replace the logo (SVG) and upload the SVG (the portal reads SVG text and stores it, served at `/api/logo`, and writes `settings.logo` in KV). Deploys never write KV, so the static-default swap only shows when `settings.logo` is unset.
- **Orphaned file.** `public/logo.png` stays in the repo (GitHub uploads never delete). It is now unreferenced; delete it by hand on github.com if you want it gone.
- The SVG has a transparent background, so it reads on both the light homepage (brandmark settles at top over the sky) and the dark navbar (subpages). The silver is slightly low-contrast on the light homepage top; acceptable, but flag if a bolder top mark is wanted.

Files changed this run: `public/logo.svg` (new), `src/components/Brand.astro`, `src/components/Foundation.astro`, `src/scripts/portal.ts`, `HANDOFF.md`.

Supersedes earlier notes (the doc above predates the July 2026 work; where they conflict, this wins):
- **Display name.** The site wordmark and page titles now read "Dalwadi Foundation" (the leading "The" was dropped in `site.ts`, `Base.astro`, `Page.astro`). The legal entity remains "The Dalwadi Foundation."
- **Font.** The current site font is **Cormorant** (headings, and PDFs) with **Literata** for body copy. The older §9 "IBM Plex Serif" note is stale.
- **Foundation bar order** is **About (left) | logo/Home (center) | Support (right)**; older notes listing Support-left are stale. The bar background is dark/frosted.
- **Homepage brand split (swapped this session).** The logo (`.brandmark`) now settles at the **top** over the sky; the wordmark (`.wordmark`) settles into the bar. `is-impact` hides `.brandmark` (the top element).
- **Mobile bar.** The wordmark is hidden in the footer bar on phones (still shown in the splash); the About/Support buttons sit at the outer edges. Desktop shows a larger top logo.
- **Impact cards.** Each pillar editor has a paste-to-import box: `stat | label` makes a number card, `text: ...` makes a text card, with a Replace toggle. Impact content for all four pillars was drafted from the two donation CSVs and is entered through the portal (it lives in KV, never shipped in a deploy).
- **Standing rules.** Title/sentence case with **no `text-transform: uppercase`** anywhere (this supersedes the earlier all-caps pillar-label note if the two conflict); **no em or en dashes** anywhere in code, comments, or content.

## Changelog 2026-12-03: No overscroll bounce

What changed:
- Pages no longer bounce past their top or bottom edge. `html, body{ overscroll-behavior-y: none; }` in `src/styles/global.css` turns off the elastic scroll in Safari 16 and later, Chrome, Edge and Firefox, and also turns off pull-to-refresh on phones. It covers the homepage, About, Support and the staff portal, since every page loads `global.css`. Same change as the Sneha Bhavsar site.

Files changed this run: `src/styles/global.css`, `HANDOFF.md`. The old copy in the `dalwadi-foundation/` folder is not built and was left alone.

## Changelog 2026-12-04: Dhātu link in the Education pillar

What changed:
- The Education pillar has a second, quieter button under "Explore Hilton College": "Dhātu Learning", linking to https://dhatu.dalwadi.org (opens in a new tab). It is a plain silver `metal--sm` link with no arrow (`ghost: true`) and no brand hover colour, the same treatment as HAWC under Daya. Added to the education `links` in `src/data/pillars.ts` and mirrored in `functions/_lib/defaults.js`.
- Why: it lets visitors (and CES credential reviewers) see from dalwadi.org that the Foundation publishes Dhātu.
- KV note: pillar content saved through the portal lives in KV and overrides these defaults. If the saved Education pillar lists only the Hilton link, `live.ts` leaves the baked second button as is (it only patches links that exist in the saved data), and the Dhātu button does not show in the portal's Pillars editor. Adding a second Education link in the portal would replace its label and address.

Files changed this run: `src/data/pillars.ts`, `functions/_lib/defaults.js`, `HANDOFF.md`.

## Changelog 2026-12-04 (fix): Dhātu button is now a fixed link, and every portal link shows

What went wrong: the saved Education pillar in KV already had a second link ("Explore HISD"). After the page loaded, `live.ts` matched it to the baked Dhātu button by position (`education.1`) and replaced its label and address, so visitors saw "Explore HISD" instead of "Dhātu Learning".

What changed:
- `PillarLink` has a new optional `fixed` flag. A fixed link lives only in code: `Towers.astro` gives it no `data-plink`, so `live.ts` never patches it. Portal links still match baked buttons by position, counting only non-fixed links, so the Hilton button stays `education.0`.
- The Dhātu button is marked `fixed: true` in `src/data/pillars.ts` and removed from `functions/_lib/defaults.js`, since the portal no longer controls it. To change or remove it, edit `src/data/pillars.ts`.
- Every link saved in the portal now shows. Before, `live.ts` only patched baked buttons, so saved links past the baked count never appeared ("Explore HISD" under Education, "Visit New Hope" and "Visit The Landing" under Domestic Safety). Now `live.ts` adds a button for each extra saved link, at the end of the pillar's buttons (after any fixed link), and removes baked buttons the portal no longer lists. Added buttons have no arrow, like the other secondary buttons, and keep the plain silver hover. A link whose address is not `http(s):`, `mailto:` or a same-site path is skipped (`okHref`). The pass is idempotent because `applyContent` runs twice (cached copy, then network).
- `metal.ts` now also binds on a `metal:bind` event, which `live.ts` fires after adding buttons, so the cursor highlight works on them.
- Layout note: each extra button makes a pillar's text panel taller, and it grows upward. At 1280x720 the Education title sits just under the logo with three buttons; more buttons there could touch the logo on short screens.

Files changed this run: `src/data/pillars.ts`, `src/components/Towers.astro`, `functions/_lib/defaults.js`, `src/scripts/live.ts`, `src/scripts/metal.ts`, `HANDOFF.md`.

## Changelog 2026-12-04 (fix): Pillar names no longer flash their old built-in names

What went wrong: the column labels are baked into the HTML from `src/data/pillars.ts`, which still said "Art", "Water", "Education" and "Safety". The portal names ("Arts & Culture", "Water Security", "Education Access", "Domestic Safety") only arrived when `live.ts` ran. On a full load, `live.ts` is a module that runs after first paint. On an in-site visit to the homepage (from About or Support), Astro captures the incoming page for the slide before any script runs, so the old names showed during the slide and then changed.

What changed:
- `src/data/pillars.ts` and `functions/_lib/defaults.js` now carry the current portal names, so the first paint is right even with no saved copy in the browser.
- Both layouts (`Base.astro`, `Page.astro`) define `window.__paintPillars(doc)` in the head boot script. It reads the saved copy in `localStorage` (`dalwadi-content`) and writes each pillar's name and title onto the columns, matching like `live.ts` (saved key first, then position). It only touches text, so it is safe to run more than once.
- `Towers.astro` calls it from an inline script right after `</main>`, before first paint, so a returning visitor sees the latest saved names straight away.
- The `astro:before-swap` handler in both layouts calls it on the incoming page, so the slide to the homepage shows the saved names.
- The boot scripts in `Base.astro` and `Page.astro` are kept identical on purpose. Astro skips re-running an inline script whose text matches one already on the page, so keep any edit to one in the other.

If staff rename a pillar later, a first-time visitor (no saved copy yet) sees the built-in name until the content request returns, usually under the homepage intro. Update the name in `src/data/pillars.ts` to keep that first paint right too. (Fixed later the same day: the server now writes the saved names into the page, see the 2026-12-04 (first visits) changelog.)

Files changed this run: `src/data/pillars.ts`, `functions/_lib/defaults.js`, `src/layouts/Base.astro`, `src/layouts/Page.astro`, `src/components/Towers.astro`, `HANDOFF.md`.

## Changelog 2026-12-04 (speed): Lighter first load, no visible change

What changed:
- `public/_headers` (new): files under `/_astro/` (built JS and CSS, hashed names) are cached for a year as immutable. Before, Cloudflare Pages sent `max-age=0, must-revalidate`, so every return visit re-asked for each file.
- `ZeffyFrame.astro`: the hidden donation iframe now starts loading after the current page has finished loading (window `load`, then an idle wait of at most 2 s), instead of at parse time on every page. It still persists across in-site navigation and is normally ready before Support opens. A full load of `/contribute` starts it at once, and so does an in-site move to Support before it has started (`astro:after-swap`). The address now sits in `data-src`; the script copies it to `src`.
- Boot script (both layouts): when the saved site font is Cormorant, it no longer adds a second Google Fonts stylesheet for it, since the layout already links Cormorant.
- The navigation script in `Page.astro` now matches `Base.astro` exactly (it differed by one comment). Astro re-runs an inline script whose text differs from the one on the page, so every move between a Base page and a Page page used to add another copy of the navigation listeners.

Not done (bigger changes, for later):
- Self-host the Cormorant font files instead of Google Fonts (removes two outside connections and a blocking stylesheet on a first visit). Done: see the 2026-12-04 (font) changelog.
- Gallery photos (`/api/gallery/[id]`) run a Function and two KV reads per photo for each new visitor. Edge caching in the Function, or a public R2 bucket, would cut that.
- `public/logo.svg` (40 KB) wraps an embedded PNG. A pure vector logo would be smaller and sharp at any size.
- Render saved content on the server (a Pages Function with HTMLRewriter) so the first paint always matches the portal, including for first-time visitors. Costs one Function call per page view. Done: see the 2026-12-04 (first visits) changelog.

Files changed this run: `public/_headers` (new), `src/components/ZeffyFrame.astro`, `src/layouts/Base.astro`, `src/layouts/Page.astro`, `HANDOFF.md`.

## Changelog 2026-12-04 (font): Cormorant served from the site itself

What changed:
- `src/assets/fonts/` (new): Cormorant as variable woff2 files (one file covers weights 300 to 700), normal and italic, Latin and Latin Extended, from the `@fontsource-variable/cormorant` 5.3.0 package. `OFL.txt` is its license (SIL Open Font License, free to use and ship).
- `src/styles/global.css` declares them with `@font-face` under the family name `Cormorant`, so `--font`, the fonts-loading check and the portal font setting all keep working. The build gives each file a hashed name under `/_astro/`, so `_headers` caches them for a year. The Latin Extended file only downloads when a page uses one of its letters (the long a in Dhātu, for example).
- Both layouts drop the Google Fonts stylesheet and its two preconnects, and preload the main file (`cormorant-latin-wght-normal`) instead. The import of that file (`?url`) gives the same hashed address the CSS uses.
- `live.ts`, `portal.ts` and the boot script never add a Google Fonts stylesheet for Cormorant. Any other family typed into Dev tools still loads from Google Fonts as before.

Result: a first visit makes no connection to Google for fonts, and the text no longer waits on an outside stylesheet.

## Changelog 2026-12-04 (first visits): saved content filled in on the server

What went wrong: the HTML is built from `src/data/`, and the portal's saved content only arrived when `live.ts` fetched `/api/content`. A returning visitor got it from the copy saved in the browser, but a first-time visitor saw the built-in text (and no announcement bar) until that request came back.

What changed:
- `functions/index.js`, `functions/about.js`, `functions/contribute.js` (new) all call `servePage` in `functions/_lib/page.js` (new). Only these three addresses run a function (Pages routes `/about` and `/about/` alike); images, scripts and styles stay free static files.
- `servePage` fetches the built page, reads the saved content (`getContent`, same as `/api/content`) and streams the page through HTMLRewriter:
  - it adds `<script type="application/json" id="dalwadi-content">` with the whole content right after `<meta charset>` (with `<`, `>`, `&`, U+2028 and U+2029 escaped);
  - it writes the saved plain text into the markup: pillar names, titles and link labels and addresses (dropping links the portal no longer lists, like `live.ts`), the announcement bar, `data-c` text, `data-href`, `data-mailto`, the logo and the copyright year. Rich text stays with `live.ts`, which sanitizes it.
  - It strips `If-None-Match` and `If-Modified-Since` before fetching the built page and removes the `ETag` from the result, so a browser never keeps a copy with older content.
  - If reading the content fails, the built page goes out unchanged.
- Boot script (both layouts, still identical): `window.__servedContent(doc)` reads that JSON tag. The font and `__paintPillars` use it first and the browser's saved copy second; the early `/api/content` request only starts when the tag is missing. The `astro:before-swap` paint reads the tag on the incoming page.
- `live.ts` `run()`: when the tag is there it applies it, saves it to `localStorage` and reveals the page with no request. Otherwise it does what it did before.
- `Foundation.astro`: the nav links now point at `/about/` and `/contribute/`. Pages serves those pages at the trailing-slash address and redirected `/about` there, so every in-site move used to make an extra round trip (and would have run the function twice).

Cost: on the free plan, Pages Functions and KV each allow 100,000 requests a day. A landing page view now runs the function for that page and for the two pages the site preloads when their nav links are on screen (`prefetchAll`, viewport), so about 3 function runs and 3 KV reads per landing, against 1 before. That covers roughly 30,000 landings a day. A move between pages can add one more run when the browser does not reuse the preloaded copy. If traffic ever gets near the limit, switch `prefetch.defaultStrategy` in `astro.config.mjs` to `'hover'`.

Testing: checked with `wrangler pages dev` and local KV (routing, headers, the escaped JSON round trip, text and link rewrites), and in jsdom (no `/api/content` call on served pages, a stale browser copy loses to the served content, the swap paint uses the incoming page, and the built page alone still falls back to the request). Local `astro dev` has no functions, so it uses the fallback.

Files changed this run: `src/assets/fonts/*` (new), `src/styles/global.css`, `src/layouts/Base.astro`, `src/layouts/Page.astro`, `src/scripts/live.ts`, `src/scripts/portal.ts`, `src/components/Foundation.astro`, `functions/_lib/page.js` (new), `functions/index.js` (new), `functions/about.js` (new), `functions/contribute.js` (new), `HANDOFF.md`.

## Changelog 2026-12-22: Accessibility pass on the four pillars (WCAG 2.2 AA)

Covers each pillar's column and panel, its phone card, and its "Our impact" page. About, Support and the staff portal were not part of this pass. The look is unchanged on purpose.

What changed:
- **Tab order:** in `Towers.astro` each column's button now comes before its panel. Before, Tab skipped every panel, so the partner links and "Our impact" could only be reached with Shift+Tab.
- **Keyboard on a column:** focus still opens it. Enter or Space toggles it and Escape closes it, with focus staying put (`.is-dismissed` in `stage.ts` and `global.css`). On phones and at high zoom, Enter opens the card.
- **Card and impact page:** focus moves in on open and back to where it was on close, and what sits behind is `inert`. After a mouse or tap close, the column still rises as before. The card names itself after its pillar, and its copied ids get a `card-` prefix so none repeat.
- **Spoken names and structure:** a column's button is named by the label on it, so a rename in the portal is spoken too. The page's `h1` is now hidden text in `index.astro`, because phones hide the wordmark. Impact cards are a list. Staff "H1" and "H2" text inside a pillar is announced as level 3 and 4 (`aria-level`), with the same look. Links that open a new tab say so.
- **Focus ring:** ivory on the navy bars, where the blue ring could not be seen. Only keyboard users see it.
- **Zoom:** the phone card scrolls when it is taller than the screen, and in windows under 580 px high the panel does too. Before, their tops were cut off.
- **Components:** `src/components/ui/` (new) has Heading, Text, TextLink, Button, Field, ChoiceGroup and FormStatus. The pillar buttons already use Button.

Still open, because the fix would show (lowest measured contrast, 4.5 needed):
- **Pillar names on the columns:** 1.7. Passes at 4.7 or more with the `.face--front` stops at 8% and 18% (now 12% and 30%) and its glare (`::before`) at `opacity: .35`.
- **"Our impact" and Back buttons on hover:** 2.9. Passes at 4.5 with `.metal--dark:hover::before{ opacity: .55 }`.
- **Hilton, Daya and HAWC buttons on hover:** 1.7. Passes at 5 or more with a darker start to each hover gradient and a glow of `.15`.
- **Floating columns:** they bob without end and have no pause control (WCAG 2.2.2). Stopping the bob after 5 seconds, or a small pause button, would pass. It already stops for visitors who ask their device for less motion.

Files changed this run: `src/components/Towers.astro`, `src/components/Brand.astro`, `src/components/ui/*` (new), `src/pages/index.astro`, `src/scripts/stage.ts`, `src/scripts/live.ts`, `src/styles/global.css`, `HANDOFF.md`.
