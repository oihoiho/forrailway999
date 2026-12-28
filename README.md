# Max Beullens — A Portfolio Without a Website

An experimental portfolio for a web designer and developer. A scroll-driven film, made live from thousands of WebGL particles and procedural Web Audio, tells the story first. Only at the final reveal does it turn into the portfolio: introduction, selected work, capabilities and contact.

- **Stack:** Vite 8, React 19, TypeScript, Three.js (WebGL2), Web Audio API, CSS.
- **Hosting:** Cloudflare Pages (static files only, no Functions, no paid backend).
- **Runtime dependencies:** none beyond the bundled fonts and Three.js. No analytics, cookies or third-party requests.

---

## Quick start

Requirements: Node.js `^20.19` or `>=22.12` and npm.

```bash
npm install
npm run dev       # http://127.0.0.1:5173
```

Production build and local preview:

```bash
npm run build     # type-check, then write dist/
npm run preview   # serves dist/ at http://127.0.0.1:4173
```

`dist/` is included in this archive and is ready to upload as-is.

---

## Deploy to Cloudflare Pages

### Option A — Connect a Git repository (recommended)

1. Push this project to GitHub or GitLab (do not commit `node_modules`, `.env` or `dist` unless you want to).
2. In the Cloudflare dashboard, open **Workers & Pages → Create → Pages → Connect to Git** and select the repository.
3. Use these build settings:
   - **Framework preset:** None / Vite
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/`
   - **Environment variable (optional):** `NODE_VERSION=22`
4. Save and deploy. `public/_headers` and `public/_redirects` are copied into `dist/` by Vite, so security headers, cache rules and the single-page fallback are applied automatically.

### Option B — Direct upload with Wrangler

```bash
npx wrangler login
npx wrangler pages project create max-beullens-portfolio   # first time only
npm run deploy
```

`npm run deploy` runs `npm run build` and then:

```bash
npx wrangler pages deploy dist --project-name=max-beullens-portfolio
```

`wrangler.jsonc` already names the project `max-beullens-portfolio` and points to `./dist`. A custom domain can be added later in the Cloudflare Pages dashboard under **Custom domains**.

No environment variables, secrets, databases or server code are needed.

---

## Before you publish: verify these items

All editable content lives in **`src/data/portfolio.ts`**.

1. **Contact email and profile links are placeholders.** I could not verify a public email address or professional profiles for Max Beullens. Confirm or replace:
   - `hello@maxbeullens.com`
   - `github.com/beullens`
   - `linkedin.com/in/maxbeullens`
   - `instagram.com/maxbeullens/`
   These feed the hero, contact section and footer.
2. **Project roles, descriptions and technologies are editorial copy.** Northframe, Veylora Digital and Nexus Commons link to their live public sites, but I could not verify Max's exact role or the technology stack of each project. Edit the `role`, `description`, `technologies` and `category` fields to match the real facts.
3. **Project images:**
   - `public/work/northframe.webp` — screenshot of `northframe.ee/en`.
   - `public/work/veylora.webp` — screenshot of `veyloradigital.com`.
   - `public/work/nexus-commons.webp` — an **interpretive preview** made for this portfolio, not a screenshot. `nexus-commons.org` blocked automated access. The card says "Interpretive visual preview"; replace this image with your own screenshot when you can and remove `previewNote` in `src/data/portfolio.ts`.
   - `public/work/particle-field.webp` — a still captured from this site's own film.
   Recommended image size: 1440 × 1000, WebP. Keep the monochrome look.
4. **Project facts.** Nexus Commons statistics (4,691 co-ops, 58 countries, 6 sectors) and source names come from its public site at the time of writing. Re-check them if the live site changes.
5. **Rights.** Project names, logos and screenshots belong to their owners. Use them only with permission.

---

## The experience

### Film: scenes 01–06 (first part of the page)

| Scene | Mood | Particle typography and formations |
| --- | --- | --- |
| 01 Introduction | Near darkness, slow drift | "Not everything starts with a plan." → scatter → "Sometimes it starts with an idea." Camera moves forward. |
| 02 Creative process | Streams, rings, lattice, blocks | "Imagine." → vortex → "Create." → streams → "Build." → structured flow field |
| 03 Identity | Pull-back, huge type, then a living wave | "Max Beullens" → wave → "Designer. Developer. Creator." |
| 04 Philosophy | Constructing architecture, grids, frames | "I don't just build websites." → "I build experiences." |
| 05 Work | 3D interface panels, browser windows, floating cards | "Every detail matters." → "Every experience is intentional." |
| 06 Reveal | Particles rush the camera, brightness rises, then silence | "Let's Build Something." → explosion → camera pulls back → portfolio rises |

Every word is sampled from a font, converted into particle targets and rebuilt by the same particles that were previously somewhere else. No text, headings, cards or navigation are shown in the film area.

### Controls

- **Scroll, swipe or use the keyboard** (arrows, Page Up/Down, Space) to drive the whole timeline. Scroll position is smoothed in the engine and drives scene blending, camera moves, lighting and audio cues.
- **Sound:** audio starts only after a user action (scroll, key press, touch or the sound button). The sound button (top right) is the explicit mute/unmute control. Sound fades to silence around the explosion at the end of Scene 06.
- **Right-hand scene rail:** click a line to jump to that chapter (desktop).
- **Scroll cue:** at the start, click the cue to advance to Scene 01.
- **Skip link:** press Tab on load and choose "Skip the film and go to the portfolio".
- **Replay:** the footer button returns to the start of the film.

### Scene 07: portfolio

- **Introduction** — concise statement, two actions.
- **Selected work** — four project rows with preview, name, description, role, technologies and a live link.
- **Capabilities** — web design, frontend development, interactive experiences, creative direction, motion design, responsive web development and Cloudflare deployments. Divided list, no skill bars.
- **Contact** — mailto button, copy-email button, professional profile links, footer.

---

## How the particle film works

| File | Role |
| --- | --- |
| `src/engine/ParticleEngine.ts` | Three.js renderer, shaders, particle simulation, trails, pointer repulsion, explosions, camera, adaptive quality, resize and context-loss handling. |
| `src/engine/formations.ts` | Builds every target formation. Text is sampled from a hidden 2D canvas with Instrument Sans 700, split by wide/narrow layouts, then turned into 3D points. Environments (rings, lattice, blocks, ribbons, architecture, interfaces, streams, wave, stars) use segment and curve samplers. |
| `src/engine/timeline.ts` | Keyframes, transition styles (`converge`, `explode`, `stream`, `vortex`, `flow`, `construct`, `hold`), camera path, scene index and lighting curves. |
| `src/engine/noise.ts` | Seeded simplex noise and random helpers. |
| `src/audio/Soundtrack.ts` | Fully procedural Web Audio score: drones, sub-bass, pads, filtered air noise, convolution reverb with a generated impulse, feedback delay, sparse tuned notes, impacts, whooshes and reversed textures. Scene cues fire from timeline thresholds. |
| `src/App.tsx` | Boots the engine and audio, maps scroll, handles reduced-motion changes, WebGL failure and user gestures. |
| `src/components/FilmOverlay.tsx` | Sound button, scene rail, scroll cue. |
| `src/components/Portfolio.tsx` | Portfolio sections and interactions. |
| `src/data/portfolio.ts` | All text, contact data, projects, capabilities and the screen-reader film transcript. |
| `src/styles/*.css` | Design system, film stage and portfolio styles. |

### Simulation facts

- **GPU particle rendering:** three Three.js layers share one dynamic position buffer — a fine core (`Points`), a soft halo (`Points`) and velocity-based trail segments (`LineSegments`). All use custom additive shaders.
- **Per-particle forces:** spring attraction to the blended target, damped velocity integration, a 3D simplex-noise flow field, pointer repulsion, and radial impulses at the two explosion beats. Particles travel between formations; letters are not drawn as text.
- **Transition styles** change easing, stagger, spring strength and spatial offset per particle: vortex (Create), stream (Imagine, Build, streams), explode (scatter, final reveal), construct (architecture, interfaces), flow (phil2 → intent, wave), converge (Max, Let's Build).
- **Camera:** scroll-driven zoom, pan and roll plus slow drift and pointer parallax.
- **Adaptive particle counts:** about 17,000 particles on desktop, 9,600 on tablets/coarse pointers, 7,400 on phones; lower on devices with 4 GB memory or ≤4 CPU cores; 5,200 or fewer in reduced-motion mode.
- **Adaptive resolution:** pixel ratio is capped (1.75 on phones, 2 on desktop). If average frame time stays above 27 ms, internal resolution drops in steps to 0.6× before the next quality step would trigger. Dot size scales with viewport width so mobile type stays fine.
- **Reduced motion:** honors `prefers-reduced-motion`. Uses fewer particles, static type, damped camera drift and noise, no pulsing sound ring, no reveal transforms, and a shorter scroll track. The WebGL scene still responds to scroll.
- **No WebGL:** if WebGL cannot start, the film is hidden and the full portfolio is shown immediately with the header.
- **Context loss / tab hidden:** the animation loop pauses and resumes.

### Typography and colour

Almost only black, off-white and silver. Fonts are bundled locally through Fontsource: Instrument Sans Variable (UI, headings, particle sampling), Instrument Serif (italic accents) and IBM Plex Mono (labels). The film type is sampled at runtime with Instrument Sans 700 on an offscreen 2D canvas, then rebuilt when the viewport changes.

---

## Accessibility

- The film canvas is `aria-hidden`. A hidden transcript of all on-screen film phrases is provided for screen readers in the scroll track.
- A skip link lets keyboard and assistive-technology users go straight to the portfolio.
- The scroll cue, sound button and scene rail are real buttons with labels and `aria-pressed` / `aria-current` states. When the film ends they are removed from the tab order and hidden.
- Colour contrast: body copy uses off-white or soft grey on near-black. Focus outlines are visible.
- `prefers-reduced-motion` and `prefers-color-scheme` (dark) are respected. The page is dark-only by design.

## Browser support

Built and checked in Chromium (desktop and emulated phone). It uses standard WebGL2/WebGL1, Web Audio and CSS features supported by current Chrome, Safari (macOS/iOS) and Firefox. The `AudioContext` setup includes a `webkitAudioContext` fallback, and `createStereoPanner` has a fallback route.

Please do a final check on real Safari (macOS and iOS) and Firefox before launch, especially audio start after gestures and scroll feel.

## Privacy and performance

- No analytics, trackers, cookies, remote fonts or API calls. All assets are served from the same origin.
- Audio is generated in the browser and uses no audio files.
- `public/_headers` sets a Content Security Policy, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY` and a permissions policy, plus immutable caching for `/assets/*`.
- `public/_redirects` provides the SPA fallback to `index.html`.
- Main JS bundle: about 784 kB (≈216 kB gzip). CSS is about 31 kB (≈7 kB gzip). Fonts and project images add about 0.6 MB, split by image and Unicode range.

---

## What was checked, and what was not

**Checked during build (headless Google Chrome on this machine):**

- `npm run build` passes (`tsc --noEmit` + Vite production build); `dist/` was generated from the final source.
- Film renders in WebGL2 at 60 fps in the test window; screenshots reviewed for every scene at desktop (1440 × 1000) and phone (390 × 844, 2× pixel density): opening darkness, both Scene 01 formations, Imagine/Create/Build, Max Beullens, wave, identity line, architecture, both philosophy phrases, interfaces, both work phrases, Let's Build Something, flash/aftermath, hero and full portfolio.
- Portfolio sections reviewed at desktop and phone widths: hero, four project rows (including the Particle Field image), capabilities, contact, footer.
- Real input tests: mouse wheel auto-starts audio and scrolls; sound button toggles on/off and updates its label and pressed state; scroll cue and scene rail jump to the right progress; Tab reveals and focuses the skip link; Enter on the skip link lands on the portfolio; header "Work" link scrolls to the work section; footer "Replay the film" returns to the top.
- Reduced-motion emulation: `prefers-reduced-motion` lowers the track height and particle count, disables the sound pulse animation and shows no overlapping hero text during the final formation.
- WebGL failure emulation: the film collapses, header becomes active and the full portfolio is shown immediately.
- No runtime JavaScript exceptions appeared during these tests. The only console output was the expected Three.js WebGL context error during the forced WebGL-failure test.

**Not checked:**

- The soundtrack was not listened to. Headless tests confirm the audio context starts and the toggle/graph run, but not how it sounds. Listen to the full scroll-through with headphones and tune the score in `src/audio/Soundtrack.ts` if needed.
- Layout and interaction were not tested on real Safari/iOS or Firefox, or on physical phones/tablets.
- Content facts and contact details were not confirmed with Max Beullens. See "Before you publish" above.

---

## Project structure

```
.
├── dist/                      production build (ready to deploy)
├── public/
│   ├── _headers               Cloudflare Pages headers + CSP
│   ├── _redirects             SPA fallback
│   ├── favicon.svg
│   └── work/                  project preview images (.webp)
├── src/
│   ├── audio/Soundtrack.ts    procedural Web Audio score
│   ├── components/            FilmOverlay, Portfolio, Icons
│   ├── data/portfolio.ts      all editable content
│   ├── engine/                ParticleEngine, formations, timeline, noise
│   ├── styles/                global.css, film.css, portfolio.css
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── wrangler.jsonc
└── README.md
```

## Credits

- Three.js — MIT License.
- Instrument Sans, Instrument Serif and IBM Plex Mono — SIL Open Font License, served through Fontsource.
- Design, code, particle systems and sound for this site: built for Max Beullens, 2026.
