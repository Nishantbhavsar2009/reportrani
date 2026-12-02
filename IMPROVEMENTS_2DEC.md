# Improvements, 2 December 2026 (judge-focused pass)

## Strict 3-judge panel, official criteria (25% each)

| Criterion | Before | After | Why |
|---|---|---|---|
| Innovation & Creativity | 7 | 7 | Same idea; the "asks instead of guessing" design is now visible on the first screen instead of buried in the README. |
| Social Impact | 7 | 7 | Unchanged: still no clinician, Hindi-speaker or user review. This is now the biggest gap. |
| Technical Implementation | 7 | 7.5 | N1/N2 fixes are now deployed and verified on the live URL (full e2e: exact values on all 3 samples, conflicts, Clear races, own-host-only network). Accessible tabs, progressbar, focus. |
| Presentation | 7 | 8 | One-tap demo above the fold on desktop and phone; 3-step AI explainer in EN/HI; results open with the pattern and doctor questions; fresh screenshots; README has a 30-second judge path. |
| **Average** | **7.0 / 10** | **7.4 / 10** | Self-assessed by the build agent, not an independent review. |

Before = REVIEW3's 7.0 with N1/N2 fixed locally but not yet shown live.

## Top 5 changes a judge with 3 minutes would notice (ranked)
1. **One tap to the "wow".** Before, a judge had to find the Samples tab and choose a card, and the first result screen showed the coverage list and disclaimer before the finding. → DONE: hero button "See it work on a sample report".
2. **Explain the AI and why it asks.** The careful design (on-device OCR read twice, cited rules, confirmation when unsure, no chatbot) was only in the README. → DONE: 3-step "How the AI works, and why it asks instead of guessing" box, English and Hindi.
3. **Lead the result with the finding.** → DONE: summary → confirmations → patterns → doctor questions (with a jump link) → all values → Details (coverage, source image, OCR text, sources).
4. **Accessibility and mobile polish.** → DONE: WAI-ARIA tabs (aria-controls, roving tabindex, arrow/Home/End), `role=progressbar` with live value, explicit button types, results heading gets focus, focus rings on samples/summary/links, full-width demo button on phones, no horizontal overflow at 390 px, `lang="hi"` on the Hindi toggle.
5. **Proof from people (clinician / Hindi speaker / 2-3 users) and the video.** NOT DONE: needs humans. Owner action.

## What changed (commits on master)
- `docs: mention bracketed units in submission write-up`: the uncommitted SUBMISSION_PACKAGE edit found in the tree (a finished one-line wording fix matching N1), committed as is.
- `feat: one-tap sample demo and 'how the AI works' explainer in the hero (EN/HI)`: `index.html`, `src/main.js`, `src/style.css`.
- `test: judge-path smoke script ...`: `scripts/demo-smoke.mjs` plus `screenshots/00-*.png` (desktop and mobile, first screen and results).
- docs: README (judge path, current screenshots, stale "not deployed" note and missing CODEX_CHANGES.md reference removed), SUBMISSION_PACKAGE (testing steps, video shots, checklist), NOTES.

No medical content was added or changed. The new text only describes how the app already works (two OCR passes, rule-based checks against the already-cited sources, confirmation cards).

## Verification
- `npm test`: 52/52 pass.
- `npm run build`: OK.
- `node scripts/e2e.mjs` on a local serve of dist/ and on https://hackathon-girls-who-code.vercel.app: ALL PASSED (incl. network = own host only with AI boost off, no console errors).
- `node scripts/demo-smoke.mjs` local and live: ALL PASSED. Tap-to-pattern took 3-10 s in headless Chromium on this Mac (one run each; not a phone, not a claim to quote).
- Live HTML contains the new hero (`demoBtn`), CSP header still present.

## Left for the owner
- Open the live URL **on your phone**, tap the demo button, then try one real photo upload.
- Have a Hindi speaker read the new "How the AI works" Hindi text (and the rest); tell Claude any fixes.
- Ideally a clinician skim + 2-3 intended users; record only what really happened.
- Record the 2-3 min video (script in SUBMISSION_PACKAGE.md, updated for the new button), upload, and submit on Devpost before **Mon 14 Dec 03:30 IST**.
- Older screenshots 01-06 show the old card order; use the `00-*` ones.
