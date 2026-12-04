# Improvements, 4 December 2026 (ECC pass, branch `ecc-pass-4dec`, not deployed)

REVIEW5 F1/F2 were already fixed in `8650232`; F3 (the video) is an owner task. This pass looked for the next defects of the same kind and for problems on the 30-second demo path. Skills used: `ecc:product-lens` (gap triage), `ecc:tdd-workflow` (RED before GREEN), `ecc:verification-loop` (final gate). For browser checks, the project's own Playwright scripts were used rather than `ecc:browser-qa`.

| # | Change | Criterion | Evidence |
|---|---|---|---|
| 1 | **Urine, CSF and body-fluid results are refused** instead of being read as blood tests. Before this fix, `CSF Glucose Fasting 60 mg/dL` was read as fasting blood glucose, and `Urine ferritin 10 ng/mL` was read as low ferritin, which feeds the iron-deficiency pattern. It is the same class of wrong-identity bug as REVIEW5 F1/F2. | Technical Implementation (also safety, which underpins Social Impact) | 5 new tests failed first (RED) and pass after the fix. 180 refusal cases (10 specimens × 6 tests × 3 layouts), a mixed blood + fluid report, controls, a semantic-matcher test and an edited-text app-flow test. `e2e.mjs` checks 2 more lines. |
| 2 | **The results heading is no longer hidden under the sticky header** after the one-tap demo on desktop and tablet. The "Jump to questions" target had the same problem (WCAG 2.4.11). | Presentation (the "wow" moment) | `demo-smoke.mjs` now runs 2 new checks. They FAILED on desktop before the fix and on the live site on 4 Dec, and PASS after it. Header vs heading positions were checked at widths from 521 to 1280 px. axe-core: 0 violations. |
| 3 | **Stale and unmeasured claims replaced with measured ones.** README and SUBMISSION_PACKAGE said round 4 was "not deployed" and that current image OCR had not been measured. The live site serves the bundle that `8650232` builds (`index-D2OTFLPb.js`), and `demo-smoke.mjs` against the live URL passed every layout check except the 2 new header checks. A new current-build degraded-image run was added. | Presentation (honest write-up) | `evidence/photo-test-current.json` |

## ECC code review follow-up (3 HIGH under-refusals, fixed)
1. **Hindi specimen words were not refused.** `\b` does not work on Devanagari, so `मूत्र Glucose Fasting 140 mg/dL` was read as fasting blood sugar 140. Hindi words (मूत्र, पेशाब, मल, थूक, बलगम, वीर्य, लार, पसीना, मस्तिष्कमेरु, द्रव, सीएसएफ) now use explicit Devanagari-letter boundaries, so मलेरिया is not caught.
2. **Abbreviated and misread urine markers slipped through.** `U-Glucose`, `U.`/`U` + glucose/sugar/protein/albumin/ketone, `Ur.`, OCR misreads `Urlne`/`Ur1ne`/`Urin`, and `Urinalysis` are now refused. Tests prove that Urea, Uric acid, Urobilinogen and Blood Urea Nitrogen are not affected.
3. **The specimen was only checked on the same line.** A `Specimen:`/`Sample:`/`Sample type:` line, or the Hindi `नमूना:`, now sets the specimen for the lines after it. So does a short heading with no digits and at most 6 words (`URINE EXAMINATION`, `CSF ANALYSIS`). The setting lasts until one of these:
   - a blood-panel heading (`COMPLETE BLOOD COUNT`, `IRON STUDIES`, `BIOCHEMISTRY`, `SERUM`, …);
   - a blood specimen line;
   - a new OCR pass.

   Blank lines do **not** reset it, because OCR puts blank lines inside tables, and leaving a urine row unread is safer than giving it a wrong label. Longer sentences, such as footer notes mentioning urine, do not start a section. Tests cover the urine section followed by blood sections, and blood followed by urine.

The 7 new tests failed on the previous parser and pass now. An eighth test, that sentences are not headings, guards against over-refusal. `e2e.mjs` checks 4 more inputs. The README describes exactly these detection forms and says a specimen written any other way cannot be detected.

## Measured on 4 Dec (one Mac, headless Chromium, synthetic only)
- Degraded-image OCR, seed 20261203, 3 runs × 4 fixtures, 108 values: 82 exact, 19 refused, 4 missing, 2 sent to confirmation, **1 silently wrong** (MCV 71.4 read as 74). I reran this after the review fixes below and got the same totals. Checked by replaying the saved OCR text of all 12 runs through the parser: none of the 81 rejected lines came from either body-fluid rule (same-line or section).
- Tap → pattern: 2.9–3.6 s on the local build and 5.3–8.4 s on the live URL (headless, not a phone).

## Found but not changed
- **The silent MCV error.** Pass 1 read `71.4` but refused the line because the unit was garbled. Pass 2 read `74` with no unit and accepted it. A rule of "a refused line with a different number forces confirmation" would have caught it. A replay against the saved OCR text showed it would also prompt on many correct values (garbled `172` vs `17.2`, `398000 /cumm` vs `398`). It needs unit-aware design, so it was not rushed in.
- Some pre-existing refusals are safe but stricter than they need to be: `Haemoglobin (whole blood) 12.4 g/dL` and `Glucose Fasting (Fluoride plasma) 92 mg/dL` are refused as multiword bracketed units.

## Owner actions
Review the branch, then merge and deploy. Rerun `e2e.mjs` and `demo-smoke.mjs` on the live URL and update the README "Status" line, which currently says these fixes are not deployed. Then record the video. Nothing was pushed, deployed or submitted.
