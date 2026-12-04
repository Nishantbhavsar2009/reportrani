# ReportRani: understand your blood report, privately

Photograph or upload a lab report. ReportRani reads it **on your device**, compares every value with **cited, sex-aware
reference ranges**, explains it in plain **English and Hindi**, spots women-relevant patterns (iron-deficiency anaemia,
thyroid, vitamin D/B12, sugar, lipids) and writes a list of **questions to ask your doctor**. Nothing is uploaded.

![One tap on a SYNTHETIC sample report: the on-device reader runs and the results open with a pattern to discuss with a doctor](media/hero.gif)

<sub>Recorded from the live site in headless Chromium on 2 December 2026, first visit (reader not cached), played at 2× speed. Synthetic sample, fictional patient. Not a diagnosis.</sub>

- **Live demo:** https://hackathon-girls-who-code.vercel.app (no sign-up; tap **"See it work on a sample report"**, one tap to a full result)
- **Track:** Women's Health & Wellness (InnovateHER, Girls Who Code)
- **Not medical advice and not a diagnosis.** Educational only.
- **Status, 4 December 2026:** the live site serves the round-5 build (it serves `index-D2OTFLPb.js`, the same content-hashed bundle a fresh build of commit `8650232` produces; checked 4 Dec). The 4 December fixes below (body-fluid refusal, results heading kept clear of the sticky header) are on a local branch and **not deployed yet**. Real-phone and human reviews remain pending.

**Suggested judge path:** open the link → read the 3-step "How the AI works" box → tap the button → check Hb/ferritin values and units against the source image above the leading pattern → read the first clinician question → tap हिन्दी. In headless desktop Chromium on the developer's Mac, tap → pattern took 2.9–3.6 s against a local build (4 Dec, `scripts/demo-smoke.mjs`); first visits also download the OCR reader, and phones have not been timed.

![Results for a synthetic sample: summary, check-every-number reminder and patterns to discuss with a doctor](media/gallery/02-sample-results-pattern.png)

More screenshots (with captions) are in [`media/gallery/`](media/gallery/CAPTIONS.md); older ones are in `screenshots/`.

## How it works
1. **OCR in the browser:** tesseract.js; the wasm engine, worker and English language data are self-hosted in `/tesseract`, so there is no CDN call and no upload. Two preprocessing passes (contrast-stretched grayscale and adaptive-threshold black/white) are run. Two passes can recover missing reads; **if they disagree on a number, the app does not pick one: it asks you to confirm** against your paper report.
2. **Parser:** rule-based alias matching. **Explicit units control conversion, including supported units written in parentheses or brackets before or after the value (`(mmol/L)`, `[umol/L]`). Tested unknown scientific and multiword wrapped units are refused**. Supported examples include g/L, mmol/L, nmol/L, /cumm and lakh/cumm; unknown units, bounded results (`<15`), negative or malformed numbers and implausible values are rejected and listed, never guessed or silently repaired. Additional unexplained measurements on one row (including historical columns) are refused for text correction rather than silently choosing one. Bare or oxygen saturation is not interpreted as transferrin saturation, including through the optional matcher. Indian digit grouping (1,50,000) is understood. If a lab's printed range is about 10x or 100x our typical range, the app suspects a lost decimal point and asks you to confirm.
3. **Interpretation:** deterministic, auditable rules (`src/analytes.js`, `src/analyze.js`): generic adult bands (category cut-offs are the published "at or above" values applied to continuous numbers, e.g. HbA1c 5.7 and 6.5, fasting glucose 100 and 126) from WHO, ADA, NCEP/AHA, NIH ODS and MedlinePlus; WHO 2024 haemoglobin thresholds including pregnancy by trimester; WHO anaemia severity; a pattern engine; doctor questions. A verification card above the leading pattern shows accepted Hb/ferritin values and canonical units beside an open source-image preview (or up to two accepted tests when neither is present); the original source line remains visible so converted units can be checked. Manual/confirmed readings are identified separately. One clinician question appears directly after the first pattern. Vitamin D categories are labelled as historical (Endocrine Society 2011).
4. **Extraction check:** every result page shows how many of the 24 supported tests were found, which were not, which lines were rejected and why, and other number-bearing lines that are not interpreted. It never claims the whole report was assessed.
5. **Optional AI boost (opt-in checkbox):** transformers.js with the MiniLM sentence-embedding model (~25 MB, downloaded once from Hugging Face) matches unusual test names to the catalogue (tested: "Serum 25 Hydroxycholecalciferol" and "Iron Stores Protein" matched; creatinine, sodium and ESR correctly not matched). Only the model is downloaded; your report text is never sent anywhere.
6. **Manual entry** (strictly validated, in the displayed units) and an **editable OCR text box** let users fix any misread number.

Why not a generative LLM for explanations? Hallucinated medical text is unacceptable; explanations are written and reviewable.

## Privacy
No backend, no analytics, no cookies, no localStorage; report processing uses page/worker memory. "Clear and start over" clears displayed results, typed values, profile and the source-image URL; late results are ignored. In-flight OCR or model work may finish internally; reset is not a guarantee of immediate memory erasure. On a shared device also close the tab after use.
CSP restricts network access to this origin plus Hugging Face / jsDelivr (only used if the optional AI boost is ticked).
On 2 December a headless Chromium run of `scripts/e2e.mjs` against the live URL recorded requests only to this host with the boost off; source inspection shows no report upload endpoint.

## Supported tests
Hb, RBC, haematocrit, MCV, MCH, MCHC, RDW, WBC, platelets, ferritin, serum iron, TIBC, transferrin saturation, TSH, Free T4,
Free T3, vitamin D (25-OH), vitamin B12, HbA1c, fasting glucose, total cholesterol, LDL, HDL, triglycerides.

Only **total** vitamin B12 and glucose **stated to be fasting** (e.g. fasting glucose/blood sugar, FBS, FPG) are interpreted. Non-fasting, random, post-meal and unlabelled glucose results, and active B12 (holotranscobalamin, a different assay), are listed as refused with the reason; they get no category and no prediabetes/diabetes or low-B12 label, because fasting and total-B12 cut-offs do not apply to them. All ranges are for **blood** (serum, plasma or whole blood). A supported test is also listed as refused when the specimen is written as urine, CSF or another body fluid in one of these ways:
- on the same line, in English (`CSF Glucose Fasting`, `Urine ferritin`), in Hindi (`मूत्र`, `पेशाब`) or as a tested abbreviation or OCR misspelling (`U-Glucose`, `Ur.`, `Urlne`);
- on an earlier `Specimen:`/`Sample type:` line;
- under a short urine/CSF/body-fluid section heading, until a blood-panel heading (`COMPLETE BLOOD COUNT`, `BIOCHEMISTRY`, `SERUM` and similar) or a new specimen line. Blank lines do not end the section.

A specimen written any other way, or not written at all, cannot be detected, so check the report yourself.

## Reference ranges and sources
Listed in the app ("Sources for reference ranges") and in `src/analytes.js`: WHO 2024 (haemoglobin/pregnancy), WHO 2020 (ferritin),
ADA Standards of Care, Endocrine Society 2011 (vitamin D), NIH ODS (B12), ATA/AACE 2012 (thyroid), NCEP ATP III and AHA/NHLBI 2005 (lipids),
MedlinePlus (typical CBC/iron intervals), IIPS & ICF NFHS-5 (57.0% of women 15-49 anaemic; PIB summary).
These are generic adult intervals and are **not clinically validated or reviewed by a clinician**. Badges and patterns use these generic ranges. Recognized printed intervals are displayed separately, converted using their own explicit unit when supplied (otherwise the measurement unit), and compared for disagreement. Unknown or ambiguous explicit interval units cause visible refusal of that row; they cannot produce a lab-disagreement warning. Simple two-sided intervals and one-sided `<`, `≤`, `>`, `≥` limits are supported, preserving whether equality is included. Bounded measured results (e.g. `Ferritin <15`) are still refused. Complex, multiline or malformed printed intervals may be omitted. Go by your lab's range and your doctor.

## Honest limits
- **No clinical validation.** Ranges and wording have not been reviewed by a clinician; the Hindi has not been reviewed by a native speaker. Educational use only.
- **Historical OCR measurements, not fresh results for this revision:** a 1 December developer run reported 35/35 exact analyte/value pairs on the three clean synthetic images, after increasing sample resolution/OCR scale and changing a Free T3 sample from 2.9 to 3.1 following decimal loss. The saved degraded-image run (rotation, blur, noise, shadow, JPEG; 3 runs × 35 values) recorded 91/105 exact, 5 sent to confirmation, 7 missing, and **2 silently wrong** (MCH 21.8 read as 20; vitamin D 17.5 read as 25), in `evidence/photo-test.json`. These are preliminary single-machine synthetic results, not validated accuracy. On 4 December, on the current local build, `scripts/e2e.mjs` passed its exact analyte/value checks on all three clean synthetic samples, and a harsher degraded-image run (reported under Evaluation below) gave 82/108 exact, 19 refused, 4 missing, 2 to confirmation and 1 silently wrong. `scripts/e2e.mjs` asserts exact analyte/value maps when run. **Always check every number against your report**; the source image is expandable for comparison, including rejected/conflicting results.
- English-language reports and images only (no PDF, no handwriting). 24 common tests; others are listed as not interpreted.
- Pregnancy: only haemoglobin is trimester-adjusted (WHO 2024); thyroid, ferritin, glucose and other ranges are not adjusted. No paediatric ranges.
- Vitamin D bands are the historical 2011 Endocrine Society categories that many labs still print; current guidance has no single universal target.
- Hindi covers results, patterns, doctor questions, the manual form and sample titles; some static notes remain English-only technical text (rejected-line reasons).

## Run locally
```
npm install
npm run dev        # copies OCR assets, serves http://localhost:5173
npm test           # full Node suite: parser/analysis + UI orchestration + OCR queue + model loading
node --test --experimental-test-coverage tests/  # coverage of imported modules; VM-run UI/OCR/model code excluded
npm run build && npx vite preview --port 4173
node scripts/demo-smoke.mjs http://localhost:4173/ --shots  # judge path: one-tap demo, order, keyboard tabs, mobile
node scripts/e2e.mjs http://localhost:4173/      # headless E2E with assertions (values, Hindi, clear, conflict flow, hosts, errors)
node scripts/semantic-test.mjs                   # optional AI boost check (needs network)
node scripts/photo-test.mjs http://localhost:4173/ 3  # seeded degraded-image probe; writes evidence/photo-test-current.json
node scripts/a11y-audit.mjs http://localhost:4173/  # axe-core audit: home, manual form, results (EN/HI), conflict card
node scripts/gallery.mjs [url]                   # Devpost gallery PNGs -> media/gallery/
node scripts/draft-video.mjs [url] && node scripts/video-post.mjs   # silent draft demo video, .srt, captioned copy, hero GIF
node scripts/make-samples.mjs                    # regenerate the synthetic sample images (and card thumbnails)
```

The UI integration tests execute the real page and application code with a small DOM and mocked browser/OCR/model APIs. They do not establish actual image OCR, model accuracy, layout, printing or network behavior. `scripts/e2e.mjs` and `scripts/demo-smoke.mjs` cover the real browser path (OCR on the three synthetic samples, layout order, keyboard tabs, mobile overflow, network hosts).

## Evaluation / Testing
**Invariant suite (`tests/invariants.test.js`): "the same lab value written different ways gets the same interpretation; anything ambiguous is refused, never silently changed".** A small seeded generator (seed 20261202, no extra dependencies) writes 6 random values for each of the 24 supported tests. Values stay at least 4% away from every cut-off. Each value is written in many equivalent ways:
- the unit before or after the value, in `()` or `[]`, or glued to the number;
- other spellings and letter cases of the unit (`g/dL`, `gm%`, `G/DL`; `x10^3/uL`, `K/uL`; and so on);
- SI or conventional units where the app converts them (g/L and g/dL, mmol/L and mg/dL for glucose and lipids, mmol/mol and % for HbA1c, nmol/L, pmol/L, umol/L, /cumm, lakhs);
- extra whitespace, tabs, `:` and `=` separators, decimal commas, trailing zeros, and western or Indian digit grouping (`1,50,000`);
- the printed reference range present or absent, in five notations.

One run produces **38,936 text forms**. Each form is checked under 3 profiles (woman, man, pregnant woman in the second trimester). Forms are grouped into 270 same-number groups and 126 cross-unit comparisons, and each group must give the same canonical value, status, anaemia severity and patterns. The run also has:
- **2,178 baseline refusal cases, extended with round-4 cases below:** unknown units (bare or bracketed, before or after the value), conflicting units, and malformed, signed or bounded numbers must each be listed as refused, never interpreted or converted;
- **568 threshold cases:** every cut-off the app cites, through both the text (OCR) path and manual entry, plus the published SI cut-offs. Each cut-off is tested exactly at the value and a hair (0.001) below it (or above, for inclusive upper limits). The suite covers HbA1c 5.7/6.5 %, fasting glucose 100/126 mg/dL, lipid cut-offs, WHO haemoglobin and severity cut-offs including pregnancy trimesters, ferritin, B12 and vitamin D;
- **19 ambiguity cases:** `1,500` ferritin (thousands separator or decimal comma?) and iron/TIBC `ug/L` must go to the confirmation card.

Against the previous revision, 29 of the 35 invariant tests failed. Fixes made from those failures:
- Unknown single-word units in brackets before the value were dropped; they are now refused.
- `L/L` lost its first `L` as a "low" flag.
- A number glued to an exponent (`265.610^3/uL`) was misread as 265.61.
- Converted values were rounded to 3 decimals, so 119.999 g/L became 12.000 g/dL, on the anaemia cut-off.
- A value between a published SI cut-off and the converted conventional one (for example 5.58 mmol/L: below ADA's 5.6 mmol/L, but 100.5 mg/dL) was classified. It is now refused with an explanation. The same applies to HbA1c 39/48 mmol/mol and vitamin D 50/75 nmol/L.
- `1,500` was read silently as 1500; both readings are now offered when both are plausible.
- A known unit written before the value (`Haemoglobin, g/dL 12.4`), "Iron:" with a colon, iron with a bracketed unit, and 7-digit counts were not read. Those were safe refusals, and they are now supported.

Round-4 extensions leave the original generator and assertions intact. They add digit-leading scientific/multiword unit refusals, visible unsupported near-neighbor identities, same-row additional measurements in both orders across all 24 analytes, and equivalent mixed-unit interval comparisons. The suite prints current counts on every run. Round-5 extensions add test-identity refusals: non-fasting/random/post-meal/unlabelled glucose names and active-B12/holotranscobalamin names, in every supported unit, at values below, at and above the fasting and B12 cut-offs, with and without printed ranges or flags, must be refused visibly and must produce no sugar or B12 pattern (including when a supported reading of the same test is on another line). Positive controls keep fasting glucose (including FPG and fasting plasma glucose) and total B12 interpreted. Before this fix, `Non-fasting glucose 130 mg/dL` was read as fasting glucose in the diabetes range, and `Active Vitamin B12 100 pmol/L` was read as low total B12.

For image evidence, `scripts/photo-test.mjs` preserves the historical `evidence/photo-test.json`. New runs use `evidence/photo-test-current.json` (or a supplied path), a fixed noise seed, exact value/unit maps, separate wrong/missing/refused/unconfirmed outcomes, raw OCR, elapsed times, source hashes and served JavaScript hashes. It also renders a separate synthetic Free T3 **2.9 pg/mL** fixture; the existing 3.1 sample is unchanged. **Current-build run, 4 December 2026** (`evidence/photo-test-current.json`; local build of branch `ecc-pass-4dec`, headless desktop Chromium on one Mac, seed 20261203, 3 runs × 4 synthetic fixtures, optional model off): of **108** expected values, **82 exact**, **19 refused** (listed as not used, with the reason), **4 missing**, **2 sent to confirmation**, and **1 silently wrong** (run 2, iron sample: MCV 71.4 fL read as 74; the correct first-pass line was refused for its garbled unit, and the second pass read a different number without a unit). The degradation is a different, harsher seeded pipeline from the historical 1 December run, so the two are not directly comparable. Synthetic images only; not a phone-photo or real-report measurement.

These are synthetic text inputs that test the parser and the rules. They are not an accuracy measurement on real reports or photos, and they are not a clinical validation.

## Stack
Vite, vanilla JS (no framework), tesseract.js 7, @huggingface/transformers (opt-in), Vercel static hosting.

## What was built during the hackathon
Everything in this repository was written during the InnovateHER submission period (December 2026); no prior code reused.

## AI disclosure
Built with Claude Code and Codex; the team reviewed, directed and tested all code.

## Sample reports
`public/samples/*.png` are **SYNTHETIC**: fictional patients and invented numbers, watermarked, generated by `scripts/make-samples.mjs`.
