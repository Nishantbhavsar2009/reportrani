# ReportRani — independent re-review after fixes

Reviewed: **1 December 2026**. Event: InnovateHER Hackathon: Girls Who Code. Track: Women's Health & Wellness.
Baseline: `REVIEW.md` (6.5/10). Local revision: `0ad9b97`, including fix commit `434a803`.

**Verdict: meaningful improvement, but not ready to close every MUST FIX. Updated provisional score: 6.9/10 (27.5/40, previously 26/40).** Conflicting readings and absent haemoglobin are handled much better. The remaining blockers include silently incorrect units/numbers, a new pregnancy conclusion that contradicts the uncertainty in its own badge, incomplete reset behavior, and the missing required video. A track honorable mention is plausible after those fixes; top-three or Best AI would require stronger reliability and evaluation evidence. Competitors were not reviewed, so this is a judging assessment, not a placement prediction.

## What was independently verified

Followed `../../AGENTS.md` and its referenced `../../CLAUDE.md`. Read the previous review, brief, specification, submission package, README, source, tests and scripts. Rechecked official event pages and the public repository; the raw public README/parser contain the revised implementation even though GitHub's rendered repository overview returned older cached content. Inspected the supplied refreshed desktop and mobile screenshots; these are existing artifacts, not fresh captures from this review.

Only this review file was added to the project. Installation and build outputs were confined to `/private/tmp/reportrani-review2-kjdjojx0`. No datasets were downloaded or regenerated, no model was retrained, and no commit, push, deployment or submission was performed.

| Check | Fresh result |
| --- | --- |
| Clean dependency installation | `npm ci --offline --ignore-scripts --no-audit --no-fund` passed in the temporary copy using cached packages. |
| Unit tests | `npm test`: **22/22 passed**, up from 15/15. The sample test now checks analyte identities and exact values. |
| Production build | `npm run build` passed in the temporary copy. Optional Transformers chunk still exceeds Vite's 500 kB warning threshold. |
| Coverage | Node reported **98.60% lines / 90.15% branches / 75.81% functions** across imported `analytes.js`, `analyze.js`, `parser.js` and `samples.js`. This excludes the UI, OCR and semantic modules; it is not whole-application coverage. |
| Independent correctness probes | Reproduced the remaining unit, malformed-number and unknown-trimester defects below despite the green suite. |
| Reset probes | Executed actual `main.js` functions with a minimal Node DOM stub and mocked OCR/fetch. Verified ordinary clearing, missing clear controls, stale sample-fetch results and stale progress/error callbacks. These are code-level probes, not browser E2E. |
| Common secret patterns | No obvious credentials/private keys found in current tracked text files. This was not a complete historical secret audit. |
| Local serving | Production preview failed to bind: `listen EPERM 127.0.0.1:4173`. |
| Live browser/E2E | **Blocked in this environment.** Browser access host unavailable; `node scripts/e2e.mjs https://hackathon-girls-who-code.vercel.app` failed before navigation because Chromium's macOS bootstrap registration was denied. Terminal DNS failed; web retrieval could not access the live URL. These failures do not establish a deployment outage. |

Consequently, live image OCR accuracy/timing, upload, optional MiniLM execution, deployed CSP/network privacy, print output and mobile interaction remain **unverified independently**. The revised 35/35 clean-image and 29–31/35 degraded-image figures are author-reported; plain-text fixture tests do not establish image OCR accuracy. Source inspection does support local report processing with no application upload endpoint.

## Updated scores against each judging criterion

The four criteria have equal 25% weights in the [official rules](https://hackathon-girls-who-code.devpost.com/rules).

| Criterion | Previous | Now | Change | Reason |
| --- | ---: | ---: | ---: | --- |
| Innovation & Creativity | 7/10 | **7/10** | — | Private OCR, bilingual explanations and women-relevant patterns remain a coherent combination; the fixes improve trust rather than introduce new originality, and MiniLM still needs independent demonstration. |
| Social Impact | 7/10 | **7/10** | — | Strong target problem, no account barrier and clearer limitations; there is still no documented intended-user evaluation, clinician review or native-speaker review, and incorrect interpretations limit practical usefulness. |
| Technical Implementation | 5/10 | **6/10** | +1 | Exact fixture tests, explicit conversion tables, conflict candidates and extraction disclosure are substantial improvements; reproducible silent corruption and incomplete cancellation still prevent a higher score. |
| Presentation | 7/10 | **7.5/10** | +0.5 | Revised opening, Hindi form/sample labels, visible extraction scope and honest accuracy limitations improve the package; missing video, dense mobile results and blocked live verification keep this provisional. |
| **Equal-weight total** | **6.5/10** | **6.875/10 ≈ 6.9/10** | **+0.375** | **27.5/40, previously 26/40.** |

## Previous MUST FIX items: what is truly fixed

“Fixed” below means verified in source and executable probes/tests, not proof of deployment parity.

| Previous item | Status | Evidence and remaining gap |
| --- | --- | --- |
| M1: magnitude guessing overrides explicit units | **Partially fixed** | All five original examples now preserve their explicit units or are rejected; unknown `banana` units are rejected and manual inputs use canonical units directly. However, iron/TIBC `ug/L` is deliberately treated as `ug/dL`, producing a tenfold error. See R1. |
| M2: silently choosing conflicting readings | **Fixed at parser level** | Both input orders yield a conflict with neither Hb value interpreted. Agreement merges; rejected-pass recovery works; candidates retain source/pass; confirmation resolves the result. UI confirmation is implemented, but not freshly browser-verified. |
| M3: absent Hb described as not low | **Fixed for absent/unreadable/unconfirmed Hb** | Ferritin alone now says anaemia cannot be assessed; the actual-Hb requirement and distinct unreadable/unconfirmed wording are tested. A separate new uncertainty error exists when Hb is present but trimester is unknown; see R3. |
| M4: bounds and invalid numeric syntax | **Partially fixed** | Original `<15`, `>15` and compact `-9.6` cases are declined. Manual validation rejects the whole malformed string. OCR/editable-text parsing still accepts spaced negatives and numeric prefixes from malformed values. See R2. |
| M5: clear retains health data | **Partially fixed** | `clearAll()` now wipes ordinary manual fields, file inputs, sex, pregnancy/trimester, AI toggle and rendered results. Success paths after OCR/model loading use a run token. The clear button disappears on several failure paths and the token does not cover sample fetching or every callback. See R4. |
| M6: medical-reference claims | **Partially closed** | Known-trimester Hb cut-offs and severity boundaries are implemented; unknown trimester gets a borderline badge. Vitamin D is explicitly historical with more modest wording. Qualified review remains pending, and the new unknown-trimester pattern is contradictory. See R3. |
| M7: required video and deployed verification | **Open submission gate** | There is a revised script but no recorded-video URL. Fresh full live verification was blocked here and remains necessary. See R6. |

The trimester changes match [WHO's 2024 table](https://www.ncbi.nlm.nih.gov/books/NBK602183/table/fm-ch1.tab2/): 11.0 g/dL in first/third trimester and 10.5 in second. Historical vitamin D labeling is a useful correction; the [Endocrine Society's 2024 prevention guidance](https://www.endocrine.org/clinical-practice-guidelines/vitamin-d-for-prevention-of-disease) also makes clear that outcome-specific thresholds are not established for the generally healthy populations it addresses. Neither check constitutes clinical validation of this app.

## Remaining or NEW MUST FIX

### R1 — P1, remaining M1: a valid unit is silently replaced with a different unit

**Evidence:** `src/analytes.js:57–60`, `:75–76`; `src/parser.js:135–142`. Executed through `parseReport()` and `analyse()`.

| Input | Current result | Correct handling |
| --- | --- | --- |
| `Serum Iron 500 ug/L` | **500 ug/dL, high**, no rejection | 50 ug/dL after a justified conversion, or explicit rejection/confirmation if the unit is uncertain. |
| `Serum Iron 50 ug/dL` | 50 ug/dL, normal | Same physical concentration as the preceding input. |
| `TIBC 500 ug/L` | **500 ug/dL, high**, no rejection | 50 ug/dL after conversion, or explicit rejection/confirmation. |

The comment calls `ug/L` an OCR-garble variant, but it is a real unit. Mapping it identically to `ug/dL` reintroduces the silent-repair problem. It can also corrupt printed ranges using the same converter.

**Required:** remove this ambiguous alias; convert legitimate per-litre values correctly or ask the user to confirm. Test equivalent concentrations across supported units for both results and printed ranges. Audit the other OCR-garble aliases for collisions with meaningful units.

### R2 — P1, remaining M4: malformed OCR numbers can still become reassuring results

**Evidence:** `src/parser.js:63–72`. Fresh executable probes:

| Input | Current result | Rejections |
| --- | --- | ---: |
| `Haemoglobin - 12.4 g/dL` | **+12.4, normal** | 0 |
| `Haemoglobin 12.4.6 g/dL` | **12.4, normal** | 0 |
| `Ferritin 30.0.7 ng/mL` | **30, normal** | 0 |

The negative check only catches an adjacent minus and digit, despite the extraction regex accepting whitespace between them. The numeric match lacks a complete-token ending check, and leftover numeric punctuation can be treated as an absent unit. Manual entry is stricter than the OCR text path.

**Required:** validate the entire measurement token, including signs and punctuation; reject or seek confirmation for these inputs. Add regressions through the OCR/editable-text parser, not only `manualItems()`. The README and submission claims that malformed/negative OCR numbers are always rejected are currently too strong.

### R3 — P1, NEW after M6: unknown trimester yields a definite no-anaemia conclusion

**Evidence:** `src/analyze.js:8–14`, `:53–54`, `:84–88`, `:155–163`. Executed reproduction:

```js
const items = parseReport('Haemoglobin 10.7 g/dL\nFerritin 7 ng/mL').items;
analyse(items, { sex: 'F', pregnant: true, trimester: '' });
```

The Hb row is correctly labeled **borderline-low**, acknowledging that trimester changes the threshold. But the pattern is `iron-no-anaemia`, whose title and body definitively say Hb is not below the anaemia cut-off. With a first/third-trimester threshold of 11.0, it is below the cut-off. The later pregnancy note does not resolve that conflicting conclusion.

**Required:** when trimester is unknown and Hb lies between the trimester-specific thresholds, defer the anaemia conclusion and ask for trimester/context. Only emit the definite no-anaemia wording when the supplied profile supports it. Test the combined pattern, not just the row badge, with Hb 10.7/ferritin 7 across all trimester choices and unknown trimester. Have qualified review cover the resulting wording.

### R4 — P1, remaining M5: reset is unavailable on failures and does not cancel the whole operation

**Evidence:** `src/main.js:145–174`, `:192`, `:259–266`, `:298–305`, `:356–366`; `src/semantic.js:54–72`.

Code-level DOM/fetch/OCR probes establish:

- **No clear control after failures:** rejected-only OCR, unsupported-only OCR, all-conflict results and invalid manual entries take early render branches without `clearBtn`. Raw OCR text or typed data remains present, but the promised in-app clear action is unavailable. Reload/close remains a workaround.
- **A pending sample can undo a clear:** `runSample()` awaits fetch/blob before allocating the OCR run token. Start fetching a sample from an existing results screen, clear, then let that fetch finish: OCR starts with a new token and results reappear. The probe ended with a visible result and an Hb item after the reset.
- **Stale callbacks still change the cleared UI:** OCR progress and the catch handler lack token checks, so an old run can restore status or append an error after clearing. `finally` also releases the shared busy flag without checking ownership.
- **An unnecessary report-bearing reference survives:** `state._matcher` is assigned after semantic analysis and omitted from reset. Its closure can retain original matched report lines. This is memory retention, not evidence of upload or cross-report interpretation.

**Required:** expose reset independently of successful results; assign cancellation/ownership at the start of the complete operation, including sample fetch; guard progress, errors and completion; release report-bearing references. Verify valid report A → clear → report B, rejected-only/all-conflict/invalid-manual clearing, clear during delayed fetch, and clear during OCR failure. Ordinary successful reset should remain credited as fixed.

### R5 — P2, evidence/claim blocker: some accuracy assertions still cannot prove their labels

**Evidence:** `scripts/e2e.mjs:27–30`, `:75`; `scripts/photo-test.mjs:25–29`; `README.md:41`; `SUBMISSION_PACKAGE.md:38`.

The fixture unit test is materially better, and network/error checks now genuinely fail the E2E script. However:

- Image E2E compares sorted bags of values, so two analytes receiving each other's numbers can pass its “every displayed value” assertion.
- The conflict assertion contains `|| true`, so it cannot fail. Some unaffected rows may legitimately remain visible; assert specifically that unconfirmed Hb has no interpreted row and no Hb-dependent conclusion.
- The degraded-photo probe calls a value wrong only when its number is absent anywhere in the expected list. A wrong assay assignment that happens to equal another expected number is missed. It logs results without asserting an analyte/value map or saving a per-analyte run record.

**Required:** compare `{analyte: value}` for image tests, verify pending/conflict/rejected states explicitly and remove the tautological assertion. Retain per-analyte evidence and test conditions before presenting exact OCR accuracy statistics as established measurements. Until then, identify those figures as preliminary developer measurements with these limitations. This is a test-method limitation, not proof the reported totals are fabricated. No new dataset or retraining is needed.

### R6 — submission gate, remaining M7: finish the video and verify the actual deployment

There is still **no recorded-video URL** in `SUBMISSION_PACKAGE.md`. A script is preparation, not the required deliverable. The [event requirements](https://hackathon-girls-who-code.devpost.com/) require a demo video, source link, screenshot, description and track. Two to three minutes is recommended; `SUBMISSION_PACKAGE.md:57` should label three minutes as an internal target rather than an official hard limit.

**Required before submission:** the owner must record and link the final video, attach a screenshot and verify the live deployed revision. Run all three samples with analyte/value checks; upload an existing synthetic image; test manual values, Hindi, conflicts, pregnancy, reset, optional AI, print and actual network requests. Existing screenshots and headless author notes are useful supporting evidence, not a replacement for that run. No Devpost registration, terms acceptance, draft or submission was attempted here.

## Previous SHOULD FIX items and remaining polish

| Previous recommendation | Re-review status |
| --- | --- |
| S1: make tests enforce claims | **Partial.** Exact identity/value fixture tests and actual network/error assertions added. Image identity checks and conflict assertion still need R5. |
| S2: Hindi coverage | **Implemented in source** for manual labels/groups and sample titles/blurbs; manual values are preserved when rebuilding the form. Copy now acknowledges remaining English technical notes. Native-speaker review remains open. |
| S3: extraction completeness | **Substantially implemented.** Found/missing supported tests, rejected lines and unsupported test-like lines are shown even with zero usable values; Indian grouping works. Unsupported-line detection is heuristic and capped, so it is not a full report inventory. Error-only manual screens do not show this card. |
| S4: lab-range precedence | **Copy corrected; functionality deferred openly.** README accurately says generic ranges drive badges/patterns and printed intervals are compared. One-sided intervals remain unsupported and disclosed. Avoid reviving the broader “lab range takes precedence” implementation claim. |
| S5: human evaluation | **Open.** No documented clinician/Hindi review or intended-user results found. |
| S6: mobile/cold start | **Open.** Supplied mobile results still have a tall sticky header followed by long disclosure blocks before the useful pattern. Measure real first-run time before making speed promises. |

Other focused corrections:

- `src/analyze.js:81` says iron tests are missing even when Hb 9, ferritin 100, iron 100, TIBC 300 and saturation 30 are all supplied. Say the available results do not establish the cause.
- `SPEC.md:14–15` still promises results in 1–2 seconds and offline behavior once loaded. The submission package has appropriately removed the timing promise. Align internal handoff copy with measured conditions; no installable offline shell is implemented.
- `NOTES.md` still contains old first-plausible-reading and 34/35 accuracy statements above its correction section. Consolidate these later so another session does not restore obsolete claims.
- The video plan asks for source image beside results, but the result view does not provide a full image comparison panel. Show the existing synthetic image in a separate view or add a focused verification view; do not imply that panel already exists.

## Rule and submission compliance

The project fits the selected women's-health track. The [rules](https://hackathon-girls-who-code.devpost.com/rules) allow teams up to four and acknowledge outside/AI tools; no mandatory sponsor technology was identified. The main page has narrower age/student eligibility text than the rules body; the supplied owner context presents no apparent conflict, but team composition/registration was not checked. AI disclosure and synthetic labeling are present. The [repository is public](https://github.com/Nishantbhavsar2009/reportrani); local commit dates are consistent with fresh work in the published event period, without proving all provenance.

The [event page](https://hackathon-girls-who-code.devpost.com/) lists track awards and Best AI, while the rules describe a different award structure. Follow the actual submission options. Deadline text remains inconsistent; use the earlier header deadline, **13 December 2026, 17:00 EST = 14 December 2026, 03:30 IST**. No new disqualifying rule violation was established; missing deliverables and unsupported claims remain the actionable compliance risks.

## Top 3 changes most likely to move this into the winners

1. **Make “verify before interpretation” the strongest part of the product.** Fix R1–R4 and assert R5's analyte/value identities. Show a clear source-number comparison and a successful refusal/confirmation for an ambiguous reading. Target: every regression passes; no unresolved Hb produces a definite Hb-dependent conclusion; every state has a working reset; delayed operations cannot restore cleared results. This most directly raises Technical Implementation and makes the privacy/health-literacy story credible. Approximate focused engineering effort: 3–6 hours plus verification.

2. **Get small, real validation evidence.** Arrange review by a qualified clinician and native Hindi speaker, plus a few intended users using the existing synthetic reports. Measure whether users can verify the numbers, explain what is uncertain and identify a useful question for a clinician. Record actual participant counts, observed mistakes, wording corrections and before/after changes with permission. Do not claim clinical validation or health outcomes from a small usability check. This addresses the largest Social Impact gap and differentiates the project more than extra analytes would. Roughly half a day of work, with reviewer availability as the dependency.

3. **Ship a concise, evidence-led judge experience and the required video.** Put sample → check Hb/ferritin → Hindi explanation → useful doctor question within the first minute. Reduce mobile header/disclosure bulk while keeping the verification warning visible; collapse technical details. Demonstrate a real conflict, actual asset requests and one optional unusual-name match with an unsupported-name rejection. Label cold/warm timing honestly, link the video and repeat the final live run on a phone. This has the fastest direct effect on Presentation and makes the existing technical work easier to judge. Roughly 2–4 hours after correctness fixes.

Keep the revised ferritin opening and synthetic-only/clinical-review disclosures. Replace blanket claims about rejecting all malformed inputs until R1/R2 are fixed; describe unknown-trimester results as uncertain; retain the genuine imperfect-photo limitation. Do not spend the remaining sprint on PDFs, additional analytes, history or a PWA before these three changes are complete.
