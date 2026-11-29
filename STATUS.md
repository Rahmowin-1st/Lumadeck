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

## Verified application release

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
lumadeck-studio-api is ACTIVE version 3, custom session authentication, verify_jwt=false.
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

28 November: real browser checks passed for template opening, Uzbek editing, changing
design, adding/editing a chart including negative data, local/account fixture save,
PPTX/PDF export initiation, presenting and navigation. Gallery/editor screenshots
are in the workspace outputs; they are dated evidence, not the latest release.

29 November: the final browser recheck could not run because the desktop browser
transport closed and the in-app webview failed to attach, including after its kernel
reset. No alternate browser-automation or security workaround was used. The latest
14-layout gallery flow/download button has build/HTTP/artifact verification; manual
browser re-acceptance remains pending. Microsoft PowerPoint desktop rendering was
not opened; PPTX validation is structural, with native editable objects and notes.

Remaining acceptance:
1. Set the owner-supplied GEMINI_API_KEY in Supabase Edge secrets, server-side only.
2. Run one real 3–6 slide generation, leave/reopen the library, inspect quality/notes,
   edit/save, export and open PPTX/PDF. Confirm actual model access, latency and cost.
3. Recheck the latest gallery/download/import/editor flow when browser control is restored.

Read README for runtime limits, quotas, secure key setup and rollback. A first local
build through the alternate Node process exceeded a 30-second timeout; the 60-second
retry passed, and cloud CI passed independently. The ordinary shell transport stalled;
Node REPL fs + execFile worked for non-UI work. GitHub CLI auth was unavailable in that
alternate environment; the authenticated GitHub connector supplied CI evidence.
Do not retrieve/rotate credentials to compensate for that client environment.

Resume from this file and the workspace LUMADECK_RELEASE_2026-11-29.md /
LUMADECK_VERIFICATION.json. Do not restart the umbrella audit or modify Claude's work.
