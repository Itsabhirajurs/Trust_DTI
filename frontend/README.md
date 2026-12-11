# TrustDTI frontend

Next.js 15 + React 19 + TypeScript + Tailwind CSS v4 rebuild of the TrustDTI
research dashboard.

This folder contains **Milestone 0: design foundation**, the **Milestone 1
local API foundation**, the **Milestone 2 typed client**, the complete
**Milestone 3 page wiring**, the **Milestone 4 guided experience** and the
post-M6 website split (`D-029`) in the repo root (`api/`). The design tokens,
copy deck, component primitives, Storybook gallery, generated OpenAPI types and
TanStack Query client are in place. The showcase is the front door at `/`; the
working prototype is the five result views: Disease explorer, Candidates,
Router, Model evidence and Fusion V1 Scoring. A non-gating first-visit tour,
searchable glossary drawer and contextual help sit over the result views. The
website owns Overview, About, System, Evidence, Prototype and Boundaries.

## Commands

```bash
npm install
npm run dev             # http://localhost:3000
npm run storybook       # http://localhost:6006
npm run build
npm run build-storybook
npm run typecheck
npm run lint
npm run test
npm run types:api       # regenerate with the local API running
npm run check:public-text  # rendered-text leakage check; needs API + production build
npm run verify          # typecheck + lint + tests + public-text check
```

## Local API

The frontend is backed by a read-only FastAPI service over the existing Python
data and model layer. Run it from the repo root in a second terminal:

```powershell
uv pip install --python .\.venv\Scripts\python.exe -r requirements-api.txt
.\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Or use `scripts\dev\start_api.ps1`. API docs: `http://127.0.0.1:8000/docs`.
The typed client defaults to `http://127.0.0.1:8000`; override it with
`NEXT_PUBLIC_API_BASE_URL`. Regenerate `src/lib/api/schema.ts` with
`npm run types:api` while the API is running. The five result views are live:
the Disease explorer, Candidates, Router, Model evidence and Fusion V1 Scoring.
Overview is available from the API for compatibility but is no longer an app page.

## Routes

| Route        | Purpose                                      |
| ------------ | -------------------------------------------- |
| `/`          | Showcase website: Overview, About, System, Evidence, Prototype and Boundaries |
| `/showcase`  | Alias for the same showcase                  |
| `/disease`   | Live single-disease evidence explorer        |
| `/candidates`| Live label-blind candidate triage (default entry) |
| `/router`    | Live deterministic evidence router           |
| `/models`    | Live full-dataset model evidence, with pilot and original checkpoint context |
| `/scoring`   | Live local Fusion V1 pair scoring (full dataset default, pilot optional) |
| `/overview`  | Redirects to `/#overview` on the website     |
| `/about`     | Redirects to `/#about` on the website        |
| `/design`    | Removed; returns `404`. Component coverage is in Storybook. |

## Structure

```text
public/
  showcase/             # Static website served at / and /showcase
    index.html          # Overview, About, System, Evidence, Prototype, Boundaries
    styles.css
    scene.js
src/
  app/
    (app)/              # Shared AppShell routes
      disease/           # Live search/detail, graph, tables, fixtures, stories
      candidates/        # Live candidate map, table, detail, fixtures, stories
      router/            # Live policy matrix, simulator, routes, fixtures, stories
      models/            # Live evidence, baseline tabs, replica status, stories
      scoring/           # Live local Fusion V1 pair scoring, result, stories
      overview/          # Legacy redirect to /#overview
      about/             # Legacy redirect to /#about
    globals.css          # Tailwind theme + design tokens
    layout.tsx           # Inter font, metadata, toaster
  components/
    ui/                  # Button, card, badge, inputs, tabs, alerts, etc.
    api-states.tsx       # Shared loading, error and boundary states
    app-shell.tsx        # Five-view sidebar, topbar, guide, mobile sheet, footer link
    guided-tour.tsx      # Non-modal first-visit tour and local persistence
    guided-tour-state.ts # Pure tour state/read/resume helpers
    help-center.tsx      # Guide drawer, glossary search and shortcuts
    help-tip.tsx         # Inline contextual glossary tooltip
    route-announcer.tsx  # Polite route-change announcements
    wireframe.tsx        # Labelled chart/table/graph placeholders
    router-simulator.tsx
  content/copy.ts        # Copy deck, five-view navigation, glossary, page copy
  lib/
    api/                 # Generated OpenAPI types, client, query hooks
    design-tokens.ts     # Palette, type scale, motion tokens
    router-policy.ts     # Pure deterministic router policy
    use-prefers-reduced-motion.ts
  stories/               # Foundations stories
```

## Design rules

- Refined clinical light theme only.
- Palette: ink `#183153`, blue `#2876b9`, teal `#159b85`, amber `#d99235`,
  red `#b24a4a`, purple `#7856a6`, canvas `#f2f6fa`.
- Measured = teal, curated = blue, predicted = purple, uncertain = amber,
  negative = red. Never colour-only.
- Motion: 120ms micro, 180ms standard, 240ms overlay, 320ms chart, 600ms
  count-up. Transform and opacity only. `prefers-reduced-motion` is honoured.
- Reading target: grade 8–10. Labels stay visible; errors explain the fix.
- Target: WCAG 2.2 AA, keyboard-first core journeys.

## Scientific boundaries

The website owns the detailed scientific rules at `/#boundaries`. The result
views keep their own evidence notes, and the app footer links back to the website
with one research-use disclaimer. The UI never labels or adjudicates a pair,
never turns a prediction into a measurement, and never opens sealed cases. Pilot
results are not clinical validation. Human annotation remains pending.

## Next milestones

1. M1 API foundation: done for health, overview, diseases, disease detail and
   candidates.
2. M2 typed API client and TanStack Query wiring: done, including router, model
   evidence, baseline, fusion metrics and fusion scoring endpoints.
3. M3 page wiring: complete for the five result views: Disease explorer,
   Candidates, Router, Model evidence and Fusion V1 Scoring.
4. M4 guided experience: complete. First-visit tour with skip/resume and keyboard
   controls, searchable glossary drawer, contextual help and route announcements.
5. Visual regression, axe, Lighthouse, keyboard-only journey review and final QA
   (M5): complete. Chrome and Edge report zero axe violations and zero document
   overflow at 375, 768 and 1440 px; desktop Lighthouse performance is `0.98` and
   all accessibility/best-practices/SEO scores are `1`. Mobile performance is
   `0.81` and remains below the `0.90` target. The M6 cutover is complete;
   Streamlit has been removed.
6. Post-M6 split (`D-029`): complete. The showcase is the front door at `/`; the
   prototype is the five result views. Overview, About and the global boundaries
   dialog are no longer part of the prototype. Week 12 screenshots were refreshed
   for the split, with the old seven-page Overview/About images archived.
7. Public reporting hardening (`D-030`, `D-031`): complete. The full-dataset
   Fusion V1 model is the default on `/models` and `/scoring`; the pilot and
   original research checkpoint remain as context. Compound labels are readable,
   chart marks are deterministic in headless rendering, `/design` returns `404`,
   and `npm run check:public-text` fails on visible internal week or milestone
   labels. AI-assisted dashboard code is disclosed in `D-031` and the entrypoint
   headers.
