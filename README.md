# LumaDeck Studio

A presentation workspace with 16 original design systems, 14 editable slide
layouts, Gemini generation, private cloud saving and real PPTX/PDF exports.

Production: **https://lumadeck-mobile.vercel.app**. Classic workspace and its
existing history remain at `/v4.html`. Read [STATUS.md](STATUS.md) for current
deployment and acceptance evidence; a source/build check is not live AI proof.

## Use it

1. Open a template to start immediately, without an account or provider key.
2. Edit slide content, charts, tables, notes, design, brand colour and proportions.
3. Export editable PowerPoint, vector PDF, SVG, an editable JSON backup or notes.
4. Sign in to the existing Lumadeck account system to save across devices.
5. Once Gemini is connected, enter a brief, sources and settings, then generate.
   Generation is server-side. An open chat or local computer is not the worker.

Templates cover Minimal, Editorial, Dark, Business, Creative and Education.
The gallery opens complete 14-layout template kits and offers one-click download
of all 16 styles. Each kit includes editable PPTX, vector PDF and an importable
LumaDeck JSON project. The public ZIP contains 48 presentation/project files plus
the instructions and Noto licence; all its content is clearly marked placeholder
material. A six-slide quick starter remains available on the Create screen.
Generation controls include 3–40 slides, 9 languages, audience, 7 purposes,
5 tones, 3 text densities, speaking time, notes, supplied citations, 16:9/4:3,
brand name, accent colour and footer. Maximum quality selects Gemini 4 Carbon;
balanced selects Gemini 4 Argon, and faster selects Gemini 4 Hydrogen. Model IDs
and the Interactions contract were checked against Google's November 2026 docs.

Charts support columns, lines (including negative values) and proportions.
Table editing accepts tab-separated spreadsheet cells. Content stays structured
and editable; SVG/PPTX/PDF share scene geometry. PowerPoint uses portable
Arial/Georgia fonts. PDF embeds the included OFL-licensed Noto fonts; font
substitution in PowerPoint can produce small visual differences. Layout warnings
identify content that should be shortened. Imported/project data is validated;
unsupported fields and excessive content are bounded.

## Editing and rehearsal

Undo and Redo are available in the editing toolbar. Ctrl/Cmd+Z undoes an edit;
Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redoes it. Successive typing in the same field is
grouped; changing fields, navigating slides and structural changes stay separate.
The last 50 edit groups are available until another presentation is opened or
the page is reloaded. Layout defaults are included in their Undo step.

Find & replace (Ctrl/Cmd+F or Ctrl/Cmd+H while editing) searches the presentation
title, brand and visible slide content. Match case, Unicode whole words and
speaker notes are optional. Results open the corresponding slide. Replace all
is one reversible edit; oversized replacements and empty titles are rejected
without partial changes. Chart numbers and source references are excluded.

Incomplete chart labels, values or proportions are retained in the device draft,
including after navigation or a page reload. The preview keeps the last valid
chart and shows a warning. Correct the inputs before saving, exporting or
presenting. A temporarily blank slide headline can also reopen for correction.

Present includes speaker notes, an upcoming-slide preview, an elapsed timer,
a 1–180 minute rehearsal target, pause/resume/reset, a blank screen and optional
fullscreen. Notes appear on the same screen; hide them before sharing it with
an audience. Use arrows, Page Up/Down or Space to navigate, Home/End to jump,
N for notes, B for a blank screen, F for fullscreen and Esc to exit. Fullscreen
availability depends on the browser. The clock measures elapsed time across
background-tab delays and excludes pauses; it resets for each new presentation.

## Development and verification

### Device recovery and multiple tabs (Studio 2.2)

The Recovery button saves a manual checkpoint, lists up to three restore points
and opens an earlier state as a separate draft. Before changed content is written,
the previous state is captured at most once every five minutes. Checkpoints stay
in this browser and rotate after three points; account saves are separate.

Download recovery backup works with unfinished chart input and a blank slide
headline. Import the .lumadeck-backup.json file using My presentations → Import
project. The backup includes slide content and pending chart text; it excludes
account identifiers, session data and internal device revisions. Ordinary editable
project imports still work.

Updated tabs coordinate device writes with Web Locks and compare per-draft
revisions. A stale tab keeps its edits in memory and offers a separate draft or
keeps a copy before opening the saved version. Unrelated draft saves merge with
the latest library. Opening a draft without edits does not change its revision.
There is no silent 20-draft eviction: up to 200 drafts can be retained, subject to
browser storage capacity. Capacity, corrupt storage or quota failures leave the
existing stored data unchanged and show a recovery action. Unreadable individual
records are kept while healthy drafts remain accessible.

If a browser cannot provide Web Locks, device writes are refused visibly; account
saves and downloadable backups remain available. Pending or failed device writes
activate the browser's leave-page guard where supported. Signing out clears
account-scoped restore points and updates other open tabs too. Browser data is
local to this origin/device and is not a cloud backup.

Implementation references: [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)
and [storage events](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event).

### Mobile, slide settings and AI revision

At phone width the editor has a fixed Slides / Edit / Design / Notes dock, 44px
primary touch controls and 16px form text. The table grid supports direct cell
editing, adding/removing rows and columns, and rectangular spreadsheet paste.
Overflow stays inside the table or thumbnail rail. Desktop keeps its inspector.

Each slide can override its design system, accent, background, headline font and
text scale (80–120%). These settings use the same SVG/PDF/PPTX scene renderer.
Presentation settings include subtitle, summary, language, footer and slide numbers.

Slide motion includes none, fade, rise, slide and gentle zoom, 150–1600ms duration,
0–1000ms delay and 0–120 seconds before advancing. Zero means manual advance.
Present has an explicit autoplay switch; hidden tabs and a blank screen pause
scheduled advances. Reduced-motion preferences disable entrance animation.
Animated HTML export is a self-contained player with a hashed-script CSP, navigation,
blackout and optional autoplay. It excludes speaker notes and makes no network calls.
PDF, SVG and editable PPTX exports remain static; motion metadata stays in project JSON.

AI edit revises the current slide or the whole deck into a new account copy.
Standing instructions travel with the project. Self-review tells Gemini to plan,
critique and refine inside one response. The local quality panel checks text fit,
repetition, density, custom contrast and missing chart evidence; it can compose
the repair instruction itself. This is a layout/content review, not fact verification.
Each submitted revision uses one provider request and the existing generation quotas.
The server merges only selected target slides, preserves their IDs/design and leaves
other slides untouched. Charts, tables and metric values are protected by default;
the explicit data-protection control can be turned off for deliberate data changes.
The original saved deck stays intact. Provider responses are bounded to 4 MiB;
there are no automatic paid retries or unbounded self-improvement loops.

Real Gemini revision and generation acceptance still requires the owner key.
The synthetic local fixture verifies UI/job behavior without calling a real model.

Use Node 24. Dependencies and lockfile are pinned.

```sh
npm ci
npm test
npm run build
npm run check
npm run test:integration
npm run dev
```

Local preview binds only `127.0.0.1:4888`. Normal preview has no account service
and no provider key. `npm run dev -- --fixture` is an explicitly synthetic,
ephemeral test environment; it never calls Google and is not deployed.
`LUMADECK_WORK_DIR` can place generated verification files outside the repository.

Tests exercise real export file structures/fonts/dimensions, all design/layout
combinations, validation and escaping, current Gemini REST response parsing,
sanitized failures, authentication, cross-user isolation, CSRF origin checks,
idempotency, background work, optimistic write conflicts and real local HTTP.
Local HTTP uses an isolated in-memory store. Hosted storage is checked separately
with synthetic accounts; never reuse an owner's credentials for tests.

## Hosting

The existing Vercel project `lumadeck-mobile` builds the static app into `dist`.
`/api/studio/*` rewrites to the new `lumadeck-studio-api` Supabase Edge Function.
Other `/api/*` routes retain the existing auth/history backend. There is no
browser API key, local agent queue, external app-builder prompt or local daemon.

The additive schema is [supabase/studio-schema.sql](supabase/studio-schema.sql).
It uses private storage, RLS, no anonymous/authenticated grants, existing account
sessions and explicit owner predicates. The bundled Edge entry is built from
`supabase/studio-entry.ts`. Deploy only `lumadeck-studio-api`; the checked-in
legacy function is a recovery/source snapshot and must not be overwritten by
the Studio deployment. Never change unrelated shared-project resources.

Jobs are recorded before dispatch. Atomic claims and a per-account request UUID
prevent duplicate generation on repeated submissions. Provider requests use
structured JSON with bounded thinking/output. Incomplete responses fail visibly;
template text is never presented as Gemini output. Supplied-source references are
filtered against the user's brief/source material; that is not independent fact
checking. No automatic paid retries occur after an uncertain result.

Current launch bounds: 2 active jobs and 12 attempts per account per rolling day;
4 active and 24 attempts across the Studio per rolling day; 200 saved items per
account. Failed provider attempts count toward the generation limits. The worker
has a 110-second provider timeout; a worker interruption becomes a visible failed
job after five minutes when the library is refreshed. Very long, high-reasoning
requests may need fewer slides. Edge background execution has platform limits;
it is not an unbounded durable compute service.

## Connect the owner Gemini key later

Set **GEMINI_API_KEY** in the existing Supabase project's Edge Function secrets,
not in Vercel public variables, frontend inputs, Git, `.env.example` or reports.
Optional `LUMADECK_GEMINI_MODEL` may override the three supported model IDs;
leave it unset to respect each deck's quality selection. Existing Supabase
database environment variables are managed by the platform; do not copy them.

No real model invocation or paid model credits are used before the owner supplies
and authorizes the key. After connection, perform a real 3–6 slide acceptance:
submit once, leave/reopen the library, inspect the output, edit and save, export
and open PPTX/PDF, then compare 16:9 and 4:3. Model access, cost, quality and
latency remain unverified until that acceptance completes. Carbon is a paid model.

## Availability and recovery

Vercel and Supabase serve the app independently of this workstation. The hourly
GitHub Actions uptime workflow checks public assets, storage health and expected
unauthenticated responses without calling Gemini. Run it manually after a
release. GitHub schedules may be delayed and do not provide a guaranteed SLA.
Supabase free-plan inactivity pauses, account quotas and platform incidents can
still affect availability. No subscription or paid plan was changed.

The previous production deployment remains available for rollback. To roll back
the UI, promote the recorded previous Vercel deployment; keep the additive
Studio table/function, which do not change the legacy API. Use the existing
provider dashboards for incidents; do not restart unrelated Claude/Veltrix work.

Never log private decks, source material, cookie tokens, password fields or keys.
Account drafts are scoped per account in browser storage. Sign-out clears that
account's cached drafts and visible content. Session expiry hides account content
while preserving scoped drafts for the same account to recover after sign-in.
