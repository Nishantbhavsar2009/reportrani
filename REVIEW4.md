# ReportRani — ROUND-4 independent judge review

Reviewed: **3 December 2026**. Hackathon: InnovateHER Hackathon: Girls Who Code. Track: Women's Health & Wellness. Local revision: **`591ad55fa55f2d12cf3a06c7efe4921b2002b88a`**. Baselines: `REVIEW.md`, `REVIEW2.md`, `REVIEW3.md`.

**Verdict: stronger engineering and presentation, but I would not rank this first today. Provisional score: 7.25/10 (29/40), up from round 3's 7.0.** The original round-3 examples are fixed, the invariant suite is substantial, and the one-tap demo is a better introduction. However, fresh probes still produce silent unit loss, a wrong test identity, and an unflagged choice between multiple measurements. The product's central promise is that it asks rather than guesses; these failures directly contradict that promise. There is also still no documented human evaluation or linked final video. Competitors were not reviewed; this is a competitiveness assessment, not a placement prediction.

## Scope and verification limits

Followed `../../AGENTS.md` and its referenced `../../CLAUDE.md`. Read BRIEF, SPEC, all three earlier reviews, README, SUBMISSION_PACKAGE, NOTES, IMPROVEMENTS_2DEC, application modules, tests and relevant browser/media scripts. Searched this project, including code/docs locations, for earlier reviews and `CODEX_CHANGES.md`: **the latter is absent**; NOTES still links to it. Inspected the existing mobile results screenshot and desktop gallery image. These are historical developer captures, not fresh browser evidence.

**Live URL could not be independently accessed or interactively reviewed from this environment.** Web retrieval failed, terminal DNS could not resolve the host, the computer-use host was unavailable, Chrome tooling required approval unavailable under this session's policy, and Playwright failed before navigation with macOS bootstrap permission denial. Local preview also failed to bind (`EPERM 127.0.0.1:4173`). These limitations **do not establish that the deployment is down**. Scores assess current local code and supplied artifacts; runtime-dependent judgments remain provisional.

| Check | Fresh result |
| --- | --- |
| Node suite | **91/91 passed**, versus 50 in round 3. The invariant run reports 38,936 equivalent text forms, 2,178 refusal cases, 568 threshold cases and 19 ambiguity cases. These are generated text cases, not independent patients or image-accuracy measurements. |
| Coverage | Imported-source coverage: parser **97.61% lines / 94.97% branches**; analysis **100% / 99.31%**. Aggregate 99.46% lines includes the DOM helper and excludes VM-executed UI/OCR/model modules. Do not call it whole-application coverage. |
| Clean install | Offline installation in a temporary copy failed because `zlibjs-0.3.1.tgz` was not cached. This is an environment limitation, not an established dependency defect. |
| Production build | **Passed in the temporary copy using existing installed dependencies.** Optional Transformers chunk still exceeds 500 kB; emitted ONNX WASM is approximately 26.9 MB uncompressed. Build size is not a measured cold-start download. |
| Additional probes | Imported the actual parser/analysis and reproduced the findings below through the real `main.js` using the existing small-DOM harness with mocked OCR. This establishes application behavior for the supplied text, not actual image recognition. |
| Browser/image/model checks | Existing E2E launch blocked before navigation. No fresh image OCR, phone, MiniLM inference, print, live-header or runtime-network result was established. |
| Secrets | No matches for common private-key/API-token patterns in the checked current tracked text files. Not a complete security or history audit. |

Build/install outputs were confined to `/private/tmp/reportrani-review4-07vwxin1`. Only `REVIEW4.md` was added to the project. No application edits, commit, push, deployment, dataset download, sample regeneration, retraining, registration or submission was performed.

**Do not carry forward round 3's “latest code is undeployed” as a current fact.** NOTES now reports a 3 December deployment and passing live E2E; the temporary build emitted `index-CCli0yLy.js`, matching the bundle name recorded there. That is useful developer evidence, but it does not independently prove what the live URL currently serves. Likewise, the reported Lighthouse/axe results and 2 December gallery are historical developer evidence.

## Current per-criterion scores

The [official rules](https://hackathon-girls-who-code.devpost.com/rules) assign equal 25% weights.

| Criterion | Round 3 | Round 4 | Judge rationale |
| --- | ---: | ---: | --- |
| Innovation & Creativity | 7 | **7/10** | Private OCR, English/Hindi, women-relevant patterns and deliberate uncertainty handling make a coherent product. Established OCR plus range lookup is not enough originality to win by itself; the trust workflow must visibly work. |
| Social Impact | 7 | **7/10** | Clear audience and relevant literacy/privacy problem, with no account barrier. Still no documented intended-user sessions, clinician content review or Hindi review; usefulness remains plausible rather than demonstrated. |
| Technical Implementation | 6.5 | **7/10** | Exact threshold fixes, asynchronous-state protections, analyte/value assertions and broad invariants deserve credit. New reproducible wrong interpretations prevent a higher score, and actual current-revision phone/image behavior remains unverified here. |
| Presentation | 7.5 | **8/10** | One-tap hero, clearer AI explanation, pattern-first results, accessibility work and labeled gallery materially improve the package. Source verification is buried, mobile reading is still lengthy, and the required final video link is pending. |
| **Equal-weight total** | **28/40** | **29/40 = 7.25/10** | **Approximately 7.3/10 rounded. Presentation gains do not remove correctness or submission gates.** |

### What decides first place in three minutes

The improved entry point gets me to the relevant problem quickly. The supplied mobile capture now reaches the iron pattern on the first results screen, which is progress. But it still spends substantial space on counts and explanation, and the source image and actual value rows follow the doctor questions. “Check every number” is a warning, not yet a convenient verification workflow.

To rank it first, I need to see **one correct number-and-unit check, one understandable Hindi explanation, one useful clinician question, and one ambiguity handled safely**, supported by honest evidence from intended users. A longer feature list or another model does not answer that judging question. The strong differentiator would be a demonstrably trustworthy bridge from a report to a consultation.

## Earlier findings: closure and remaining gaps

| Earlier item | Round-4 assessment |
| --- | --- |
| Round-3 N1: wrapped units discarded | **Original examples fixed locally**, with tests for `(mmol/L)`, `[umol/L]`, ferritin `(pmol/L)` and single-word unknown units. The broader guarantee is still false for other wrapped content: F1 below. |
| Round-3 N2: below-threshold diabetes wording | **Specific defect fixed locally.** Explicit inclusive category thresholds now govern classification. Regression tests cover 6.45% HbA1c and 125.5 mg/dL glucose, boundaries, manual entry and converted units. New SI-gap refusal behavior is documented; its clinical wording remains unreviewed. |
| Round-2 conflicts, missing Hb, unknown trimester, reset races | **Specific repairs remain supported by executable tests.** Conflicting lines are withheld, absent/unconfirmed Hb is distinguished, unknown trimester is deferred, and clear/new-operation ownership protects the tested asynchronous paths. F3 is a different, same-line ambiguity. |
| Image-test methodology | **Exact analyte/value assertions remain present.** The invariant suite is a real improvement. Neither those text tests nor an author-reported E2E pass establishes robustness on real photographs. Historical degraded evidence still includes two silently wrong reads. |
| Fast judge path and accessibility | **Implemented in source and supported by historical captures.** Hero sample action, earlier patterns/questions, keyboard tabs, focus, thumbnails and accessible names deserve credit. No fresh phone/a11y audit was possible here. |
| Human evidence and required video | **Still open.** A local silent draft exists, but the final recorded-video URL is pending. No clinician/Hindi/intended-user findings were found. |

## Remaining or NEW MUST FIX

### F1 — P1: wrapped scientific and multiword units can still disappear

**Evidence:** `src/parser.js:83–86`, `:120–125`; canonical fallback in `src/analytes.js:106–110`.

All digit-leading bracket contents are assumed to be ranges/numbers before checking whether they are units. Other bracket contents are only treated as unit-like when they contain `/` or `%`, match a known unit, or are a qualifying single word. Unsupported multiword units can therefore disappear too.

Fresh parser and application-harness results, all with **no conflict and no rejection**:

| Input text | Current displayed interpretation | Required safe behavior |
| --- | --- | --- |
| `Platelets 150 [10^6/L]` | **150 x10^3/uL, in range** | Preserve the explicit scale or refuse it. The written concentration would be 0.15 x10^3/uL, outside the app's supported plausibility range. |
| `WBC 7 (10^3/mL)` | **7 x10^3/uL, in range** | Preserve the scale or refuse; it is not the canonical unit. |
| `Fasting glucose 20 (mmol per L)` | **20 mg/dL, low** | This spelling may remain unsupported, but it must be visibly refused rather than assumed to be mg/dL. |

`Haemoglobin 12.4 (banana unit)` is also accepted as normal. This is not a request to support arbitrary notations: **safe refusal is sufficient**. The important failure is treating an unsuccessful explicit-unit parse as absence of a unit.

**Fix acceptance:** classify bracket content before discarding it; recognize an interval by complete interval syntax, not its first digit. Preserve or reject scientific multipliers, multiword unknowns and conflicting units before/after a value. Add these refusal cases to the invariants. Qualify README's blanket unknown-wrapped-unit guarantee until they pass.

Also align the hero's EN/HI “asks when unsure” copy: ordinary implausible/unknown inputs are currently rejected and offered editable text, not always presented as a confirmation card. Describe the actual distinction between confirmation and refusal.

### F2 — P1, NEW: oxygen saturation is assigned to the wrong analyte

**Evidence:** broad `'%?\\s*saturation'` alias in `src/analytes.js:267`; substring matching near line start in `src/parser.js:44–57`.

```text
Oxygen Saturation 98 %
```

Current UI: **“Transferrin saturation — High — 98%”**, followed by iron-related explanatory text. `O2 Saturation 92 %` is also misidentified. Neither is listed as unsupported, rejected or ambiguous. This happens with optional AI **off**; the rule-based matcher confidently accepts it.

Oxygen saturation is an actual blood-gas measurement, distinct from an iron assay; see [MedlinePlus's ABG explanation](https://medlineplus.gov/lab-tests/arterial-blood-gas-abg-test/). Sharing a word and percent unit does not establish test identity.

**Fix acceptance:** require iron/transferrin context or an unambiguous supported abbreviation; leave bare saturation uncertain and oxygen saturation unassessed. Add negative identity tests beside positive `Transferrin Saturation`, `Iron Saturation` and `TSAT` tests. Test these names with the optional matcher too so a fallback cannot restore the wrong assignment. Extend evaluation beyond supported-name formatting to unsupported near-neighbor names.

### F3 — P1, NEW: multiple measurements on one line silently select the first

**Evidence:** `src/parser.js:97–137` extracts the first measurement, then does not require the remaining fields to be a fully understood reference interval or annotation.

```text
Haemoglobin 14.6 g/dL 4.6 g/dL
```

The application displays **14.6 g/dL, in range**, with no confirmation or rejection; the second measurement is visible only inside the raw source line. Reversing the two measurements changes the interpretation. This can arise from OCR flattening multiple columns or a report containing current and previous results. The input does not establish which number is current.

The inter-pass conflict fix still works; this is a separate ambiguity inside one row. **Do not build trend parsing to fix it.** Detect additional unexplained measurements after the accepted result/unit and require correction or confirmation. Add both orders, same/different units, and labeled historical-column examples to tests. Recognized ordinary reference ranges must remain supported.

### F4 — P2, NEW: a printed interval's explicit unit is ignored, creating a false lab disagreement

**Evidence:** `printedRange()` in `src/parser.js:65–77` returns numbers without a unit; `:199–200` converts them using the measurement's unit regardless of the interval's own unit.

| Input | Current application output | Problem |
| --- | --- | --- |
| `Iron 100 ug/dL (10 - 30 umol/L)` | Generic result in range, but **“Your lab's printed range marks this as High”** | The interval is approximately 55.85–167.55 ug/dL, so 100 lies inside it. |
| `Haemoglobin 12.4 g/dL (120 - 150 g/L)` | Generic result in range, but lab labeled **Low** | The interval converts to 12–15 g/dL. |

README discloses that printed intervals use the measurement's unit. That disclosure does not justify overriding a different unit explicitly present on the line and attributing the resulting wrong label to the lab. The UI then tells users to follow that lab comparison.

**Fix acceptance:** parse a separately supplied interval unit or mark that interval unassessed with a visible reason. Never issue a lab-disagreement warning from an interval whose unit was discarded. Test equivalent mixed-unit and same-unit reports. Supporting every complex range is unnecessary.

### G1 — Remaining submission gate: final video and final delivered-build checks

`SUBMISSION_PACKAGE.md:11` still says **recorded video URL pending**. Local `media/video/draft-demo*.mp4` files are useful preparation, but there is no linked final deliverable in the handoff. The [event submission requirements](https://hackathon-girls-who-code.devpost.com/) require a demo video, source link, screenshot, description and track; 2–3 minutes is recommended.

Before submission, the owner must complete the video/link/attachments and verify the intended public source and delivered build after fixes. Preserve the distinction between existing developer-reported deployment checks and fresh verification. Run the existing sample maps, image upload, manual validation, Hindi, conflicts, reset, pregnancy, optional model, print and network checks; include F1–F4. Check an actual phone as well. No publishing, deployment or submission is authorized by this review.

## The five highest-impact improvements to WIN

Effort estimates are focused work, exclude external reviewer scheduling, and assume extending the existing app/scripts. Do them in this order; the later evidence should describe the corrected build.

| Rank | Improvement | Effort estimate | Proof needed / why it could change the ranking |
| --- | --- | --- | --- |
| **1** | **Make refusal and test identity reliable. Close F1–F4, then exercise the full delivered path.** Extend the existing parser and invariant suite rather than replacing the architecture. | **4–6 hours engineering + 1–2 hours browser verification** | The examples above are correctly interpreted or visibly declined; unsupported near-neighbor names stay unassessed; all existing exact sample maps and reset checks still pass. Show one real safe refusal in the demo. This makes the claimed trust advantage defensible and raises Technical Implementation. |
| **2** | **Get real evidence from women who might use it, a fluent Hindi reviewer and a qualified clinician.** Use the existing synthetic reports; document corrections and misunderstandings, not endorsements. | **4–8 hours preparation, sessions and fixes, plus scheduling** | For 3–5 intended users, record actual number/unit verification, comprehension and ability to identify a useful clinician question. Have reviewers inspect the limited supported wording and uncertainty rules. Report participant count, observed errors and changes honestly. This is the largest remaining Social Impact opportunity; it is usability/content review, not clinical validation. |
| **3** | **Make source verification the first useful interaction.** Put Hb/ferritin values and their source-image comparison beside or immediately above the leading pattern; show one relevant question without a long scroll. | **2–3 hours** | On a real phone, a reader can check the two values/units and reach a useful question in roughly 30 seconds after OCR completes. Use the existing image panel and catalogue. Keep the warning, but make verification convenient. This turns a generic explainer into a coherent consultation-preparation workflow and improves Presentation. |
| **4** | **Replace historical robustness claims with a small current-build evidence record.** Rerun existing degraded synthetic images and try a few controlled photos of the existing printed samples; measure a real phone cold start and opt-in download. | **2–4 hours** | Save exact analyte/value, wrong/missing/refused/confirmed outcomes, revision, device, conditions and elapsed time. Include failures. Retest the awkward Free T3 2.9 case rather than relying only on the easier changed sample. Bound image area if phone memory proves a problem. No dataset download or retraining is needed. This is stronger technical proof than adding more generated text permutations. |
| **5** | **Finish a concise, evidence-led video and handoff centered on one woman's task.** Use one synthetic report, verify numbers, show Hindi, a useful question, an ambiguity and actual request behavior. | **2–4 hours after fixes, including owner recording** | Link the final accessible video, attach current screenshots and record the source/deployment revision. Show model inference only if it works reliably; one unusual-name match and one refusal earns more than a model checkbox. State cold/cached conditions, synthetic-only evaluation and review status. This closes G1 and makes the strongest existing work judgeable in three minutes. |

For the clinician review in item 2, specifically examine HbA1c wording when low iron/anaemia is also flagged. [NIDDK notes that iron deficiency can produce falsely high A1C results](https://www.niddk.nih.gov/health-information/diagnostic-tests/a1c-test). A clinician-reviewed contextual caution would be more relevant to this audience than another generic explanation. Do not infer a corrected glucose value or suppress an abnormal result automatically.

Do **not** spend this sprint adding PDFs, accounts, history, more analytes, more languages or a larger model. Current correctness, human evidence and the final demonstration are the bottlenecks.

## Write-up, video and claim edits

Suggested opening: **“A report can say ‘ferritin: seven’ and still leave you unsure what to ask. ReportRani helps women verify a limited set of blood-test results, read English or Hindi explanations, and prepare questions for a clinician, with report processing on their device.”**

Suggested 2:30 recording: problem and synthetic label (0:00–0:15); one-tap OCR with measured/cache conditions (0:15–0:45); source image plus Hb/ferritin units, one pattern and one question (0:45–1:15); Hindi (1:15–1:35); actual ambiguity/refusal (1:35–1:55); real asset/model requests and optional inference if reliable (1:55–2:15); measured human findings if collected, limits and AI disclosure (2:15–2:30). Do not promise findings that have not happened.

Keep the existing disclosures: deterministic interpretations, synthetic samples, unreviewed translation/clinical content, imperfect OCR, no immediate-memory-erasure guarantee, and the hero GIF's **2× playback** label. Do not use it to imply actual processing speed. The composed network gallery image is correctly labeled as a Playwright log, not DevTools; preserve that distinction. Replace blanket parser guarantees until F1–F4 pass. Remove NOTES' missing `CODEX_CHANGES.md` reference in a later authorized documentation pass.

## Rules and submission audit

The [rules](https://hackathon-girls-who-code.devpost.com/rules) support the selected track, teams up to four, and acknowledged outside/AI tools. No mandatory sponsor integration was identified. The [repository is public](https://github.com/Nishantbhavsar2009/reportrani); source/deployment parity and complete original-work provenance were not independently established. AI assistance and synthetic samples are disclosed. No invented users or partnerships were found. Registration, team composition and actual submission attachments were not inspected.

Official pages still conflict: the rules body is broader on eligibility and lists different awards than the [main event page](https://hackathon-girls-who-code.devpost.com/), which lists track placements and Best AI. No new eligibility violation was established for the supplied student context. Use the actual available submission fields. Retain the earlier header deadline: **13 December 2026, 17:00 EST = 14 December 2026, 03:30 IST**, ahead of the rules body's later time.

**First-place decision:** I would reconsider this for first after the silent interpretation defects are closed, the verification-to-question task works convincingly on a phone, and a small honest human review shows that intended users actually understand it. Today it is a polished, increasingly well-tested prototype whose strongest promise still has counterexamples. Finish the trust workflow and prove its usefulness; adding scope will not close that gap.
