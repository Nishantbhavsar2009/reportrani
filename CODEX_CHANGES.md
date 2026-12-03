# PRD: ReportRani round-4 trust fixes

## 1. Problem
Explicit units, unsupported saturation names and multiple same-row results can be misinterpreted. Printed intervals can use a different unit from the measurement.
## 2. Goal
Refuse unclear input visibly; keep supported equivalent values consistent; make source verification convenient.
## 3. Success Criteria
F1–F4 regression tests and the extended seeded invariant suite pass; `npm test` and `npm run build` pass.
## 4. Users
Readers preparing questions for a clinician, and hackathon judges using synthetic samples.
## 5. Scope
In scope: parser, test identity, verification UI, regression/evidence tooling and honest handoff documentation. Out of scope: new medical rules, analytes, accounts, deployment and submission.
## 6. Existing System Check
Extend the current parser, unit catalogue, optional matcher, source-image panel, small-DOM harness, invariant suite and browser scripts.
## 7. Constraints
Cautious medical wording, no secrets, no registration/submission, no commit/push/deployment. Human and phone checks cannot be invented.
## 8. Proposed Approach
Classify whole bracket contents, validate remaining result fields, convert explicit interval units separately, constrain saturation identity and promote source comparison.
## 9. Implementation Plan
Add failing regressions; repair parsing and identity; improve verification placement; run suites/build and attempt existing browser checks; document outcomes and remaining owner work.
## 10. Risks
Stricter parsing may safely refuse unfamiliar layouts. Browser execution may be restricted. Current changes will remain local.
## 11. Open Questions
Human review, real phone timing and final video require owner participation.
## 12. Approval
Implementation and overwriting this file pre-approved in the task request; no additional plan sign-off needed.

Implementation results will follow below.

## Changes made

| Item | Implementation and regression coverage |
| --- | --- |
| F1 — wrapped units | `src/parser.js` classifies whole bracket contents. Only complete interval syntax is treated as an interval; scientific multipliers and unknown multiword units remain explicit units and are refused if unsupported. Conflicting units before/after values remain refused. New invariants cover both bracket styles/positions and the four review examples. EN/HI hero copy distinguishes confirmation from refusal/editing. |
| F2 — test identity | Removed bare saturation alias. Transferrin/iron saturation and TSAT remain supported; oxygen/O2/SpO2/SaO2 and unspecified saturation stay unassessed and visible, including digit-containing unsupported names. Both the rule matcher and optional semantic fallback refuse contradictory oxygen identity; mocked similarity 1 cannot override the safeguard. Positive aliases, unsupported near-neighbors and `Oxygen TSAT` have regressions. |
| F3 — extra measurements | The result tail must be an understood annotation or one complete printed interval. Additional same-row results, swapped orders, differing units, bracketed numbers and historical columns are visibly refused for correction. Existing ordinary intervals, flags, sample maps and inter-pass confirmation remain supported. |
| F4 — interval units | Explicit interval units are parsed separately and converted to canonical units independently of the result unit. Iron `100 ug/dL (10 - 30 umol/L)` and Hb `12.4 g/dL (120 - 150 g/L)` no longer produce false lab disagreements. Unknown/ambiguous interval units refuse the row instead of attributing a fabricated status to the lab. Unitless intervals retain the measurement unit; malformed intervals remain unassessed. |

The original seeded generator and all existing invariant assertions remain intact. Extensions add adversarial refusals and mixed-unit interval comparisons; the baseline was not weakened. The real `main.js` small-DOM harness also checks every review example through the actual application parser/results flow. Playwright E2E now contains the corresponding delivered-path cases, pending an environment where browsers can launch.

## Improvements to WIN, by impact

1. **Trust fixes:** F1–F4 implemented with regression coverage, including optional matcher protection. Node execution is green; real-browser execution remains blocked below.
2. **Human evidence preparation:** added an actionable synthetic-report protocol, anonymous session template, comprehension/number/unit/question tasks, Hindi/clinician review checklist and honest reporting rules in `SUBMISSION_PACKAGE.md`. **No sessions, recruitment, endorsements or clinical validation claimed.**
3. **Verification first:** accepted Hb/ferritin values, canonical units and exact OCR source lines appear above the leading pattern, beside an open source preview on wide screens and stacked on narrow screens. If neither is available, show up to two accepted tests. No missing/unconfirmed value is invented. Manual and confirmed values use their own provenance; Clear removes the panel/image. Full `.rw` result rows stay unique. One useful clinician question follows the leading pattern; the complete question list remains available. DOM and smoke assertions cover placement and values; phone usability is still unmeasured.
4. **Current evidence tooling:** seeded degradation, exact analyte/value/unit outcomes, raw OCR, refusals, unresolved confirmations, elapsed/cache context, source fingerprints and served-script hashes added to `scripts/photo-test.mjs`. Existing sample PNGs/maps and historical `evidence/photo-test.json` were preserved. A separate synthetic Free T3 **2.9 pg/mL** canvas fixture exercises the awkward decimal without substituting the easier 3.1 sample. Default new output is `evidence/photo-test-current.json`. **The revised image script has syntax verification only in this pass, not a completed image run.** `evidence/round4-local-checks.json` records actual local test/build outcomes, source/build hashes and browser blockers; it is not an OCR accuracy record.
5. **Video/handoff preparation:** revised the recording script to show source number/unit checking, Hindi, a clinician question and real refusal/confirmation. Added current-build/phone/network/photo evidence checklist. README/package clearly distinguish local changes from historical live checks and captures. Final recorded video URL remains pending; no old gallery or silent draft is presented as new-build proof.

## Files touched

- Runtime: `src/parser.js`, `src/analytes.js`, `src/semantic.js`, `src/main.js`, `src/style.css`, `index.html`.
- Regression tests: `tests/invariants.test.js` (extended only), `tests/identity.test.js` (new), `tests/semantic.test.js`, `tests/main.test.js`, `tests/a11y.test.js`.
- Browser/evidence tooling: `scripts/e2e.mjs`, `scripts/demo-smoke.mjs`, `scripts/photo-test.mjs`.
- Documentation/evidence: `README.md`, `SUBMISSION_PACKAGE.md`, `NOTES.md`, `CODEX_CHANGES.md`, `evidence/round4-local-checks.json`.
- Existing untracked `REVIEW4.md` was read and left unchanged.

## Verification results — 3 December 2026

- Test-first: newly added round-4 invariant tests failed on the reviewed behavior before the parser changes. UI and identity regressions were also run red before their implementation. The extra contradictory oxygen-name probe failed before its guard and passed afterward.
- **`npm test`: 102/102 passed**, no failures/skips.
- Seed **20261202**: **38,948 equivalent text forms** (original 38,936 + 12 mixed-interval forms), **270 same-number groups**, **126 cross-unit groups**, **2,521 refusal/unsupported-identity cases**, **568 threshold cases**, **19 ambiguity cases**. Generated text cases are not patients or an image-accuracy measurement.
- **`npm run build`: passed**. Main bundle `index-C9ALpVDO.js`; hashes captured in the local evidence JSON. Existing optional Transformers chunk warning remains (543.38 kB minified); ONNX WASM emits about 26.9 MB uncompressed. These sizes do not establish a cold-start download.
- Imported-module coverage run passed: parser **97.79% lines / 95.57% branches**, analysis **100% / 96.62%**. Aggregate **99.47% lines** includes the test DOM helper and excludes VM-executed UI/OCR/model modules; this is **not whole-application coverage**.
- `node --check` passed for modified E2E, demo-smoke and photo scripts. `git diff --check` passed.
- Read-only code review found the contradictory `Oxygen TSAT` edge case; added a failing regression and safe identity refusal before final verification.

## Blocked and skipped items

- A fresh local server attempt failed to bind `127.0.0.1:4173` with **EPERM**. `scripts/e2e.mjs` then failed at Chromium launch with macOS `bootstrap_check_in ... Permission denied (1100)`, **before navigation**. No browser screenshot, image OCR, optional MiniLM inference, a11y/print, or runtime-network result was established for this revision. Other browser scripts were not repeatedly launched after this shared sandbox failure. This does not establish that the live deployment is down.
- Current degraded images/controlled photos, actual-phone cold/cached timing and opt-in download measurements remain pending in a browser-capable environment. The historical two silently wrong degraded OCR reads remain disclosed; parser tests do not erase that limitation.
- Intended-user sessions, fluent Hindi review and clinician wording review require actual participants. The HbA1c/iron/anaemia contextual wording question is in the clinician checklist; no unreviewed new medical rule was added.
- Final video recording/link and refreshed screenshots remain owner work. Existing media are historical. Source/deployment parity has not been established for these local changes.
- No clean dependency reinstall, dataset download, retraining, sample-image regeneration or new dependency was needed.
- **No commit, push, deployment, registration, submission, paid action, credential change or outreach performed.**

## Risks and next action

Stricter parsing deliberately declines unfamiliar annotations/layouts instead of guessing. Generic bands still drive badges/patterns; printed intervals are a separate comparison. This remains a synthetic-tested educational prototype with imperfect OCR and unreviewed medical/Hindi content.

Next: run the documented browser scripts and source-to-question task in an authorized browser-capable environment, then complete real-phone and human reviews before the owner records the final demo. The prepared package must be checked against the actual delivered build before use.
