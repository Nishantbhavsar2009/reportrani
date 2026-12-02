# ReportRani: understand your blood report, privately

Photograph or upload a lab report. ReportRani reads it **on your device**, compares every value with **cited, sex-aware
reference ranges**, explains it in plain **English and Hindi**, spots women-relevant patterns (iron-deficiency anaemia,
thyroid, vitamin D/B12, sugar, lipids) and writes a list of **questions to ask your doctor**. Nothing is uploaded.

![One tap on a SYNTHETIC sample report: the on-device reader runs and the results open with a pattern to discuss with a doctor](media/hero.gif)

<sub>Recorded from the live site in headless Chromium on 2 December 2026, first visit (reader not cached), played at 2× speed. Synthetic sample, fictional patient. Not a diagnosis.</sub>

- **Live demo:** https://hackathon-girls-who-code.vercel.app (no sign-up; tap **"See it work on a sample report"**, one tap to a full result)
- **Track:** Women's Health & Wellness (InnovateHER, Girls Who Code)
- **Not medical advice and not a diagnosis.** Educational only.
- **Status, 2 December 2026:** the live URL serves the current `master`. `scripts/e2e.mjs` and `scripts/demo-smoke.mjs` pass against it in headless desktop Chromium; real-phone checks are still to do.

**30-second judge path:** open the link → read the 3-step "How the AI works" box → tap the button → the result opens with the pattern ("Anaemia with signs of low iron") and the questions for your doctor → tap हिन्दी.

![Results for a synthetic sample: summary, check-every-number reminder and patterns to discuss with a doctor](media/gallery/02-sample-results-pattern.png)

More screenshots (with captions) are in [`media/gallery/`](media/gallery/CAPTIONS.md); older ones are in `screenshots/`.

## How it works
1. **OCR in the browser:** tesseract.js; the wasm engine, worker and English language data are self-hosted in `/tesseract`, so there is no CDN call and no upload. Two preprocessing passes (contrast-stretched grayscale and adaptive-threshold black/white) are run. Two passes can recover missing reads; **if they disagree on a number, the app does not pick one: it asks you to confirm** against your paper report.
2. **Parser:** rule-based alias matching. **Explicit units control conversion, including units written in parentheses or brackets before or after the value (`(mmol/L)`, `[umol/L]`); unknown or conflicting wrapped units are refused, never discarded** (g/L, mmol/L, nmol/L, /cumm, lakh...); unknown units, bounded results (`<15`), negative or malformed numbers and implausible values are rejected and listed, never guessed or silently repaired. Indian digit grouping (1,50,000) is understood. If a lab's printed range is about 10x or 100x our typical range, the app suspects a lost decimal point and asks you to confirm.
3. **Interpretation:** deterministic, auditable rules (`src/analytes.js`, `src/analyze.js`): generic adult bands (category cut-offs are the published "at or above" values applied to continuous numbers, e.g. HbA1c 5.7 and 6.5, fasting glucose 100 and 126) from WHO, ADA, NCEP/AHA, NIH ODS and MedlinePlus; WHO 2024 haemoglobin thresholds including pregnancy by trimester; WHO anaemia severity; a pattern engine; doctor questions. OCR rows show the line read; manual/confirmed readings are identified separately. Vitamin D categories are labelled as historical (Endocrine Society 2011).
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

## Reference ranges and sources
Listed in the app ("Sources for reference ranges") and in `src/analytes.js`: WHO 2024 (haemoglobin/pregnancy), WHO 2020 (ferritin),
ADA Standards of Care, Endocrine Society 2011 (vitamin D), NIH ODS (B12), ATA/AACE 2012 (thyroid), NCEP ATP III and AHA/NHLBI 2005 (lipids),
MedlinePlus (typical CBC/iron intervals), IIPS & ICF NFHS-5 (57.0% of women 15-49 anaemic; PIB summary).
These are generic adult intervals and are **not clinically validated or reviewed by a clinician**. Badges and patterns use these generic ranges. Recognized printed intervals are displayed separately, converted using the explicit measurement unit, and compared for disagreement. Simple two-sided intervals and one-sided `<`, `≤`, `>`, `≥` limits are supported, preserving whether equality is included. Bounded measured results (e.g. `Ferritin <15`) are still refused. Complex, multiline or malformed printed intervals may be omitted. Go by your lab's range and your doctor.

## Honest limits
- **No clinical validation.** Ranges and wording have not been reviewed by a clinician; the Hindi has not been reviewed by a native speaker. Educational use only.
- **Historical OCR measurements, not fresh results for this revision:** a 1 December developer run reported 35/35 exact analyte/value pairs on the three clean synthetic images, after increasing sample resolution/OCR scale and changing a Free T3 sample from 2.9 to 3.1 following decimal loss. The saved degraded-image run (rotation, blur, noise, shadow, JPEG; 3 runs × 35 values) recorded 91/105 exact, 5 sent to confirmation, 7 missing, and **2 silently wrong** (MCH 21.8 read as 20; vitamin D 17.5 read as 25), in `evidence/photo-test.json`. These are preliminary single-machine synthetic results, not validated accuracy. They have not been rerun after the current parser/worker changes. `scripts/e2e.mjs` asserts exact analyte/value maps when run. **Always check every number against your report**; the source image is expandable for comparison, including rejected/conflicting results.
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
node scripts/photo-test.mjs                      # degraded-photo robustness probe
node scripts/a11y-audit.mjs http://localhost:4173/  # axe-core audit: home, manual form, results (EN/HI), conflict card
node scripts/gallery.mjs [url]                   # Devpost gallery PNGs -> media/gallery/
node scripts/draft-video.mjs [url] && node scripts/video-post.mjs   # silent draft demo video, .srt, captioned copy, hero GIF
node scripts/make-samples.mjs                    # regenerate the synthetic sample images (and card thumbnails)
```

The UI integration tests execute the real page and application code with a small DOM and mocked browser/OCR/model APIs. They do not establish actual image OCR, model accuracy, layout, printing or network behavior. `scripts/e2e.mjs` and `scripts/demo-smoke.mjs` cover the real browser path (OCR on the three synthetic samples, layout order, keyboard tabs, mobile overflow, network hosts).

## Stack
Vite, vanilla JS (no framework), tesseract.js 7, @huggingface/transformers (opt-in), Vercel static hosting.

## What was built during the hackathon
Everything in this repository was written during the InnovateHER submission period (December 2026); no prior code reused.

## AI disclosure
Built with Claude Code and Codex; the team reviewed, directed and tested all code.

## Sample reports
`public/samples/*.png` are **SYNTHETIC**: fictional patients and invented numbers, watermarked, generated by `scripts/make-samples.mjs`.
