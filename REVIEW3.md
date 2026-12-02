# ReportRani — ROUND-3 independent judge review

Reviewed: **2 December 2026**. Hackathon: InnovateHER Hackathon: Girls Who Code. Track: Women's Health & Wellness. Local revision: **`7e980283630c6e3dbf202a5c0d0232e9c17929d1`**. Baselines: `REVIEW.md` and `REVIEW2.md`.

**Verdict: the specific round-2 code defects are substantially fixed, but this is not submission-ready. Provisional score: 7.0/10, versus round 2's 6.875/10 (rounded to 6.9).** The larger test suite, operation cancellation, source-image access and more honest evidence reporting are real progress. Two newly discovered correctness defects still allow confidently wrong interpretations. A track honorable mention is plausible after fixing them and completing the submission; top-three or Best AI needs a convincing working demo and human evaluation. Competitors were not reviewed, so this is an assessment of competitiveness, not a placement forecast.

## Scope and fresh verification

Followed `../../AGENTS.md` and its referenced `../../CLAUDE.md`. Read the brief, specification, both reviews, README, submission package, notes, application modules, tests and browser scripts. **`CODEX_CHANGES.md` is absent**, although README and NOTES refer to it. Inspected the existing mobile results screenshot; it is historical evidence, not a fresh capture of this revision. An additional read-only agent independently reproduced the two new correctness findings.

Only `REVIEW3.md` was added to this project. Dependency installation and build artifacts were confined to **`/private/tmp/reportrani-review3-zmcm1kgd`**. No application files were changed; no commit, push, deployment, Devpost action, dataset download, sample regeneration or retraining was performed.

| Check | Fresh result |
| --- | --- |
| Clean install | `npm ci --offline --ignore-scripts --no-audit --no-fund` passed in the temporary copy using cached packages. |
| Tests | `npm test` passed **50/50**, versus round 2's 22/22. Includes parser/analysis, real application orchestration with a small DOM, mocked OCR/model APIs, OCR scheduling and semantic-loader behavior. |
| Coverage | Coverage run passed. Directly imported source modules report 97.10% parser lines, 97.03% analysis lines and 100% catalogue/lab-range/sample lines. The aggregate also includes the test helper; VM-executed main/OCR/semantic code is excluded. **This is not whole-application coverage.** |
| Production build | Passed. Vite still warns about a Transformers chunk over 500 kB; an optional ONNX WASM asset is approximately 26.9 MB before compression. Measure the complete opt-in download and phone performance before quoting latency. |
| Independent probes | Reproduced round-2 R1/R2/R3 fixes and the two new defects below by importing the actual parser and analysis modules. Confirmed the threshold defect also affects manual values. |
| Local interactive run | Preview failed to bind: `listen EPERM 127.0.0.1:4173`. |
| Live demo | **Could not access or interactively verify it from this environment.** Web retrieval returned an access error; terminal DNS resolution failed. Chrome tooling required approval unavailable under this session's approval policy. The existing Playwright E2E failed before navigation because macOS denied Chromium bootstrap registration. These failures do not prove the deployment is down. |
| Secrets | No common private-key/API-token patterns found in current tracked text files. This was not a historical or exhaustive secret audit. |

**Deployment parity is explicitly pending:** `README.md:10`, NOTES and SUBMISSION_PACKAGE say the latest fixes are local and have not been deployed. Scores below assess the local project and documented judge experience, with deployment-dependent claims provisional. Actual current-revision image OCR, upload, MiniLM inference, mobile interaction, printing, response headers and network privacy remain unverified. Source inspection supports on-device processing and shows no application report-upload endpoint; that does not replace a runtime network check.

## Updated per-criterion scores versus round 2

The [official rules](https://hackathon-girls-who-code.devpost.com/rules) assign 25% to each criterion.

| Criterion | Round 2 | Round 3 | Change | Judge rationale |
| --- | ---: | ---: | ---: | --- |
| Innovation & Creativity | 7/10 | **7/10** | — | Private OCR, bilingual explanations and women-relevant combined patterns remain a coherent application of established technology. The new work improves trust rather than originality; optional semantic matching still lacks a fresh independent demonstration. |
| Social Impact | 7/10 | **7/10** | — | Relevant health-literacy problem, free access and privacy are strengths. There is still no documented clinician review, Hindi review or intended-user evaluation, and the new unit bug can erase meaningful abnormalities. |
| Technical Implementation | 6/10 | **6.5/10** | +0.5 | Specific regressions are genuinely fixed, with much stronger asynchronous-state tests and exact image-test assertions. Silent unit loss and incorrect continuous thresholds still limit reliability despite a green suite. |
| Presentation | 7.5/10 | **7.5/10** | — | Image comparison, shorter disclaimer and non-sticky mobile header improve the source-level experience. Missing video, older screenshots, deployment uncertainty and substantial reading before the useful pattern prevent a demonstrated increase. |
| **Equal-weight total** | **27.5/40 = 6.875/10** | **28/40 = 7.0/10** | **+0.5/40** | **A modest score increase despite substantial engineering progress: correctness and proof remain the bottlenecks.** |

## Which round-2 items are truly fixed?

“Fixed locally” means source and executable tests/probes support closure of that specific issue. It does not certify the live deployment or every related input shape.

| Round-2 item | Status | Evidence and qualification |
| --- | --- | --- |
| **R1: iron/TIBC `ug/L` treated as `ug/dL`** | **Specific defect fixed locally** | `Serum Iron 500 ug/L` and `TIBC 500 ug/L` now produce unconfirmed candidates 50 and 500, with no interpreted result. Conversion of printed ranges and equivalent supported units is tested. The wider explicit-unit guarantee remains broken for parenthesized/bracketed units: N1 below. |
| **R2: spaced negatives and malformed numeric prefixes** | **Reported cases fixed locally** | `Haemoglobin - 12.4 g/dL`, `Haemoglobin 12.4.6 g/dL` and `Ferritin 30.0.7 ng/mL` are rejected. Additional regressions cover split numeric tokens, repeated punctuation, fractions, signs and unavailable measurements followed by reference ranges. Manual whole-string validation remains intact. |
| **R3: unknown trimester yields definite no-anaemia wording** | **Reported combined-pattern defect fixed locally** | Hb 10.7/ferritin 7 with unknown trimester yields `anaemia-undetermined`, not `iron-no-anaemia`. First/third trimester yields the anaemia pattern; second yields measured Hb above its cut-off. Hb alone is tested too. This does not establish clinical review of all pregnancy wording. |
| **R4: reset unavailable or cancelled work restores data** | **Fixed at application-orchestration level** | Persistent `#clearTop` is outside successful results. Run ownership starts before sample fetch and guards import, OCR progress/results/errors, semantic work and reanalysis. Tests cover clear during fetch/OCR/model work, late failure, report A → clear → B, and newer edits finishing first. The report-bearing `_matcher` state is gone; object URLs are released. Worker serialization prevents mixed two-pass jobs. Actual browser behavior is still pending. In-flight engine work may finish internally, as the docs now disclose. |
| **R5: image tests compare value bags / conflict assertion cannot fail** | **Test-method defects fixed; current image evidence pending** | E2E and photo scripts compare analyte/value maps. The tautology is removed; E2E checks that unconfirmed Hb has no row or definite Hb-dependent conclusion. Photo probing records per-analyte wrong/missing/confirmation outcomes. The scripts could not execute against images here. Saved measurements are explicitly historical and retain two silently wrong reads; they are not proof of current-revision accuracy. |
| **R6: video and deployed verification** | **Open submission gate** | Recorded-video URL remains pending. Current local fixes are explicitly undeployed; no fresh full deployed run was established. The 2–3 minute duration is now correctly labeled a recommendation/internal target. |

Earlier improvements remain present: disagreeing readings require confirmation; ferritin without usable Hb does not imply normal Hb; Hindi form/sample labels and extraction scope are implemented. Additional round-2 polish is partly closed: one-sided printed intervals now preserve strict/inclusive operators, malformed intervals are not salvaged, the anaemia-unclear explanation no longer falsely says supplied iron tests are absent, SPEC timing/offline promises are qualified, NOTES consolidates obsolete accuracy claims, and the video plan describes the actual expandable image rather than an unbuilt side-by-side view. Lab intervals still do **not** drive generic badges or patterns, and the docs correctly disclose that choice. Human evaluation and real phone cold-start/print checks remain open.

## Remaining or NEW MUST FIX

### N1 — P1, newly discovered: explicit units in parentheses or brackets are silently discarded

**Evidence:** `src/parser.js:81` deletes all parenthesized text before extraction. At `:94–99`, bracketed units fail token detection and become an empty unit; `src/analytes.js:103–106` then interprets the value in canonical units.

Fresh end-to-end parser/analysis probes, each with **zero rejection or conflict warnings**:

| Input | Actual interpretation | Correct conversion or safe handling |
| --- | --- | --- |
| `Fasting glucose 20 (mmol/L)` | **20 mg/dL, low** | Existing unwrapped-unit path gives **360.32 mg/dL, high**. Otherwise refuse/confirm the unit. |
| `Serum Iron 50 [umol/L]` | **50 ug/dL, normal** | Existing converter gives **279.25 ug/dL, high**. |
| `Ferritin (pmol/L) 30` | **30 ng/mL, normal**, no iron pattern | Existing converter gives **13.351 ng/mL, low**, with missing-Hb uncertainty. |
| `Haemoglobin 12.4 (banana)` | **12.4 g/dL, normal** | Unknown explicit unit must be refused, not deleted. |

Units before the value and parenthesized units after it are both affected. These are ordinary report notation variants, not adversarial strings. A general “check every number” banner does not repair the wrong conversion.

**Required:** preserve and parse explicit unit notation, including recognized parentheses/brackets before or after the value, or visibly decline it. Never treat a failed unit parse as proof that no unit was supplied. Add equivalent-concentration tests for wrapped/unwrapped notation, unknown wrapped units, conversions, conflicts and printed intervals. Keep README/submission claims about explicit-unit handling qualified until this passes.

### N2 — P1, newly discovered: continuous values trigger diabetes wording below its stated threshold

**Evidence:** `src/analytes.js:331` uses upper bounds 5.6 and 6.4 for HbA1c, and `:343` uses 99 and 125 for fasting glucose. `src/analyze.js:24–27` classifies with strict greater-than comparisons; `:145–151` derives disease-range wording directly from those badges.

| Input | Actual output |
| --- | --- |
| `HbA1c 47 mmol/mol` | Converted to **6.45%**, high; **“Blood sugar in the diabetes range.”** |
| `HbA1c 6.45 %` | Same diabetes-range conclusion, including through `manualItems()`. |
| `Fasting glucose 125.5 mg/dL` | High; **“Blood sugar in the diabetes range.”** |
| `HbA1c 5.65 %` / `Fasting glucose 99.5 mg/dL` | Already called prediabetes-range results despite being below the app's stated entry cut-offs. |

The app's own copy states diabetes cut-offs of **HbA1c ≥6.5%** and **fasting glucose ≥126 mg/dL**. These agree with [NIDDK's A1C guidance](https://www.niddk.nih.gov/health-information/diagnostic-tests/a1c-test) and [diagnostic table](https://www.niddk.nih.gov/health-information/diabetes/overview/tests-diagnosis). Supporting decimal inputs and unit conversions makes the gaps between rounded category endpoints reachable. This finding concerns the app's categorical assertions; a clinician must determine a person's diagnosis and any measurement-rounding policy.

**Required:** encode explicit, sourced threshold comparisons and a documented precision policy shared by badges, patterns and explanatory copy. Do not infer disease thresholds from rounded integer-style upper bands. Assert values below, exactly at and above every threshold through both OCR/text and manual paths, including converted units. Do not round an input across a disease threshold merely to make the existing comparisons pass. Have a qualified reviewer check the resulting wording.

### G1 — Remaining R6: provide the required video and verify the actual delivered revision

The [event requirements](https://hackathon-girls-who-code.devpost.com/) require a demo video, source link, screenshot, description and selected track. **A video script is not the deliverable.** `SUBMISSION_PACKAGE.md` still says its video URL is pending. Local README/submission notes appropriately disclose that the latest changes are not deployed; closing code issues locally cannot close this gate.

**Required before submission:** after separate owner authorization for any publishing/deployment, verify that the public source and live build contain the reviewed fixes. Run the three existing synthetic samples with exact analyte/value checks; upload an existing sample image; exercise manual invalid/valid input, Hindi, conflicting readings and confirmation, pregnancy, clear during pending operations, optional AI, print, and real Network requests. Include N1/N2 regressions. Refresh screenshots from that build, record and link the final video, then complete the owner's submission checklist. No dataset download or retraining is needed. This review does not authorize or perform those external actions.

## SHOULD FIX, ordered by likely score gain per hour

1. **Collect small, real human evidence.** Get a clinician to review the limited supported interpretations, a fluent Hindi reviewer to inspect the copy, and 3–5 intended users to try the existing synthetic reports. Measure whether they verify the correct number/unit, understand uncertainty and identify a useful clinician question. Record actual findings and resulting changes with permission. This is usability/content review, not proof of clinical safety or health outcomes.
2. **Shorten the path from verification to a useful question.** Keep the image/check-numbers step prominent, then show the main pattern and one relevant question promptly. The existing mobile screenshot still devotes most of the first results screen to counts, extraction explanation and disclaimers. Technical inventories can remain expandable. Verify the revised layout on a real phone before claiming it is improved.
3. **Make optional AI earn its demo time.** The semantic script now asserts exact positive matches and unsupported-name rejections, which is stronger evidence design. Run it on the delivered build before recording. Show one unusual-name match plus a refusal, with actual download/progress behavior. If it cannot be demonstrated reliably, keep it optional and lead with OCR and deterministic explanations.
4. **Remove dangling handoff references.** README and NOTES point to nonexistent `CODEX_CHANGES.md`. Link to an existing verified record or supply it in a later authorized change. Preserve the explicit distinction between historical OCR measurements and current checks.

## Write-up and video edits

Keep the ferritin opening and synthetic labeling. A sharper opening is: **“A report can say ‘ferritin: seven’ and still leave you unsure what to ask. ReportRani helps you verify the number and unit, understand a limited set of results in English or Hindi, and prepare questions for a clinician—on your device.”**

After N1/N2 are fixed and verified, show sample → source image/number/unit → one pattern → one doctor question → Hindi in the first minute. Then demonstrate a real refusal or conflict. Show actual asset/model requests; an empty Network panel does not establish privacy. State observed cold/cached conditions rather than promising a speed. End with synthetic-only testing, unreviewed/clinical limits as applicable, and AI assistance disclosure. Do not present the historical 35/35 clean or 91/105 degraded figures as measurements of the final revision.

## Rule and submission compliance

The project fits Women's Health & Wellness, and no mandatory sponsor technology was identified in the [official rules](https://hackathon-girls-who-code.devpost.com/rules). AI assistance and outside tools are acknowledged; samples are labeled synthetic. The [GitHub repository is publicly accessible](https://github.com/Nishantbhavsar2009/reportrani), but that alone establishes neither source/deployment parity nor all fresh-work provenance. The fetched GitHub overview showed older copy, so it was not treated as proof of the current remote revision. Registration, team composition and actual Devpost attachments were not checked.

The rules allow teams up to four; the main page and rules body still differ on eligibility and awards. No new disqualifying violation was established for the supplied owner context. The earlier displayed deadline remains **13 December 2026, 17:00 EST = 14 December 2026, 03:30 IST**, earlier than the conflicting rules-body time. Use the earlier deadline and the actual available submission fields. The missing video and unverified delivered revision remain actionable submission gates.

## Top 3 changes most likely to win

1. **Finish the trust loop: correct units and exact thresholds, then prove the full delivered path.** Fix N1/N2 with invariant tests across equivalent input forms, keep the already-working conflict/reset protections, and rerun existing image/browser scripts on the intended build. Demonstrate one safe refusal and a correct source-number/unit comparison. Success: wrapped/unwrapped equivalents agree or explicitly require confirmation; no below-threshold result gets a diabetes-range conclusion; all final sample maps and reset flows pass. This raises Technical Implementation and makes the privacy story credible. Estimated focused engineering effort: 2–4 hours plus browser verification; clinical wording review depends on availability.

2. **Add credible evidence from the people the product serves.** A small clinician/Hindi/user review with documented corrections is more valuable now than more analytes, PDFs or another model. Publish only consented, accurate observations: participant count, task completion, misunderstandings and changes made. This directly addresses the unchanged Social Impact score and offers a distinctive story for judges. Allow half a day plus scheduling.

3. **Deliver the proof in a concise live experience and required video.** Finish G1, verify on a phone, refresh screenshots and put the useful result/question within the first minute. Show real OCR, Hindi, one ambiguity and an actual optional-model example only if reliable. Link the recording and verify source/live parity before submission. This is the fastest remaining Presentation gain. Allow 2–4 hours after correctness fixes, excluding owner authorization/recording availability.

**Final judge verdict:** ReportRani has a clear audience and a credible implementation direction, and round 3 confirms substantial repair of round-2 defects. It could compete for a track placement once its remaining correctness failures and delivery gaps are closed. It currently asks judges to trust a health interpretation pipeline that still changes units silently and mislabels threshold-adjacent results, while its latest revision and video cannot yet be judged live. Spend the remaining sprint on correctness, human review and a verified demonstration; expanding scope would dilute the strongest route to a win.
