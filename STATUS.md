# Lumadeck continuation checkpoint

Updated: 2026-11-29, Asia/Tashkent. Owner: Shahboz Rahmonov.
Source: D:/WorkAI/Projects/Lumadeck, Rahmowin-1st/Lumadeck.
Working branch: codex/gemini-presentation-studio; the application code is also on main.
Initial HEAD: e5562585237749628064ee7c7476e9c566137050.

## Current result

Production: https://lumadeck-mobile.vercel.app
Templates: https://lumadeck-mobile.vercel.app/downloads/LumaDeck-16-Design-Templates.zip

16 original styles, 14 editable layouts per complete kit, a six-slide quick starter,
editor, presenter, device drafts, private account storage, real PPTX/PDF/SVG/project/
notes exports. The ZIP has 16 editable PPTX, 16 vector PDF, 16 editable JSON projects,
instructions and an OFL licence. Every deck in that pack contains 14 layouts.
Template content is explicitly placeholder material; it is not Gemini output.

The generation pipeline calls Google directly from the server using Gemini 4 Carbon
(maximum), Argon (balanced) or Hydrogen (faster), structured JSON and bounded output.
GEMINI_API_KEY is absent. The live API reports key_required. No real Google call or
paid inference occurred. A missing key creates no fake queued job or substitute deck.

## Draft recovery — frontend 2.2.0

The Recovery dialog adds three local restore points, manual checkpoints and
lossless recovery backups for unfinished chart edits. Restore creates a separate
draft. Web Locks and per-draft revisions prevent cooperating updated tabs from
overwriting stale work. New writes merge with the latest library. The 20-draft
silent eviction is removed; capacity/quota/corruption failures preserve existing
stored bytes and show a backup/recovery path. A read-only tab open is a no-op.

Local evidence: 63 tests, build/static and HTTP integration. Actual browser flows
covered checkpoint creation, restoring a separate copy, concurrent stale edits
and their safe fork, real backup download/import with a trailing-comma chart,
subsequent account fixture save, mobile dialog fit and cross-tab sign-out clearing.
The local auth fixture now supports explicit synthetic sign-out/revocation; no
real account credentials or provider calls are involved.

This is a frontend release. Backend Studio 2.1.0 / Edge v4, schema and Gemini
configuration remain unchanged. Current cloud/CI/browser evidence is recorded
in the workspace verification JSON after release. Local history is browser-scoped;
real phone and PowerPoint desktop acceptance remain pending.

## Mobile and deep editing — Studio 2.1.0

Phone editing now uses Slides / Edit / Design / Notes panels, larger touch targets,
16px inputs and a cell-based table editor. Slide-specific style/font/scale/colour,
presentation metadata/footer options, persistent AI instructions and motion/timing
are editable in the app. HTML export is an animated, offline audience player;
PDF/PPTX remain static. Reduced motion, manual navigation and autoplay controls apply.

AI edit creates a separate account copy. The server validates the source snapshot,
merges only selected slides, preserves IDs/design and protects charts/tables/metrics
by default. Quality checks can compose an improvement instruction. The model is
asked to plan and review inside one response; each revision is a single bounded
provider request under the existing job quotas, never an unbounded loop.

Local evidence: 55 tests, build/check and HTTP integration passed. Mobile browser
checks covered table edits/row-column actions, actual setting persistence, 44px dock,
no page overflow, saved custom motion, automatic repair instructions and a synthetic
one-slide revision that kept the original copy. The actual downloaded HTML player
was opened: rise animation at 0.85 seconds, timed advance to slide 2, blackout and
no console/CSP errors passed. Speaker notes were excluded from its bytes.

The release's exact commit, hosted Edge version/deployment and final live checks
are recorded in the workspace LUMADECK_VERIFICATION.json. The previous Studio
function v3 was saved as a rollback source before deploying this backend change.
No schema/credential/billing changes are required. Real Gemini acceptance remains
pending the owner key; provider calls and credits used in this work are zero.

## Editor upgrade — 29 November 2026

The continuation upgrade adds a 50-group Undo/Redo history, Unicode Find & replace,
and a rehearsal workspace with speaker notes, next-slide preview, elapsed/target
clock, pause/resume/reset, blackout and optional fullscreen. Undo boundaries separate
fields, navigation and structural actions. Replace all is atomic, checks text limits,
and leaves numeric chart data and source references untouched.

Incomplete chart labels, values and chart-type inputs survive slide navigation and
device-draft reloads. They visibly retain the last valid preview and block account
save, export and presenting until corrected. New layout defaults are recorded in
history. Blank draft headlines can reopen for correction. Delayed-save comparisons
use the edit snapshot, so harmless normalisation does not create a false dirty flag.

Local evidence: 44/44 tests, production build, asset/DOM/font/template checks and
8 isolated HTTP integration checks passed. Browser access recovered during this
upgrade. Actual browser checks cover Undo/Redo, Uzbek replacement and its Undo,
invalid chart navigation/reload/recovery, blocked presentation, corrected chart save,
notes/next slide, timer pause/reset and blackout. Desktop and 390×844 mobile layouts
were inspected; mobile grid overflow and hidden icon names were corrected.

This is a frontend upgrade. Supabase function v3, the private schema and the
server-side Gemini integration are unchanged. GEMINI_API_KEY remains absent;
there are no real Google calls or provider charges. Current commit/deployment/CI
and final browser/export evidence are recorded in the workspace verification JSON.

## Previous application release (before editor upgrade)

- Code commit: 53b53744ea139e76fd220b3ff116e108b21c9695
- Verified production deployment: dpl_B9mxrp1P9bWLpepfUC8ma4q8etWE, READY, main
- Deployment URL: https://lumadeck-mobile-3gkj6uiin-shahboz.vercel.app
- GitHub CI: https://github.com/Rahmowin-1st/Lumadeck/actions/runs/46226553130, success; 32 tests plus build, checks, HTTP integration and audit
- Local 32/32 tests, build, DOM/syntax/route/font checks and isolated HTTP integration passed.
- The actual hosted ZIP was downloaded and checked: CRC, all 16 PPTX structures,
  all 16 PDF page counts and all 16 project files; 14 slides in every file.
- The hosted backend was tested with two synthetic accounts: Secure/HttpOnly sessions,
  real PostgreSQL save/reload, Unicode, blank table headings/cells, cross-account
  list/read/write rejection, concurrent-save conflict, missing-key rejection, CSRF
  origin checks and sign-out revocation. Synthetic accounts were then disabled.
- Production dependency audit returned zero known vulnerabilities.
- The hourly GitHub health workflow is enabled on main. Scheduled runs succeeded,
  including https://github.com/Rahmowin-1st/Lumadeck/actions/runs/46221984427.
  Current health checks include the Studio root, JS, font, downloadable pack,
  storage health and expected unauthenticated response. Static probes use HEAD.

Documentation-only commits may trigger equivalent later static builds. Check current
Vercel metadata before any new mutation; the release above records the verified code.
The final workspace report records the latest deployment and source/archive hashes.

## Hosting and boundaries

Exact Vercel target: prj_fzDfhMUCoVaLISlj8xG48XG1TgNC,
team_ElhFy01AZZQJOr4QD0I984kJ, project lumadeck-mobile.
Supabase target: jqpeohbbbmnoujxaiutr. Only Lumadeck schema/functions were edited.
Previous lumadeck-studio-api version 3 used custom session authentication, verify_jwt=false.
The 2.1 release retains that authentication; current deployed version is in the verification JSON.
Function build SHA-256: 040666b9263c66163d597e344fef71d9920768a00447fa1cbbf3203587e69b6c.
private.lumadeck_studio_decks has RLS and no public/anon/authenticated grants.
The advisor INFO about having no policy is intentional for this backend-only table.

The paused existing Supabase project was restored. Hosting now runs independently
of this PC or agent chat. No paid plan/subscription was changed. Platform quotas,
inactivity pauses and scheduling delays still apply; no guaranteed 24/7 SLA is claimed.

The classic workspace, legacy account sessions/history and artifacts remain at /v4.html.
Never redeploy the checked-in legacy lumadeck-api snapshot as the Studio function.
Claude's reserved Veltrix workspace and current backend wyxxadrkiugxlevymzwx were not changed.

## Browser evidence and pending acceptance

28 November browser evidence remains historical. The early 29 November webview
attachment problem recovered during the editor upgrade; it is no longer the
acceptance blocker. Current affected-flow checks are listed above and in the
workspace verification JSON. Microsoft PowerPoint desktop rendering has not been
opened; PPTX structure, native editable objects and notes are checked separately.

Remaining acceptance:
1. Set the owner-supplied GEMINI_API_KEY in Supabase Edge secrets, server-side only.
2. Run one real 3–6 slide generation, leave/reopen the library, inspect quality/notes,
   edit/save, export and open PPTX/PDF. Confirm actual model access, latency and cost.

Read README for runtime limits, quotas, secure key setup and rollback. A first local
build through the alternate Node process exceeded a 30-second timeout; the 60-second
retry passed, and cloud CI passed independently. The ordinary shell transport stalled;
Node REPL fs + execFile worked for non-UI work. GitHub CLI auth was unavailable in that
alternate environment; the authenticated GitHub connector supplied CI evidence.
Do not retrieve/rotate credentials to compensate for that client environment.

Resume from this file and the workspace LUMADECK_RELEASE_2026-11-29.md /
LUMADECK_VERIFICATION.json. Do not restart the umbrella audit or modify Claude's work.
