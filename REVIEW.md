# ReportRani — independent hackathon review

Reviewed: 1 December 2026. Track: Women's Health & Wellness, InnovateHER Hackathon: Girls Who Code.

**Recommendation: fix the interpretation and input-handling defects before marking this ready for the owner. Provisional score: 6.5/10.** The privacy-first workflow, synthetic samples and visual design make a coherent entry. The main weakness is that plausible-looking numbers can be wrong even when every existing test passes.

## Review scope and verification

Followed `../../AGENTS.md` and its referenced `../../CLAUDE.md`. Read the brief, specification, submission package, README, application source, tests and test scripts. Checked the official event pages and public GitHub repository. Inspected the supplied desktop and mobile screenshots; those are existing artifacts, not fresh browser captures.

To preserve this folder, dependency installation and build output were confined to `/private/tmp/reportrani-review.uUBFjv`.

| Check | Result |
| --- | --- |
| Clean dependency installation | `npm ci --offline --ignore-scripts` passed using the existing npm cache. |
| Unit suite | `npm test`: **15/15 passed**. |
| Production build | `npm run build`: passed; Vite warned about the optional Transformers chunk exceeding 500 kB. |
| Coverage | Node reported 99.14% lines / 85.78% branches across the four imported source modules. This excludes `main.js`, `ocr.js` and `semantic.js`, so it is **not whole-application coverage**. |
| Additional parser/analysis probes | Reproduced the conversion, comparison, duplicate-reading and missing-haemoglobin defects below. Plain-text synthetic fixtures produced 15, 9 and 11 values; this does not verify image OCR accuracy. |
| Reset probe | Executed `main.js` against a minimal DOM stub: manual Hb/ferritin values survived the clear action. This was a code-level check, not browser E2E. |
| Secrets | No obvious credentials found in the current tracked files using common key/private-key patterns. Not a comprehensive historical secret audit. |
| Local interactive run / browser E2E | Blocked: preview server could not bind (`listen EPERM`); Chromium launch failed with a macOS sandbox permission error. |
| Live demo | **Not independently verified.** Chrome tooling required unavailable approval; the computer-use browser host was unavailable; terminal DNS resolution failed; web retrieval returned an access error. These are review-environment limitations, not evidence that the deployment is down. |

Consequently, the claimed live OCR timings, 35/35 clean-image accuracy, 34/35 degraded-image accuracy, optional MiniLM execution, deployed CSP, print output and actual network privacy behavior remain unverified in this review. `NOTES.md` records earlier successful checks, but those are author-reported evidence.

## Scores against every judging criterion

The [official rules](https://hackathon-girls-who-code.devpost.com/rules) weight these four criteria equally. Presentation and technical scores remain provisional pending an interactive live check.

| Criterion | Score | Reason |
| --- | ---: | --- |
| Innovation & Creativity | 7/10 | On-device OCR, bilingual explanations and women-relevant patterns form a useful combination; the underlying OCR and range lookup are established techniques, and the optional matcher has not been independently demonstrated here. |
| Social Impact | 7/10 | Strong health-literacy and privacy use case with no account barrier, but impact is potential: there is no documented user evaluation, clinician validation or reviewed Hindi translation. |
| Technical Implementation | 5/10 | Cleanly separated parser/catalogue/analysis modules and a passing build are strengths; silent value conversions, discarded conflicting readings and claims about absent results undermine reliability. |
| Presentation | 7/10 | Supplied screenshots look consistent and readable, the default sample path is easy to understand, and the package is well organized; no recorded video is linked, and several script claims are stronger than the evidence. |
| **Weighted total** | **6.5/10** | **26/40 with equal weights.** |

## MUST FIX

### M1 — P1: explicit units are overridden by magnitude guessing

**Evidence:** `src/analytes.js:77`, `:281`, `:293`, `:305`, `:316`, `:327`, `:338`; `src/parser.js:76`.

The conversion functions infer units from magnitude even when a unit is explicitly supplied. These outputs were reproduced directly through `parseReport` and `analyse`:

| Input | Actual stored/displayed value | Consequence |
| --- | --- | --- |
| `Fasting glucose 20 mg/dL` | `360.32 mg/dL`, high | Reverses the direction of the original result. |
| `Triglycerides 15 mg/dL` | `1328.55 mg/dL`, high | Invents a dramatically different value. |
| `LDL cholesterol 10 mg/dL` | `386.7 mg/dL`, high | Converts a supported low value into a high one. |
| `Haemoglobin 120 g/dL` | `12 g/dL`, normal | An implausible input becomes reassuring instead of being rejected. |
| `HbA1c 25 %` | `4.437 %`, normal | An out-of-bounds input bypasses the plausibility guard. |

Manual entry uses the same parser, so this also affects users typing into fields with fixed displayed units. Unknown units are accepted too: `Fasting glucose 5.6 banana` becomes `100.89 mg/dL`.

**Required change:** explicit recognized units must control conversion. Reject unknown or ambiguous units; preserve and validate manual values in their declared units. Apply plausibility checks after a justified conversion, without silently repairing inputs through guessing. Add regression assertions for the examples above.

### M2 — P1: conflicting OCR passes silently select the first plausible number

**Evidence:** `src/ocr.js:79–87`; `src/parser.js:69–91`.

The OCR texts are concatenated, and a second value is discarded as soon as the analyte already exists. Reproduction:

```text
Haemoglobin 14.6 g/dL
Haemoglobin 4.6 g/dL
```

Result: `14.6`, normal, with no conflict warning. Reverse the lines and the result becomes `4.6`, severe anaemia. Both values pass the plausibility guard. The second pass repairs missing/rejected reads, but cannot establish that the first plausible read was correct. README language about merging for robustness needs this qualification.

**Required change:** retain conflicting candidates and their pass/source information, flag disagreement and require number confirmation before interpretation. Do not silently choose either candidate. Test disagreements in both orders as well as agreement and missing-value recovery.

### M3 — P1: absent haemoglobin is described as not low

**Evidence:** `src/analyze.js:77–82`.

`analyse(parseReport('Ferritin 7 ng/mL').items, { sex: 'F', pregnant: false })` produces **“Low iron stores, haemoglobin not yet low”**, followed by text stating haemoglobin is not below the anaemia cut-off. No haemoglobin was provided. This is especially likely when users enter only one value or OCR misses a line.

**Required change:** distinguish missing, unreadable and measured-in-range haemoglobin. With ferritin alone, explain the ferritin result and say that anaemia cannot be assessed without haemoglobin. Reserve the current combined conclusion for an actual measured Hb result.

### M4 — P1: inequalities and invalid numeric syntax lose their meaning

**Evidence:** `src/parser.js:37–64`; `src/main.js:325–336`.

`Ferritin <15 ng/mL` becomes the exact value `15`, classified borderline-low; `Ferritin >15 ng/mL` also becomes exactly `15`. `Haemoglobin -9.6 g/dL` becomes positive `9.6`. Manual validation uses `parseFloat`, which accepts a numeric prefix followed by junk.

**Required change:** preserve comparison operators or explicitly decline bounded results; do not turn them into exact measurements. Reject negative/malformed inputs rather than dropping characters. Validate the complete manual-entry string. Include regression cases for `<`, `>`, signed inputs and trailing garbage.

### M5 — P1: “Clear and start over” retains health data in manual fields

**Evidence:** `src/main.js:285–290`.

Code-level reproduction: enter Hb `10.4` and ferritin `9`, explain, clear, then inspect the manual inputs. Both values remain. Clearing hides the results and resets file controls, but leaves `#manualForm input` values and the pregnancy profile intact. A subsequent report can accidentally combine with old manual values. This also contradicts the submission's assurance that it is safe on a shared/family phone.

**Required change:** clear all report-bearing controls and reset the profile deliberately. Ensure any pending analysis cannot repopulate cleared results. Test a complete report A → clear → report B flow and verify that neither A's values nor profile leak into B. Remove the blanket shared-device safety claim.

### M6 — P1: refresh or explicitly constrain the medical-reference claims

**Evidence:** `src/analytes.js:9`, `:25`, `:75`, `:255–261`; `src/analyze.js:23–30`, `:140–145`.

The app presents a universal pregnancy Hb cut-off of 11.0 g/dL based on WHO 2011. [WHO's 2024 guideline](https://www.who.int/publications/i/item/9789240088542/) updates that guidance; its pregnancy thresholds distinguish the second trimester (10.5 g/dL) from the first/third (11.0), also reflected in [WHO recommendations hosted by NCBI](https://www.ncbi.nlm.nih.gov/books/NBK619233/?report=printable). There is no trimester input.

The vitamin D explanation attributes the 20–30 ng/mL “insufficient” category to the Endocrine Society without making clear that it is historical. The [Society's 2024 guideline](https://www.endocrine.org/clinical-practice-guidelines/vitamin-d-for-prevention-of-disease) replaces the 2011 guideline for its stated prevention population, and its [guideline communication](https://academic.oup.com/jcem/article/109/8/1948/7685309?login=false) withdraws endorsement of the former universal sufficiency/insufficiency definitions. That does not establish one replacement threshold for every patient.

**Required change:** obtain qualified review of the affected rules and wording. Either support the required context or defer the unsupported interpretation. Clearly label historical thresholds and their limitations instead of presenting them as current universal guidance. Do not claim clinical validation unless it has occurred.

### M7 — submission gate: complete the required video and live verification

`SUBMISSION_PACKAGE.md` contains a script, but no recorded-video URL. A short demo video is required; 2–3 minutes is recommended, not an independently stated hard three-minute limit. Before submission, the owner must record/link the video, attach screenshots, select the track and complete the final form. The [official submission requirements](https://hackathon-girls-who-code.devpost.com/) describe these deliverables.

After fixes, run the actual deployed workflow in a normal browser: all three samples, upload, manual values, Hindi, clear/reset, optional AI, print and network inspection. No registration, terms acceptance, draft submission or final submission was performed during this review.

## SHOULD FIX — ordered by expected impact per hour

| Priority | Improvement | Approximate effort | Why it raises the score |
| --- | --- | --- | --- |
| 1 | Make existing tests enforce their claims. | 1–2 hours | `tests/parser.test.js:10` checks sample counts, not every value despite its title. `scripts/e2e.mjs:37–39` only logs manual success, external hosts and errors. Assert exact values, expected hosts and zero unexpected errors; add the MUST FIX regressions. High coverage alone missed the defects above. |
| 2 | Finish Hindi coverage or narrow the copy. | 30–60 minutes plus language review | `buildManualForm()` hardcodes English groups/names and is not rebuilt on language change; sample titles/descriptions are English too. Translate these with the existing catalogue and retain entered values. “Everything switches to Hindi” is currently false. |
| 3 | Show extraction completeness and verification before conclusions. | 1–2 hours | Recognized-but-rejected values deserve a visible explanation even when zero results survive (`main.js:212` exits before listing unreadable lines). Surface unsupported tests separately. Indian grouping such as `Platelet Count 1,50,000 /cumm` is currently rejected. Never imply that the full report has been assessed. |
| 4 | Make lab-range precedence unambiguous. | About 1 hour | `analyse()` computes badges and patterns from generic ranges and only adds a disagreement note. The README says lab ranges take precedence. Describe the two assessments accurately, and support one-sided printed intervals such as `<200`, which the range parser currently ignores. Use qualified review to resolve clinical wording. |
| 5 | Validate the experience with a few intended users and reviewers. | 2–4 hours, subject to availability | A Hindi speaker and qualified clinician can check the language/rules; a small usability session can reveal whether people understand the number-verification step. Record actual findings and changes. Do not invent adoption or health-outcome metrics. |
| 6 | Tighten mobile layout and cold-start feedback. | 1–2 hours | The supplied mobile image shows a three-row sticky header and a long disclaimer before the patterns. Preserve the warning while making the useful result easier to reach. Display honest download/progress states and measure first-run time on a phone/network before publishing a speed promise. |

Do not expand into PDFs, more analytes, history or a PWA until the current extraction and interpretation path is reliable. Optional MiniLM is implemented in source, but a credible Best AI demonstration needs a live unusual-name match and an unsupported-name rejection, not just a checkbox.

## Rule compliance and claim audit

- **Track and eligibility:** the project fits Women's Health & Wellness. The rules permit all genders and locations and teams up to four; no apparent eligibility conflict with the supplied owner context. Actual registration/team composition was not verified. [Official rules](https://hackathon-girls-who-code.devpost.com/rules).
- **Sponsor technology:** none required in the checked event pages. Best AI is listed on the main page, while the rules page lists a different award structure; recheck the owner's actual form rather than promising a particular prize. [Event awards](https://hackathon-girls-who-code.devpost.com/).
- **Repository and originality:** the [GitHub repository is public](https://github.com/Nishantbhavsar2009/reportrani). Local commits are dated 1 December 2026, within the published event period. That is consistent with fresh work; commit dates do not independently prove all code provenance.
- **Disclosure and samples:** README and write-up acknowledge AI assistance and libraries. Synthetic reports are explicitly labelled. No invented users, testimonials or partnerships were found in the reviewed package.
- **Population statistic:** 57.0% is supported for women aged 15–49 in **NFHS-5 (2019–21)**. Keep the survey dates; do not describe it as a new 2026 measurement. [PIB table](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1795421).
- **Privacy:** source architecture supports local report processing and has no application backend/upload flow. Do not equate this with comprehensive shared-device safety. OCR language/model caching is distinct from storing reports; optional AI downloads require a network connection. Live request behavior was not independently checked here.
- **Deadline discrepancy:** the page header says **13 December 2026, 5:00 PM EST**, while the rules body says **11:59 PM PST**. Retain the conservative earlier cutoff: **14 December 2026, 03:30 IST**. [Official rules and header](https://hackathon-girls-who-code.devpost.com/rules).

## Write-up and video script edits

### Sharper opening and positioning

Suggested opening:

> A blood report can tell you “ferritin: 7” without helping you understand what to ask next. ReportRani is a private blood-report literacy prototype for women in India: check the extracted numbers, read an English or Hindi explanation, and take better questions to a clinician.

Keep the NFHS-5 statistic as dated context after the human problem. The defensible value proposition is understandable results and preparation for a consultation. Earlier treatment, improved outcomes and shared-device safety have not been established.

### Replace claims that are too strong

| Current wording | Suggested edit |
| --- | --- |
| “It is safe to use on a shared or family phone” | “Report images and text are processed locally. Clear the page and close the tab after use, especially on a shared device.” Use only after fixing reset. |
| “Everything switches to Hindi” | “Result explanations and doctor questions are available in Hindi; translation review is pending.” Expand the claim after completing translation. |
| “In about a second” / results in “1–3 seconds” | “The first use downloads the reader; this recording shows the measured processing time on this device.” Label any warm/cached demonstration. |
| “35/35 values were read correctly” | Retain only with saved per-value image/OCR comparison evidence and test conditions. The current count assertion is insufficient evidence. |
| Two OCR passes “fix misreads” | “Two preprocessing passes can recover missing reads; conflicting values require confirmation.” Use after implementing conflict handling. |

Do not show an empty Network panel as proof that the app makes no requests. Show the actual asset requests and explain that no report image/text is uploaded, with optional AI disabled for the baseline demonstration.

### Revised 2:30 shot plan

| Time | Shot and message |
| --- | --- |
| 0:00–0:15 | State the ferritin example and intended user. Lead with the problem. |
| 0:15–0:45 | Click the labelled synthetic sample immediately. Show real progress and disclose whether the reader is cached. |
| 0:45–1:10 | Verify Hb 9.6 and ferritin 7 against the synthetic image before showing the pattern. Say it is an educational pattern for discussion, not a diagnosis. |
| 1:10–1:30 | Toggle Hindi on the explanations and doctor questions. Mention review status honestly. |
| 1:30–1:50 | Show one correction/confirmation, the sources and a useful clinician question. |
| 1:50–2:10 | Show actual Network requests and explain local report processing. If demonstrating MiniLM, show one working unusual-name match rather than only the option. |
| 2:10–2:30 | State synthetic-only testing and current scope, show public repo/AI disclosure, and end on the working results. |

## Verdict

This is a plausible track honorable-mention contender after fixes, but I would not currently back it for a top-three place or Best AI. The concept is focused, the screenshots are polished and the privacy architecture has a clear purpose; the reliability evidence is much weaker than the presentation suggests. The largest improvement would come from fixing silent value changes and unsupported conclusions, proving the deployed extraction flow with per-value evidence, and getting qualified medical/Hindi review. Placement remains uncertain without seeing competing entries and completing a live judge run.
